/**
 * Household detail (/household/:id). Header with identity and key stats; tabs for Usage
 * (today vs typical, live feed, last two weeks), Bill (simulator + scheduler), Plan (monthly
 * target and savings), Insights
 * (each model's output with how it was computed) and Report (shareable, PDF).
 */
import { memo, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Line, Bar } from 'react-chartjs-2'
import { ChevronLeft, ChevronRight, Home as HomeIcon, Link2, FileDown, Activity, Target, IndianRupee, Sparkles, FileText, Sun, LineChart, Siren, Users, Zap, Lightbulb } from 'lucide-react'
import { useGridStore } from '../store'
import { useViewTime, useScenarios } from '../sim/useSim'
import { HOUSEHOLDS as HH } from '../data/households'
import { EMISSION_FACTOR } from '../constants'
import { dailyKwh, bill, consumedToday, billSoFar, billProjected, actualsUpTo, dailyHistory, peakShare, profileShare } from '../sim/selectors'
import { efficiencyBand } from '../sim/status'
import { splitT, dayToDate, formatHourLabel, minuteT } from '../sim/clock'
import { householdExpected, hourlyAnomaliesToday, clusterOf, clustering, forecastToday, billEstimatorScores, streamDetectorScores } from '../ai/models'
import { recommendationsFor } from '../ai/recommendations'
import { buildReport } from '../ai/report'
import { chartOptions, HOUR_LABELS, SERIES, TOKENS, alpha } from '../charts/theme'
import { PageHeader, Panel, PanelHeader, Stat, Tabs, TabPanel, Button, IconButton, Badge, DataTable, EmptyState, toast, cx } from '../components/ui'
import { BillTab } from './household/BillTab'
import { PlanTab } from './household/PlanTab'
import { PDFProgressOverlay, usePDFReport } from '../PDFOverlay'

const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`
const EMPTY = []
const TABS = [
  { id: 'usage', label: 'Usage', icon: Activity },
  { id: 'bill', label: 'Bill', icon: IndianRupee },
  { id: 'plan', label: 'Plan', icon: Target },
  { id: 'insights', label: 'Insights', icon: Sparkles },
  { id: 'report', label: 'Report', icon: FileText },
]

/** Subscribes to the meter on its own, so the hourly charts beside it don't redraw on every reading. */
function LiveFeed({ idx }) {
  const readings = useGridStore((s) => s.liveReadings[idx + 1]) || EMPTY
  return (
    <Panel>
      <PanelHeader title="Live meter feed" description="One reading every 2 seconds, last two minutes." action={readings.at(-1)?.flagged ? <Badge tone="critical" dot live>Anomaly</Badge> : <Badge tone="good" dot>In band</Badge>} />
      {readings.length < 2 ? <EmptyState title="Collecting readings" message="The first readings arrive within a few seconds." /> : (
        <div className="gp-chart" style={{ height: 200 }}>
          <Line
            data={{ labels: readings.map((r) => new Date(r.t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })), datasets: [
              { label: 'Draw (kW)', data: readings.map((r) => r.kw), borderColor: SERIES[0], borderWidth: 2, tension: 0.25, pointRadius: readings.map((r) => (r.flagged ? 4 : 0)), pointBackgroundColor: TOKENS.critical, pointBorderColor: TOKENS.critical, fill: false },
              { label: 'Expected', data: readings.map((r) => r.expected), borderColor: TOKENS.textDim, borderDash: [4, 4], borderWidth: 1.5, pointRadius: 0 },
            ] }}
            options={chartOptions({ legend: true, y: { title: 'kW', beginAtZero: false } })}
            role="img" aria-label="Live meter readings against the expected draw"
          />
        </div>
      )}
    </Panel>
  )
}

const UsageTab = memo(function UsageTab({ idx, T, scenarios, isLive }) {
  const { day, hour, frac } = splitT(T)
  const actual = actualsUpTo(idx, T, scenarios).map((v, h) => (h < hour ? v : h === hour ? v / Math.max(frac, 0.05) : null))
  const usual = householdExpected(idx, day)
  const history = useMemo(() => dailyHistory(idx, day - 14, day, scenarios), [idx, day, scenarios])
  const bands = [['Night 22–06', 22, 30], ['Morning 06–10', 6, 10], ['Day 10–17', 10, 17], ['Evening peak 17–22', 17, 22]]
  return (
    <div className="grid xl:grid-cols-2 gap-4">
      <Panel className="xl:col-span-2">
        <PanelHeader title="Today vs typical" description={`Solid = observed up to ${isLive ? 'now' : formatHourLabel(hour)} (the current hour shown as its rate so far). Dashed = this meter’s usual day (median of recent days of the same kind). Nothing after now is plotted as observed.`} />
        <div className="gp-chart" style={{ height: 240 }}>
          <Line
            data={{ labels: HOUR_LABELS, datasets: [
              { label: 'Today (observed)', data: actual, borderColor: SERIES[0], backgroundColor: alpha(SERIES[0], 0.12), fill: true, tension: 0.35, borderWidth: 2, pointRadius: 0, spanGaps: false },
              { label: 'Usual day', data: usual, borderColor: TOKENS.textDim, borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, tension: 0.35, fill: false },
            ] }}
            options={chartOptions({ legend: true, y: { title: 'kWh per hour' }, plugins: { nowLine: { index: hour + frac, label: isLive ? 'Now' : 'Replay' }, band: { from: 17, to: 21 } } })}
            role="img"
            aria-label={`Hourly use today against the usual day; ${consumedToday(idx, T, scenarios).toFixed(0)} kWh so far.`}
          />
        </div>
      </Panel>
      <LiveFeed idx={idx} />
      <Panel>
        <PanelHeader title="Last 14 days" description={`Daily kWh; typical day ${dailyKwh(idx).toFixed(0)} kWh.`} />
        <div className="gp-chart" style={{ height: 200 }}>
          <Bar
            data={{ labels: history.map((_, k) => dayToDate(day - 14 + k).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' })), datasets: [{ label: 'kWh', data: history, backgroundColor: SERIES[0], borderRadius: 4, maxBarThickness: 24 }] }}
            options={chartOptions({ y: { title: 'kWh / day' } })}
            role="img" aria-label="Daily consumption for the last 14 days"
          />
        </div>
      </Panel>
      <Panel className="xl:col-span-2">
        <PanelHeader title="When this home uses power" description="Share of the typical day in each part of the day." />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {bands.map(([label, a, b]) => {
            const s = profileShare(idx, a, b) // wraps past midnight for the night band
            return <Stat key={label} label={label} value={`${Math.round(s * 100)}%`} unit={`${(s * dailyKwh(idx)).toFixed(0)} kWh a day`} />
          })}
        </div>
      </Panel>
    </div>
  )
})

const InsightsTab = memo(function InsightsTab({ idx, T, scenarios }) {
  const { day, hour } = splitT(T)
  const hh = HH[idx]
  const usual = householdExpected(idx, day)
  const tonight = usual.slice(17, 22)
  const peakH = 17 + tonight.indexOf(Math.max(...tonight))
  const anomalies = hourlyAnomaliesToday(idx, T, scenarios)
  const flagged = anomalies.filter((r) => r.anomaly)
  const cl = clusterOf(idx, day)
  const c = clustering(day)
  const peers = HH.filter((_h, k) => k !== idx && c.labels[k] === cl.index)
  const f = forecastToday(T, scenarios)
  const contribution = usual[f.dayAhead.indexOf(Math.max(...f.dayAhead))] / Math.max(...f.dayAhead)
  const billRow = billEstimatorScores(day).rows[idx]
  const stream = streamDetectorScores()
  const recs = recommendationsFor(idx)
  const rows = [
    { icon: LineChart, tone: 'cyan', name: 'Demand forecast', value: `${Math.max(...tonight).toFixed(1)} kWh at ${formatHourLabel(peakH)}`, how: 'Median of the same hour on recent days of the same kind (weekday or weekend).', note: `Tonight’s peak hour for ${hh.id}` },
    { icon: Siren, tone: flagged.length ? 'critical' : 'good', name: 'Anomaly detection', value: flagged.length ? `${flagged.length} hour${flagged.length > 1 ? 's' : ''} flagged today` : `No anomalies in ${hour} completed hours`, how: `Hourly: robust z-score vs the same hour on recent days of the same kind. Live: rolling z-score on 2 s readings (F1 ${stream.f1.toFixed(2)} on injected faults).`, note: flagged.map((r) => `${formatHourLabel(r.hour)} ${r.ratio > 0 ? '+' : ''}${Math.round(r.ratio * 100)}%`).join(' · ') || 'Only completed hours are scored' },
    { icon: Users, tone: 'violet', name: 'Behaviour cluster', value: cl.name, how: `k-means (k = 5) on 14-day average load shape + weekend ratio; fleet silhouette ${c.silhouette.toFixed(2)}.`, note: peers.length ? `Same cluster: ${peers.map((p) => p.id).join(', ')}` : 'The only member of its cluster' },
    { icon: Zap, tone: 'warn', name: 'Peak contribution', value: `${(contribution * 100).toFixed(1)}% of the fleet peak`, how: 'This meter’s expected draw at the forecast fleet peak hour, as a share of the fleet total.', note: `${Math.round(peakShare(idx) * 100)}% of its day is in the 17–22 h window` },
    { icon: IndianRupee, tone: 'good', name: 'Bill estimate', value: `${rupees(billProjected(idx, T, scenarios))} this month`, how: 'Bill so far (observed, ToD) plus the typical bill for the rest of the month.', note: `Weekly backtest error for this meter: ${rupees(billRow.error)} (${((billRow.error / billRow.actual) * 100).toFixed(1)}%)` },
  ]
  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-4">
      <Panel>
        <PanelHeader title="Model outputs" description="What each model says about this household, and how it got there." />
        <ul className="grid gap-3">
          {rows.map((r) => {
            const Icon = r.icon
            return (
              <li key={r.name} className={cx('gp-panel p-3 flex gap-3', `tone-${r.tone}`)}>
                <Icon size={20} aria-hidden="true" className="text-tone flex-shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="gp-label">{r.name}</div>
                  <div className="text-base text-ink font-semibold">{r.value}</div>
                  <div className="gp-caption mt-1">{r.note}</div>
                  <div className="text-xs text-muted mt-1">How: {r.how}</div>
                </div>
              </li>
            )
          })}
        </ul>
      </Panel>
      <Panel>
        <PanelHeader title="Recommendations" description="Ranked by monthly saving." />
        <ul className="grid gap-2">
          {recs.map((r) => (
            <li key={r.id} className="gp-panel p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm text-ink flex items-start gap-2"><Lightbulb size={16} aria-hidden="true" className="text-teal flex-shrink-0 mt-0.5" />{r.title}</div>
                <span className="gp-num text-good text-sm whitespace-nowrap">−{rupees(r.saving)}</span>
              </div>
              <div className="gp-caption mt-1 pl-6">{r.detail}</div>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
})

const ReportView = memo(function ReportView({ idx, T, scenarios }) {
  const r = useMemo(() => buildReport(idx, T, scenarios), [idx, T, scenarios])
  return (
    <div className="grid gap-4">
      <Panel>
        <PanelHeader title="Executive summary" />
        <p className="text-base text-ink leading-relaxed max-w-[80ch]">{r.summary}</p>
      </Panel>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Typical day" value={`${r.kpis.dailyKwh.toFixed(0)} kWh`} unit={`${Math.abs(r.kpis.vsFleet).toFixed(0)}% ${r.kpis.vsFleet >= 0 ? 'above' : 'below'} fleet average`} />
        <Stat label="Monthly bill" value={rupees(r.kpis.bill)} unit="with ToD pricing" tone="teal" />
        <Stat label="Carbon / month" value={`${Math.round(r.kpis.carbonMonthKg)} kg`} unit={`CO₂ at ${EMISSION_FACTOR} kg/kWh`} />
        <Stat label="Efficiency" value={`${r.kpis.effScore}/100`} unit={`${r.kpis.effBand} · rank #${r.kpis.rank} of ${HH.length}`} tone={efficiencyBand(r.kpis.effScore).tone} />
      </div>
      <div className="grid xl:grid-cols-2 gap-4">
        <Panel>
          <PanelHeader title="Detected anomalies, last 14 days" description="Hourly detector against the same hour on recent days of the same kind." />
          <DataTable caption="Anomalous hours" rows={r.anomalies.map((a, k) => ({ ...a, id: k }))} empty={<EmptyState title="No anomalous hours" message="Nothing in the last two weeks crossed the detector’s threshold." tone="good" />} columns={[
            { key: 'when', label: 'When', primary: true },
            { key: 'kwh', label: 'Observed', align: 'right', render: (a) => <span className="gp-num">{a.kwh.toFixed(1)} kWh</span> },
            { key: 'expected', label: 'Expected', align: 'right', render: (a) => <span className="gp-num text-muted">{a.expected.toFixed(1)} kWh</span> },
            { key: 'ratio', label: 'Deviation', align: 'right', render: (a) => <span className={cx('gp-num text-tone', a.ratio > 0 ? 'tone-critical' : 'tone-warn')}>{a.ratio > 0 ? '+' : ''}{Math.round(a.ratio * 100)}%</span> },
          ]} />
        </Panel>
        <Panel>
          <PanelHeader title="Recommendations" />
          <ol className="grid gap-2 list-decimal pl-5">
            {r.recommendations.map((x) => <li key={x.id} className="text-sm text-ink">{x.title} <span className="gp-num text-good">−{rupees(x.saving)}/mo</span><div className="gp-caption">{x.detail}</div></li>)}
          </ol>
        </Panel>
      </div>
    </div>
  )
})

export default function PageHousehold({ idx }) {
  const myHousehold = useGridStore((s) => s.myHousehold)
  const setMyHousehold = useGridStore((s) => s.setMyHousehold)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { T, isLive } = useViewTime()
  const scenarios = useScenarios()
  const { generating, progress, step, error, generate, retry, dismiss } = usePDFReport()
  const [copied, setCopied] = useState(false)
  const hh = HH[idx]
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'usage'
  const setTab = (t) => setParams((p) => { const n = new URLSearchParams(p); if (t === 'usage') n.delete('tab'); else n.set('tab', t); return n }, { replace: true })
  const go = (d) => navigate(`/household/${HH[(idx + d + HH.length) % HH.length].id}${tab !== 'usage' ? `?tab=${tab}` : ''}`)
  const tm = minuteT(T)
  const eff = efficiencyBand(hh.effScore)
  const isMine = hh.id === myHousehold

  async function share() {
    const url = `${window.location.origin}/household/${hh.id}?tab=report`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success('Report link copied')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.info(`Share this link: ${url}`)
    }
  }

  return (
    <div>
      <PDFProgressOverlay generating={generating} progress={progress} step={step} error={error} onRetry={retry} onDismiss={dismiss} />
      <PageHeader
        title={hh.name}
        meta={<><span>{hh.id} · {hh.type} · {hh.city}, {hh.zone} zone · {hh.tariff} tariff · {hh.residents ? `${hh.residents} residents` : 'business premises'} · simulated meter</span>{hh.solar && <Badge tone="good" icon={Sun}>Solar</Badge>}{isMine && <Badge tone="cyan" icon={HomeIcon}>My home</Badge>}</>}
        actions={<>
          <IconButton icon={ChevronLeft} label="Previous household" onClick={() => go(-1)} />
          <IconButton icon={ChevronRight} label="Next household" onClick={() => go(1)} />
          {!isMine && <Button variant="ghost" icon={HomeIcon} onClick={() => { setMyHousehold(hh.id); toast.success(`${hh.id} is now your home`) }}>Set as my home</Button>}
          <Button variant="ghost" icon={Link2} onClick={share}>{copied ? 'Copied' : 'Share report'}</Button>
          <Button icon={FileDown} disabled={generating} onClick={() => generate(idx)}>{generating ? 'Generating…' : 'PDF'}</Button>
        </>}
      />
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-4">
        <Stat label="Typical day" value={`${dailyKwh(idx).toFixed(0)} kWh`} unit={`${hh.avgKwh} kWh/h average`} />
        <Stat label="Today so far" value={`${consumedToday(idx, T, scenarios).toFixed(0)} kWh`} unit={isLive ? 'since 00:00 IST' : 'at the replay time'} live={isLive} />
        <Stat label="Monthly bill" value={rupees(bill(idx))} unit="typical month, ToD pricing" tone="teal" />
        <Stat label="Bill so far" value={rupees(billSoFar(idx, T, scenarios))} unit={`${rupees(billProjected(idx, T, scenarios))} projected`} tone="teal" live={isLive} />
        <Stat label="Efficiency" value={hh.effScore} unit={eff.label} tone={eff.tone} />
        <Stat label="Carbon / day" value={`${Math.round(dailyKwh(idx) * EMISSION_FACTOR)} kg`} unit="CO₂" />
      </div>
      <Tabs label="Household sections" idPrefix="hh" tabs={TABS} value={tab} onChange={setTab} className="mb-4" />
      <TabPanel id="usage" value={tab} idPrefix="hh"><UsageTab idx={idx} T={tm} scenarios={scenarios} isLive={isLive} /></TabPanel>
      <TabPanel id="bill" value={tab} idPrefix="hh"><BillTab idx={idx} T={tm} /></TabPanel>
      <TabPanel id="plan" value={tab} idPrefix="hh"><PlanTab idx={idx} T={tm} scenarios={scenarios} /></TabPanel>
      <TabPanel id="insights" value={tab} idPrefix="hh"><InsightsTab idx={idx} T={tm} scenarios={scenarios} /></TabPanel>
      <TabPanel id="report" value={tab} idPrefix="hh">
        <div className="flex flex-wrap gap-2 mb-4">
          <Button icon={FileDown} disabled={generating} onClick={() => generate(idx)}>Download PDF</Button>
          <Button variant="ghost" icon={Link2} onClick={share}>Copy shareable link</Button>
        </div>
        <ReportView idx={idx} T={tm} scenarios={scenarios} />
      </TabPanel>
    </div>
  )
}
