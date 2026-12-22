/**
 * PDF household report (jsPDF vector API, loaded on demand). Content comes from
 * buildReport() — the same object the on-screen Report tab renders — so the PDF and the
 * page always agree. The summary is written by Claude when the proxy is deployed, otherwise
 * the computed summary is used.
 */
import { msToT, dayToDate } from './sim/clock'
import { buildReport } from './ai/report'
import { askClaude, isAIBackendAvailable } from './utils/aiClient'
import { TOKENS } from './theme/tokens'
import { num } from './utils/format'

const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16))
const C = { void: rgb(TOKENS.void), panel: rgb(TOKENS.surfaceRaised), cyan: rgb(TOKENS.cyan), teal: rgb(TOKENS.teal), warn: rgb(TOKENS.warn), crit: rgb(TOKENS.critical), good: rgb(TOKENS.good), text: rgb(TOKENS.text), muted: [150, 168, 182] }

// Built-in PDF fonts are WinAnsi-only: no ₹, subscripts or emoji.
const pdfText = (s) => String(s).replace(/₹\s?/g, 'Rs ').replace(/₂/g, '2').replace(/[–—]/g, '-').replace(/[’‘]/g, "'").replace(/[^\x20-\xff\n]/g, '')
const rs = (n) => `Rs ${Math.round(n).toLocaleString('en-IN')}`
const nextFrame = () => new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 0)))

async function summaryText(report) {
  if (!isAIBackendAvailable()) return report.summary
  try {
    return await askClaude({
      purpose: 'report',
      timeoutMs: 12000,
      messages: [{ role: 'user', content: `Rewrite this energy report summary for a simulated demo household as three crisp sentences, keeping every number exactly: ${report.summary}` }],
    })
  } catch {
    return report.summary
  }
}

export async function generatePDFReport(hhIdx, { scenarios = [], brand = 'GridPulse' } = {}, onStep = () => {}) {
  onStep(0)
  const T = msToT(Date.now())
  const report = buildReport(hhIdx, T, scenarios)
  const { jsPDF } = await import('jspdf')
  await nextFrame()

  onStep(1)
  const summary = pdfText(await summaryText(report))
  await nextFrame()

  onStep(2)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const W = 210
  const H = 297
  const M = 14
  const fill = (c) => doc.setFillColor(...c)
  const ink = (c) => doc.setTextColor(...c)
  const stroke = (c) => doc.setDrawColor(...c)
  const label = (t, x, y) => { ink(C.muted); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text(pdfText(t).toUpperCase(), x, y, { charSpace: 0.6 }) }
  const heading = (t, y) => { fill(C.teal); doc.rect(M, y - 3.2, 1.2, 4, 'F'); ink(C.teal); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(pdfText(t).toUpperCase(), M + 3.5, y, { charSpace: 0.8 }); return y + 6 }
  const page = () => { fill(C.void); doc.rect(0, 0, W, H, 'F') }
  const hh = report.hh
  const generated = dayToDate(Math.floor(T / 24)).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

  // ── Page 1 ──
  page()
  ink(C.cyan); doc.setFont('helvetica', 'bold'); doc.setFontSize(9)
  doc.text(pdfText(`${brand} · household energy report`).toUpperCase(), M, 16, { charSpace: 1 })
  ink(C.text); doc.setFontSize(22); doc.text(pdfText(hh.name), M, 28)
  ink(C.muted); doc.setFont('helvetica', 'normal'); doc.setFontSize(10)
  doc.text(pdfText(`${hh.id} · ${hh.type} · ${hh.zone} zone · ${hh.city} · ${hh.tariff} tariff · generated ${generated}`), M, 35)
  doc.setFontSize(8); doc.text('Simulated demo data from the GridPulse on-device fleet model - not a real customer bill.', M, 40)

  let y = heading('Summary', 52)
  ink(C.text); doc.setFontSize(10); doc.setFont('helvetica', 'normal')
  const lines = doc.splitTextToSize(summary, W - 2 * M)
  doc.text(lines, M, y)
  y += lines.length * 4.6 + 6

  const kpis = [
    ['Typical day', `${num(report.kpis.dailyKwh)} kWh`, C.cyan],
    ['Monthly bill (ToD)', rs(report.kpis.bill), C.teal],
    ['Carbon / month', `${Math.round(report.kpis.carbonMonthKg)} kg CO2`, C.good],
    ['Efficiency', `${report.kpis.effScore}/100 (#${report.kpis.rank})`, report.kpis.effScore >= 71 ? C.good : report.kpis.effScore >= 40 ? C.warn : C.crit],
  ]
  const kw = (W - 2 * M - 9) / 4
  kpis.forEach(([l, v, c], k) => {
    const x = M + k * (kw + 3)
    fill(C.panel); stroke(C.cyan); doc.setLineWidth(0.15); doc.roundedRect(x, y, kw, 20, 1.5, 1.5, 'FD')
    label(l, x + 3, y + 6)
    ink(c); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(pdfText(v), x + 3, y + 14)
  })
  y += 30

  y = heading('Last 7 days (kWh per day)', y)
  const maxDay = Math.max(...report.week.map((d) => d.kwh), report.kpis.dailyKwh) * 1.1
  const chartH = 40
  const bw = (W - 2 * M) / report.week.length
  stroke(C.muted); doc.setLineDashPattern([1, 1], 0)
  const typY = y + chartH - (report.kpis.dailyKwh / maxDay) * chartH
  doc.line(M, typY, W - M, typY)
  doc.setLineDashPattern([], 0)
  report.week.forEach((d, k) => {
    const h = (d.kwh / maxDay) * chartH
    fill(d.kwh > report.kpis.dailyKwh * 1.08 ? C.warn : C.cyan)
    doc.rect(M + k * bw + 3, y + chartH - h, bw - 6, h, 'F')
    ink(C.muted); doc.setFontSize(8); doc.setFont('helvetica', 'normal')
    doc.text(`${d.label} ${d.kwh.toFixed(0)}`, M + k * bw + bw / 2, y + chartH + 5, { align: 'center' })
  })
  ink(C.muted); doc.setFontSize(8); doc.text(`dashed = typical day (${num(report.kpis.dailyKwh)} kWh)`, W - M, y - 1, { align: 'right' })
  y += chartH + 14

  y = heading('Tariff comparison (monthly, ToD)', y)
  report.tariffs.forEach((t) => {
    ink(t.current ? C.cyan : C.text); doc.setFont('helvetica', t.current ? 'bold' : 'normal'); doc.setFontSize(10)
    doc.text(pdfText(`${t.tariff}${t.current ? ' (current)' : ''}`), M, y)
    doc.text(`Rs ${t.rate}/kWh`, M + 80, y)
    doc.text(rs(t.bill), W - M, y, { align: 'right' })
    y += 6
  })
  y += 4
  y = heading('Bills, last six months', y)
  const maxBill = Math.max(...report.months.map((m) => m.bill)) * 1.1
  const mw = (W - 2 * M) / report.months.length
  report.months.forEach((m, k) => {
    const h = (m.bill / maxBill) * 32
    fill(C.teal); doc.rect(M + k * mw + 4, y + 32 - h, mw - 8, h, 'F')
    ink(C.muted); doc.setFontSize(8)
    doc.text(pdfText(m.label), M + k * mw + mw / 2, y + 37, { align: 'center' })
    doc.text(rs(m.bill), M + k * mw + mw / 2, y + 41, { align: 'center' })
  })

  // ── Page 2 ──
  doc.addPage()
  page()
  y = heading('Detected anomalies, last 14 days', 18)
  ink(C.muted); doc.setFontSize(8); doc.setFont('helvetica', 'normal')
  doc.text('Hourly detector: robust z-score against the same hour on recent days of the same kind.', M, y); y += 6
  if (!report.anomalies.length) { ink(C.good); doc.setFontSize(10); doc.text('No anomalous hours in the last two weeks.', M, y); y += 8 }
  report.anomalies.slice(0, 10).forEach((a) => {
    ink(C.text); doc.setFontSize(10)
    doc.text(pdfText(a.when), M, y)
    doc.text(`${a.kwh.toFixed(1)} kWh`, M + 70, y)
    ink(C.muted); doc.text(`expected ${a.expected.toFixed(1)}`, M + 100, y)
    ink(a.ratio > 0 ? C.crit : C.warn); doc.text(`${a.ratio > 0 ? '+' : ''}${Math.round(a.ratio * 100)}%`, W - M, y, { align: 'right' })
    y += 6
  })
  y += 6
  y = heading('Behaviour', y)
  ink(C.text); doc.setFontSize(10)
  doc.text(pdfText(`Clustering model (k-means, k = 5): ${report.cluster.name}. ${Math.round(report.kpis.peakShare * 100)}% of the typical day falls in 17:00-22:00.`), M, y)
  y += 12
  y = heading('Recommendations', y)
  report.recommendations.forEach((r, k) => {
    ink(C.text); doc.setFont('helvetica', 'bold'); doc.setFontSize(10)
    doc.text(pdfText(`${k + 1}. ${r.title}`), M, y)
    ink(C.good); doc.text(`-${rs(r.saving)}/month`, W - M, y, { align: 'right' })
    ink(C.muted); doc.setFont('helvetica', 'normal'); doc.setFontSize(9)
    const d = doc.splitTextToSize(pdfText(r.detail), W - 2 * M - 6)
    doc.text(d, M + 4, y + 5)
    y += 7 + d.length * 4
  })
  ink(C.muted); doc.setFontSize(8)
  doc.text(pdfText(`Bill estimator weekly backtest error for this meter: ${rs(report.billBacktest.error)}. Generated by ${brand}.`), M, H - 12)
  await nextFrame()

  onStep(3)
  doc.save(`${brand.replace(/[^\w-]+/g, '_')}_${hh.id}_report.pdf`)
}
