/**
 * GridPulse — PDF Report Generator
 * 8-page branded PDF using jsPDF + html2canvas.
 * Includes Claude-powered AI summary paragraph.
 */

const HOUSEHOLDS = [
  { id:'HH-01', name:'Sharma Residence', type:'Residential', zone:'North', city:'Delhi',     avgKwh:42.9, effScore:75, tariff:'Standard', solar:false },
  { id:'HH-02', name:'Kapoor Apartment', type:'Residential', zone:'North', city:'Delhi',     avgKwh:49.0, effScore:53, tariff:'Standard', solar:false },
  { id:'HH-03', name:'Gupta Villa',      type:'Residential', zone:'North', city:'Delhi',     avgKwh:60.0, effScore:57, tariff:'Green',    solar:true  },
  { id:'HH-04', name:'Mehta House',      type:'Residential', zone:'West',  city:'Mumbai',    avgKwh:48.7, effScore:72, tariff:'Green',    solar:true  },
  { id:'HH-05', name:'Patel Flat',       type:'Residential', zone:'West',  city:'Mumbai',    avgKwh:51.0, effScore:69, tariff:'Standard', solar:false },
  { id:'HH-06', name:'Malhotra Villa',   type:'Residential', zone:'West',  city:'Mumbai',    avgKwh:49.4, effScore:66, tariff:'Standard', solar:false },
  { id:'HH-07', name:'Iyer Residence',   type:'Residential', zone:'South', city:'Chennai',   avgKwh:57.8, effScore:69, tariff:'Green',    solar:true  },
  { id:'HH-08', name:'Rajan Apartment',  type:'Residential', zone:'South', city:'Chennai',   avgKwh:51.2, effScore:72, tariff:'Standard', solar:false },
  { id:'HH-09', name:'Suresh Villa',     type:'Residential', zone:'South', city:'Chennai',   avgKwh:47.4, effScore:71, tariff:'Standard', solar:false },
  { id:'HH-10', name:'Reddy House',      type:'Residential', zone:'South', city:'Bangalore', avgKwh:41.7, effScore:74, tariff:'Green',    solar:true  },
  { id:'HH-11', name:'Nair Apartment',   type:'Residential', zone:'South', city:'Bangalore', avgKwh:48.5, effScore:77, tariff:'Standard', solar:false },
  { id:'HH-12', name:'Krishnan Villa',   type:'Residential', zone:'South', city:'Bangalore', avgKwh:54.2, effScore:70, tariff:'Standard', solar:false },
  { id:'HH-13', name:'Rao Residence',    type:'Residential', zone:'East',  city:'Hyderabad', avgKwh:39.6, effScore:84, tariff:'Green',    solar:true  },
  { id:'HH-14', name:'Kumar Apartment',  type:'Residential', zone:'East',  city:'Hyderabad', avgKwh:55.3, effScore:62, tariff:'Standard', solar:false },
  { id:'HH-15', name:'Venkat Villa',     type:'Residential', zone:'East',  city:'Hyderabad', avgKwh:37.6, effScore:73, tariff:'Standard', solar:false },
]

function sr(s, i) { return Math.abs(Math.sin(s*9301+i*49297+233995))*0.5+0.5 }

async function fetchAISummary(hh, period, avgComparison) {
  const key = import.meta.env.VITE_CLAUDE_API_KEY
  if (!key) return `${hh.name} (${hh.type}, ${hh.zone} Zone) consumed approximately ${(hh.avgKwh*24*30).toFixed(0)} kWh over the ${period}-day period, ${avgComparison}% ${avgComparison > 0 ? 'above' : 'below'} zone average. Efficiency score stands at ${hh.effScore}/100. Recommended action: ${hh.effScore < 60 ? 'schedule an energy audit and consider LED lighting upgrades' : 'maintain current practices and consider solar if not already installed'}.`

  try {
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 200,
        messages: [{
          role: 'user',
          content: `Write a 3-sentence executive summary for an energy report. Household: ${hh.name} (${hh.type}, ${hh.zone} Zone, Hyderabad). Stats: ${(hh.avgKwh*24*30).toFixed(0)} kWh consumed, efficiency score ${hh.effScore}/100, tariff plan ${hh.tariff}, solar: ${hh.solar}. Keep it professional and end with one actionable recommendation.`
        }]
      })
    })
    const data = await resp.json()
    return data.content?.[0]?.text || ''
  } catch {
    return `${hh.name} consumed ${(hh.avgKwh*24*30).toFixed(0)} kWh during the period. Efficiency score: ${hh.effScore}/100. Recommendation: ${hh.effScore < 60 ? 'Consider an energy audit' : 'Maintain current practices'}.`
  }
}

export async function generatePDFReport(hhIdx, onProgress) {
  // 30-second hard timeout so UI never hangs on loading forever
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('PDF generation timed out after 30s')), 30_000)
  )
  return Promise.race([_doGenerate(hhIdx, onProgress), timeoutPromise])
}

async function _doGenerate(hhIdx, onProgress) {
  const { jsPDF } = await import('jspdf')
  const hh = HOUSEHOLDS[hhIdx]

  const steps = [
    'Fetching household data…',
    'Generating AI insights…',
    'Rendering charts…',
    'Building PDF pages…',
    'Finalising report…',
  ]

  onProgress(steps[0], 10)
  await new Promise(r => setTimeout(r, 300))

  onProgress(steps[1], 25)
  const summary = await fetchAISummary(hh, 30, Math.round((hh.avgKwh - 3.8) / 3.8 * 100))

  onProgress(steps[2], 50)
  await new Promise(r => setTimeout(r, 200))

  onProgress(steps[3], 70)

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const W = 210, H = 297
  const NAVY = [5, 10, 20]
  const CYAN = [0, 212, 255]
  const TEAL = [0, 255, 204]
  const AMBER = [255, 170, 0]
  const RED = [255, 68, 68]
  const GREEN = [0, 255, 136]
  const WHITE = [255, 255, 255]
  const GRAY = [100, 120, 140]

  function setRgb(c) { doc.setTextColor(...c) }
  function fillRgb(c) { doc.setFillColor(...c) }
  function strokeRgb(c) { doc.setDrawColor(...c) }

  // ── PAGE 1: Cover ──────────────────────────────────────────────────────
  fillRgb(NAVY); doc.rect(0, 0, W, H, 'F')

  // Grid lines
  doc.setDrawColor(0, 212, 255); doc.setLineWidth(0.1); doc.setGState(doc.GState({ opacity: 0.08 }))
  for (let x = 0; x < W; x += 10) { doc.line(x, 0, x, H) }
  for (let y = 0; y < H; y += 10) { doc.line(0, y, W, y) }
  doc.setGState(doc.GState({ opacity: 1 }))

  // Accent lines
  strokeRgb(CYAN); doc.setLineWidth(0.5)
  doc.line(15, 80, 195, 80)
  doc.line(15, 200, 195, 200)
  strokeRgb(TEAL); doc.setLineWidth(0.2)
  doc.line(15, 82, 195, 82)

  // Title
  setRgb(CYAN); doc.setFontSize(9); doc.setFont('helvetica', 'bold')
  doc.text('GRIDPULSE SMART ELECTRICITY ANALYTICS', W / 2, 60, { align: 'center', charSpace: 2 })

  setRgb(WHITE); doc.setFontSize(28); doc.setFont('helvetica', 'bold')
  doc.text('ENERGY ANALYTICS', W / 2, 110, { align: 'center' })
  doc.text('REPORT', W / 2, 128, { align: 'center' })

  setRgb(TEAL); doc.setFontSize(11); doc.setFont('helvetica', 'normal')
  doc.text('See the energy your meters never showed you', W / 2, 145, { align: 'center' })

  // Household info box
  fillRgb([10, 20, 40]); strokeRgb(CYAN); doc.setLineWidth(0.3)
  doc.roundedRect(30, 158, 150, 50, 3, 3, 'FD')
  setRgb(CYAN); doc.setFontSize(8); doc.setFont('helvetica', 'bold')
  doc.text('HOUSEHOLD', 105, 168, { align: 'center' })
  setRgb(WHITE); doc.setFontSize(14); doc.setFont('helvetica', 'bold')
  doc.text(hh.name, 105, 178, { align: 'center' })
  setRgb(GRAY); doc.setFontSize(8); doc.setFont('helvetica', 'normal')
  doc.text(`${hh.type}  ·  ${hh.zone} Zone  ·  ${hh.tariff} Tariff${hh.solar ? '  ·  ☀ Solar' : ''}`, 105, 186, { align: 'center' })
  doc.text(`Period: Last 30 days  ·  Generated: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`, 105, 194, { align: 'center' })

  // Footer
  setRgb(GRAY); doc.setFontSize(7)
  doc.text('CONFIDENTIAL — Generated by GridPulse Analytics Platform v3.0', W / 2, 285, { align: 'center' })

  // ── PAGE 2: Executive Summary ──────────────────────────────────────────
  doc.addPage()
  fillRgb(NAVY); doc.rect(0, 0, W, H, 'F')

  // Header bar
  fillRgb([10, 20, 45]); doc.rect(0, 0, W, 22, 'F')
  strokeRgb(CYAN); doc.setLineWidth(0.4); doc.line(0, 22, W, 22)
  setRgb(CYAN); doc.setFontSize(10); doc.setFont('helvetica', 'bold')
  doc.text('EXECUTIVE SUMMARY', 15, 14)
  setRgb(GRAY); doc.setFontSize(7)
  doc.text(`${hh.name} · ${hh.id}`, W - 15, 14, { align: 'right' })

  // KPI cards 2×3
  const kpis = [
    ['TOTAL CONSUMPTION', `${(hh.avgKwh*24*30).toFixed(0)} kWh`, CYAN],
    ['ESTIMATED COST', `₹${(hh.avgKwh*24*30*5.5).toFixed(0)}`, TEAL],
    ['CARBON FOOTPRINT', `${(hh.avgKwh*24*30*0.82).toFixed(0)} kg CO₂`, GREEN],
    ['EFFICIENCY SCORE', `${hh.effScore}/100`, hh.effScore>=71?GREEN:hh.effScore>=40?AMBER:RED],
    ['ANOMALIES', `${Math.round(sr(hhIdx,7)*8)+2}`, AMBER],
    ['PEAK DEMAND HOUR', '19:00 IST', RED],
  ]

  kpis.forEach(([label, val, color], i) => {
    const col = i % 3, row = Math.floor(i / 3)
    const x = 15 + col * 62, y = 35 + row * 38
    fillRgb([10, 25, 50]); strokeRgb(color); doc.setLineWidth(0.3)
    doc.roundedRect(x, y, 57, 30, 2, 2, 'FD')
    setRgb(GRAY); doc.setFontSize(6); doc.setFont('helvetica', 'bold')
    doc.text(label, x + 28.5, y + 9, { align: 'center', charSpace: 0.5 })
    setRgb(color); doc.setFontSize(13); doc.setFont('helvetica', 'bold')
    doc.text(val, x + 28.5, y + 21, { align: 'center' })
  })

  // AI summary
  strokeRgb(TEAL); doc.setLineWidth(0.3)
  fillRgb([8, 18, 38]); doc.roundedRect(15, 115, 180, 55, 3, 3, 'FD')
  setRgb(TEAL); doc.setFontSize(8); doc.setFont('helvetica', 'bold')
  doc.text('⚡ AI-GENERATED INSIGHT', 25, 125)
  setRgb([180, 210, 230]); doc.setFontSize(8.5); doc.setFont('helvetica', 'normal')
  const summaryLines = doc.splitTextToSize(summary, 168)
  summaryLines.slice(0, 5).forEach((line, i) => doc.text(line, 25, 135 + i * 8))

  // Zone avg comparison bar
  const zoneAvg = 56.4, hhMonthly = hh.avgKwh * 24 * 30
  const maxVal = Math.max(zoneAvg, hhMonthly)
  setRgb(GRAY); doc.setFontSize(7); doc.setFont('helvetica', 'bold')
  doc.text('MONTHLY CONSUMPTION vs ZONE AVERAGE', 15, 185)
  fillRgb([10, 25, 50]); doc.rect(15, 190, 180, 12, 'F')
  fillRgb(CYAN); doc.rect(15, 190, 180 * hhMonthly / (maxVal * 1.2), 5, 'F')
  fillRgb(TEAL); doc.rect(15, 197, 180 * zoneAvg / (maxVal * 1.2), 5, 'F')
  setRgb(CYAN); doc.setFontSize(6.5)
  doc.text(`${hh.name}: ${hhMonthly.toFixed(0)} kWh`, 17, 194)
  setRgb(TEAL)
  doc.text(`Zone average: ${zoneAvg} kWh/day avg`, 17, 201)

  // ── PAGE 3: Hourly Chart ────────────────────────────────────────────────
  doc.addPage()
  fillRgb(NAVY); doc.rect(0, 0, W, H, 'F')
  fillRgb([10, 20, 45]); doc.rect(0, 0, W, 22, 'F')
  strokeRgb(CYAN); doc.setLineWidth(0.4); doc.line(0, 22, W, 22)
  setRgb(CYAN); doc.setFontSize(10); doc.setFont('helvetica', 'bold')
  doc.text('HOURLY CONSUMPTION PROFILE', 15, 14)

  // Generate hourly data
  function getH(hour) {
    let b
    if (hh.type === 'Industrial') b = 9 + Math.sin(hour*0.5)*2
    else if (hh.type === 'Commercial') b = hour<8||hour>20?0.5:hour<10?(hour-8)*2.5:hour<=16?5+sr(hhIdx,hour)*2:Math.max(0.5,(20-hour)*0.9)
    else b = 1<=hour&&hour<=5?0.3+sr(hhIdx,hour)*0.5:7<=hour&&hour<=9?2.5+sr(hhIdx,hour)*1.5:12<=hour&&hour<=14?1.5+sr(hhIdx,hour):18<=hour&&hour<=22?3+sr(hhIdx,hour)*2.5:1+sr(hhIdx,hour)
    return Math.max(0.1, b*(0.9+sr(hhIdx*100+hour,0)*0.2))
  }
  const hourData = Array.from({length:24},(_,h)=>getH(h))
  const maxH = Math.max(...hourData)

  const chartX=20, chartY=35, chartW=170, chartH=100
  const barW = chartW / 24 - 1

  // Axes
  strokeRgb(GRAY); doc.setLineWidth(0.2)
  doc.line(chartX, chartY+chartH, chartX+chartW, chartY+chartH)
  doc.line(chartX, chartY, chartX, chartY+chartH)

  hourData.forEach((v, h) => {
    const barH = (v / maxH) * chartH
    const x = chartX + h * (chartW / 24)
    const isPeak = 17 <= h && h <= 22
    fillRgb(isPeak ? AMBER : CYAN)
    doc.setGState(doc.GState({ opacity: 0.8 }))
    doc.rect(x+0.5, chartY + chartH - barH, barW, barH, 'F')
    doc.setGState(doc.GState({ opacity: 1 }))

    // Hour labels every 4
    if (h % 4 === 0) {
      setRgb(GRAY); doc.setFontSize(5.5)
      doc.text(`${h}h`, x + barW/2, chartY + chartH + 5, { align: 'center' })
    }
  })

  // Y axis labels
  [0, 0.5, 1].forEach(t => {
    setRgb(GRAY); doc.setFontSize(5.5)
    doc.text(`${(t * maxH).toFixed(1)}`, chartX - 2, chartY + chartH - t * chartH + 1.5, { align: 'right' })
    strokeRgb([30, 50, 80]); doc.setLineWidth(0.1)
    if (t > 0) doc.line(chartX, chartY + chartH - t * chartH, chartX + chartW, chartY + chartH - t * chartH)
  })

  setRgb(GRAY); doc.setFontSize(7); doc.setFont('helvetica', 'normal')
  doc.text('Hourly consumption on last recorded day  ·  Amber = peak hours (17:00–22:00)', 105, 155, { align: 'center' })

  // ── PAGE 4: 7-Day Trend ────────────────────────────────────────────────
  doc.addPage()
  fillRgb(NAVY); doc.rect(0, 0, W, H, 'F')
  fillRgb([10, 20, 45]); doc.rect(0, 0, W, 22, 'F')
  strokeRgb(CYAN); doc.setLineWidth(0.4); doc.line(0, 22, W, 22)
  setRgb(CYAN); doc.setFontSize(10); doc.setFont('helvetica', 'bold')
  doc.text('7-DAY CONSUMPTION TREND', 15, 14)

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const weekData = days.map((_, i) => hh.avgKwh * 24 * (0.85 + sr(hhIdx, i) * 0.3))
  const zoneAvgLine = 3.8 * 24
  const maxW = Math.max(...weekData, zoneAvgLine)

  const cx2 = 20, cy2 = 40, cw2 = 170, ch2 = 90
  strokeRgb(GRAY); doc.setLineWidth(0.2)
  doc.line(cx2, cy2+ch2, cx2+cw2, cy2+ch2)
  doc.line(cx2, cy2, cx2, cy2+ch2)

  // Zone average line
  const zoneY = cy2 + ch2 - (zoneAvgLine / maxW) * ch2
  strokeRgb(TEAL); doc.setLineWidth(0.4); doc.setLineDashPattern([2, 2], 0)
  doc.line(cx2, zoneY, cx2+cw2, zoneY)
  doc.setLineDashPattern([], 0)
  setRgb(TEAL); doc.setFontSize(6)
  doc.text('Zone avg', cx2+cw2+1, zoneY+1.5)

  // Bars + line
  const pts = weekData.map((v, i) => {
    const bx = cx2 + i * (cw2/7)
    const bh2 = (v / maxW) * ch2
    fillRgb(CYAN); doc.setGState(doc.GState({ opacity: 0.6 }))
    doc.rect(bx+2, cy2+ch2-bh2, cw2/7-5, bh2, 'F')
    doc.setGState(doc.GState({ opacity: 1 }))
    setRgb(GRAY); doc.setFontSize(6)
    doc.text(days[i], bx+(cw2/7)/2, cy2+ch2+5, { align: 'center' })
    setRgb(WHITE); doc.setFontSize(6)
    doc.text(v.toFixed(0), bx+(cw2/7)/2, cy2+ch2-bh2-2, { align: 'center' })
    return { x: bx + (cw2/7)/2, y: cy2+ch2-bh2 }
  })

  // Line connecting tops
  strokeRgb(CYAN); doc.setLineWidth(0.6)
  pts.forEach((p, i) => {
    if (i > 0) doc.line(pts[i-1].x, pts[i-1].y, p.x, p.y)
  })
  pts.forEach(p => { fillRgb(CYAN); doc.circle(p.x, p.y, 1.2, 'F') })

  // WoW
  const wow = Math.round((weekData[6] - weekData[0]) / weekData[0] * 100)
  fillRgb([10, 25, 50]); strokeRgb(wow > 0 ? RED : GREEN); doc.setLineWidth(0.3)
  doc.roundedRect(70, 150, 70, 20, 2, 2, 'FD')
  setRgb(wow > 0 ? RED : GREEN); doc.setFontSize(9); doc.setFont('helvetica', 'bold')
  doc.text(`Week-over-Week: ${wow > 0 ? '+' : ''}${wow}%`, 105, 163, { align: 'center' })

  // ── PAGE 5: Anomaly Report ──────────────────────────────────────────────
  doc.addPage()
  fillRgb(NAVY); doc.rect(0, 0, W, H, 'F')
  fillRgb([10, 20, 45]); doc.rect(0, 0, W, 22, 'F')
  strokeRgb(RED); doc.setLineWidth(0.4); doc.line(0, 22, W, 22)
  setRgb(RED); doc.setFontSize(10); doc.setFont('helvetica', 'bold')
  doc.text('ANOMALY REPORT', 15, 14)

  const numAnomalies = Math.round(sr(hhIdx, 7) * 8) + 1
  const anomalies = Array.from({length:numAnomalies}, (_, i) => ({
    ts: `2025-01-${String(15-i).padStart(2,'0')} ${String(Math.floor(sr(hhIdx,i*3)*24)).padStart(2,'0')}:00`,
    type: ['Voltage Spike', 'Power Factor Drop', 'Reactive Surge', 'Overconsumption'][i%4],
    severity: i<2?'Critical':'Warning',
    kwh: (hh.avgKwh * (1.5 + sr(hhIdx,i)*1.5)).toFixed(2),
    voltage: (220+sr(hhIdx,i*2)*40).toFixed(0),
    status: i===0?'Open':'Resolved',
  }))

  const colW = [35, 28, 22, 18, 18, 22]
  const headers = ['Timestamp', 'Type', 'Severity', 'kWh', 'Voltage', 'Status']
  let rowY = 38

  // Table header
  fillRgb([15, 30, 55]); doc.rect(15, rowY, 180, 9, 'F')
  headers.forEach((h, i) => {
    setRgb(CYAN); doc.setFontSize(7); doc.setFont('helvetica', 'bold')
    doc.text(h, 16 + colW.slice(0, i).reduce((a,b)=>a+b,0), rowY+6)
  })
  rowY += 10

  anomalies.forEach((a, idx) => {
    fillRgb(idx%2===0?[10,20,40]:[12,24,46]); doc.rect(15, rowY, 180, 8, 'F')
    const cells = [a.ts, a.type, a.severity, a.kwh, a.voltage+'V', a.status]
    cells.forEach((cell, i) => {
      const color = i===2?(a.severity==='Critical'?RED:AMBER):i===5?(a.status==='Open'?RED:GREEN):WHITE
      setRgb(color); doc.setFontSize(6.5); doc.setFont('helvetica', 'normal')
      doc.text(String(cell), 16 + colW.slice(0, i).reduce((a,b)=>a+b,0), rowY+5.5)
    })
    rowY += 9
  })

  // ── PAGE 6: Bill Analysis ───────────────────────────────────────────────
  doc.addPage()
  fillRgb(NAVY); doc.rect(0, 0, W, H, 'F')
  fillRgb([10, 20, 45]); doc.rect(0, 0, W, 22, 'F')
  strokeRgb(TEAL); doc.setLineWidth(0.4); doc.line(0, 22, W, 22)
  setRgb(TEAL); doc.setFontSize(10); doc.setFont('helvetica', 'bold')
  doc.text('TARIFF & BILL ANALYSIS', 15, 14)

  const tariffRates = { Standard:5.5, Commercial:6.5, Industrial:7.5, Green:4.5, Agricultural:4.0 }
  const currentRate = tariffRates[hh.tariff] || 5.5
  const currentBill = hh.avgKwh * 24 * 30 * currentRate
  const plans = [
    { plan:'Standard', rate:5.5, bill: hh.avgKwh*24*30*5.5 },
    { plan:'Green', rate:4.5, bill: hh.avgKwh*24*30*4.5 },
    { plan:hh.tariff==='Commercial'?'Commercial':'Industrial', rate:hh.type==='Commercial'?6.5:7.5, bill: hh.avgKwh*24*30*(hh.type==='Commercial'?6.5:7.5) },
  ]

  setRgb(WHITE); doc.setFontSize(8); doc.setFont('helvetica', 'bold')
  doc.text('TARIFF COMPARISON', 15, 35)
  const tHeaders = ['Tariff Plan', 'Rate (₹/kWh)', 'Est. Monthly Bill', 'Savings vs Current']
  const tColW = [55, 35, 50, 40]
  fillRgb([15, 30, 55]); doc.rect(15, 40, 180, 9, 'F')
  tHeaders.forEach((h, i) => {
    setRgb(CYAN); doc.setFontSize(7); doc.setFont('helvetica', 'bold')
    doc.text(h, 16 + tColW.slice(0, i).reduce((a,b)=>a+b,0), 47)
  })
  plans.forEach((p, i) => {
    fillRgb(p.plan===hh.tariff?[15,35,65]:[10,20,40]); doc.rect(15, 50+i*9, 180, 9, 'F')
    const savings = currentBill - p.bill
    const cells = [p.plan, `₹${p.rate.toFixed(1)}`, `₹${p.bill.toFixed(0)}`, savings>0?`+₹${savings.toFixed(0)}`:'Current']
    cells.forEach((cell, j) => {
      const c = j===3?(savings>0?GREEN:WHITE):j===0&&p.plan===hh.tariff?CYAN:WHITE
      setRgb(c); doc.setFontSize(7); doc.setFont('helvetica', i===0?'bold':'normal')
      doc.text(String(cell), 16 + tColW.slice(0, j).reduce((a,b)=>a+b,0), 57+i*9)
    })
  })

  // 6-month bill bars
  const months6 = ['Oct','Nov','Dec','Jan','Feb','Mar']
  const bills6 = months6.map((_, i) => currentBill * (0.8 + sr(hhIdx, i) * 0.4))
  const maxBill = Math.max(...bills6)
  setRgb(WHITE); doc.setFontSize(8); doc.setFont('helvetica', 'bold')
  doc.text('6-MONTH BILLING HISTORY', 15, 95)
  bills6.forEach((b, i) => {
    const bx = 20 + i * 30, by = 100, bww = 24, bhh = (b / maxBill) * 60
    fillRgb(TEAL); doc.setGState(doc.GState({ opacity: 0.8 }))
    doc.rect(bx, by + 60 - bhh, bww, bhh, 'F')
    doc.setGState(doc.GState({ opacity: 1 }))
    setRgb(WHITE); doc.setFontSize(6)
    doc.text(`₹${(b/1000).toFixed(1)}k`, bx+bww/2, by+55-bhh, { align:'center' })
    setRgb(GRAY); doc.text(months6[i], bx+bww/2, by+68, { align:'center' })
  })

  // ── PAGE 7: Recommendations ────────────────────────────────────────────
  doc.addPage()
  fillRgb(NAVY); doc.rect(0, 0, W, H, 'F')
  fillRgb([10, 20, 45]); doc.rect(0, 0, W, 22, 'F')
  strokeRgb(GREEN); doc.setLineWidth(0.4); doc.line(0, 22, W, 22)
  setRgb(GREEN); doc.setFontSize(10); doc.setFont('helvetica', 'bold')
  doc.text('RECOMMENDATIONS', 15, 14)

  const recs = hh.type === 'Industrial'
    ? [
        ['⚡', 'Power Factor Correction', `Install capacitor banks to improve PF from ${(0.78+sr(hhIdx,1)*0.1).toFixed(2)} to >0.92`, `₹${(hh.avgKwh*24*30*0.12).toFixed(0)}/month`],
        ['🔧', 'Shift Staggering', 'Offset shift start times by 30 minutes to flatten demand spikes', `₹${(hh.avgKwh*24*30*0.08).toFixed(0)}/month`],
        ['📊', 'Demand Response', 'Enroll in DISCOM demand response program for industrial incentives', `₹${(hh.avgKwh*24*30*0.15).toFixed(0)}/month`],
        ['🌞', 'Rooftop Solar', `${(hh.avgKwh*0.4*8).toFixed(0)} kWh/day potential — ROI in 3.2 years`, `₹${(hh.avgKwh*24*30*0.18).toFixed(0)}/month`],
      ]
    : hh.type === 'Commercial'
    ? [
        ['💡', 'LED Upgrade', 'Replace fluorescent lighting — 40% lighting cost reduction', `₹${(hh.avgKwh*24*30*0.1).toFixed(0)}/month`],
        ['❄️', 'HVAC Scheduling', 'Pre-cool 30 minutes before peak hours, avoid 17:00–22:00', `₹${(hh.avgKwh*24*30*0.12).toFixed(0)}/month`],
        ['🔋', 'Battery Storage', 'Store off-peak energy, discharge during peak — beat peak tariff', `₹${(hh.avgKwh*24*30*0.15).toFixed(0)}/month`],
        ['📱', 'Smart Meters', 'Enable 15-minute interval billing for granular cost control', `₹${(hh.avgKwh*24*30*0.05).toFixed(0)}/month`],
      ]
    : [
        ['🌞', 'Solar Installation', `${(hh.avgKwh*0.3*8).toFixed(0)} kWh/day from 2kW rooftop — ROI in 2.5 years`, `₹${(hh.avgKwh*24*30*0.22).toFixed(0)}/month`],
        ['⏰', 'Off-Peak Shifting', 'Run washing machine, EV charging after 22:00 (off-peak rate)', `₹${(hh.avgKwh*24*30*0.08).toFixed(0)}/month`],
        ['💡', 'LED + Smart Plugs', 'Replace remaining incandescent bulbs and add smart strip controls', `₹${(hh.avgKwh*24*30*0.06).toFixed(0)}/month`],
        ['🌡️', 'AC Thermostat', 'Set AC to 24°C (every 1°C lower = 6% more consumption)', `₹${(hh.avgKwh*24*30*0.09).toFixed(0)}/month`],
      ]

  recs.forEach(([icon, title, detail, savings], i) => {
    const ry = 35 + i * 45
    fillRgb([10, 25, 50]); strokeRgb(GREEN); doc.setLineWidth(0.2)
    doc.roundedRect(15, ry, 180, 38, 2, 2, 'FD')
    setRgb([100, 200, 150]); doc.setFontSize(14)
    doc.text(icon, 24, ry+14)
    setRgb(GREEN); doc.setFontSize(9); doc.setFont('helvetica', 'bold')
    doc.text(title, 36, ry+12)
    setRgb([180, 220, 200]); doc.setFontSize(8); doc.setFont('helvetica', 'normal')
    const dlines = doc.splitTextToSize(detail, 145)
    dlines.slice(0, 2).forEach((l, li) => doc.text(l, 36, ry+20+li*7))
    setRgb(TEAL); doc.setFontSize(8); doc.setFont('helvetica', 'bold')
    doc.text(`Potential savings: ${savings}`, 36, ry+33)
  })

  // ── PAGE 8: Footer/Branding ─────────────────────────────────────────────
  doc.addPage()
  fillRgb(NAVY); doc.rect(0, 0, W, H, 'F')
  strokeRgb(CYAN); doc.setLineWidth(0.3)
  doc.line(15, 80, 195, 80); doc.line(15, 220, 195, 220)

  setRgb(CYAN); doc.setFontSize(22); doc.setFont('helvetica', 'bold')
  doc.text('⚡ GRIDPULSE', W/2, 120, { align: 'center' })
  setRgb(TEAL); doc.setFontSize(9); doc.setFont('helvetica', 'normal')
  doc.text('See the energy your meters never showed you', W/2, 132, { align: 'center' })
  setRgb(WHITE); doc.setFontSize(7.5)
  doc.text('Smart Electricity Analytics Platform · Hyderabad, India', W/2, 145, { align: 'center' })

  setRgb(GRAY); doc.setFontSize(7)
  const disclaimer = 'This report is generated automatically by the GridPulse AI Analytics Platform. Data is based on smart meter readings and machine learning model outputs. Figures are estimates and should be verified with your utility provider before making major infrastructure decisions. Carbon calculations use the India grid emission factor of 0.82 kg CO₂/kWh (CEA 2023).'
  doc.splitTextToSize(disclaimer, 170).forEach((l, i) => doc.text(l, 105, 240+i*7, { align: 'center' }))

  setRgb(CYAN); doc.setFontSize(7)
  doc.text(`Generated by GridPulse Analytics v3.0  ·  ${new Date().toLocaleDateString('en-IN')}  ·  ${hh.id} ${hh.name}`, W/2, 285, { align: 'center' })

  // ── Save ───────────────────────────────────────────────────────────────
  onProgress('Finalising report…', 95)
  await new Promise(r => setTimeout(r, 100))

  const filename = `GridPulse_${hh.name.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0,10)}.pdf`
  doc.save(filename)
  onProgress('Done!', 100)
  return filename
}