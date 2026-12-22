/**
 * Home — personal + fleet overview. Left: "My home" (today vs usual, bill so far, rank, the
 * top recommendations). Right: the live fleet and a skyline of every meter. Below: the five
 * AI models, each showing a value computed now.
 */
import { memo, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { PlayCircle, X, TrendingUp, TrendingDown, Siren, Users, Zap, IndianRupee, LineChart, ArrowRight, Lightbulb, Trophy, Gauge } from 'lucide-react'
import { useGridStore } from '../store'
import { useViewport } from '../hooks/useViewport'
import { useViewTime, useScenarios, useMyIndex } from '../sim/useSim'
import { HOUSEHOLDS as HH } from '../data/households'
import { actualsUpTo, consumedToday, billSoFar, billProjected, stressAt, drawAt, dailyKwh } from '../sim/selectors'
import { rateAt } from '../sim/fleet'
import { stressBand, efficiencyBand, typeTone } from '../sim/status'
import { formatHourLabel, minuteT, splitT } from '../sim/clock'
import { isOpen } from '../store/alertSlice'
import { weeklyStats } from '../sim/community'
import { householdExpected, forecastToday, peakForecast, clusterOf, clustering, streamDetectorScores, billEstimatorScores } from '../ai/models'
import { recommendationsFor } from '../ai/recommendations'
import { TargetSummary } from './household/PlanTab'
import { PageHeader, Panel, PanelHeader, Stat, Button, IconButton, Badge, cx } from '../components/ui'
import { DayCurve, Skyline } from '../components/viz'

const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`

function TourCard() {
  const seen = useGridStore((s) => s.onboardingSeen)
  if (seen) return null
  const s = useGridStore.getState
  return (
    <Panel tone="teal" className="flex flex-wrap items-center gap-3 mb-4">
      <PlayCircle size={22} aria-hidden="true" className="text-teal" />
      <div className="flex-1 min-w-[220px]">
        <div className="text-base text-ink font-semibold">New here? Take the 60-second tour</div>
        <p className="gp-caption">Eight stops across the dashboard. Everything you see is a simulated fleet of 15 Indian meters.</p>
      </div>
      <Button tone="teal" icon={PlayCircle} onClick={() => s().toggleDemoMode()}>Start tour</Button>
      <IconButton icon={X} label="Dismiss the tour card" onClick={() => s().dismissOnboarding()} />
    </Panel>
  )
}

const MyHome = memo(function MyHome({ i, T, scenarios }) {
  const hh = HH[i]
  const { day, hour, frac } = splitT(T)
  const usual = householdExpected(i, day)
  const today = actualsUpTo(i, T, scenarios)
  const todayHourly = today.map((v, h) => (h < hour ? v : h === hour ? v / Math.max(frac, 0.05) : null))
  const used = consumedToday(i, T, scenarios)
  const usualSoFar = usual.slice(0, hour).reduce((a, b) => a + b, 0) + usual[hour] * frac
  const delta = usualSoFar ? (used / usualSoFar - 1) * 100 : 0
  const weekly = useMemo(() => weeklyStats(T, scenarios), [Math.floor(T), scenarios]) // eslint-disable-line react-hooks/exhaustive-deps
  const rank = [...HH].sort((a, b) => b.effScore - a.effScore).findIndex((h) => h.id === hh.id) + 1
  const change = weekly[i].change * 100
  const recs = recommendationsFor(i).slice(0, 3)
  const eff = efficiencyBand(hh.effScore)

  return (
    <Panel className="h-full">
      <PanelHeader title="My home" action={<Link to={`/household/${hh.id}`} className="gp-btn gp-btn-sm gp-btn-ghost">Open <ArrowRight size={14} aria-hidden="true" /></Link>} />
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-3">
        <span className="text-md text-ink font-semibold">{hh.name}</span>
        <span className="gp-caption">{hh.id} · {hh.type} · {hh.city} · {hh.tariff} tariff</span>
      </div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Stat label="Used today" value={`${used.toFixed(0)} kWh`} unit={<span className={delta > 5 ? 'text-warn' : delta < -5 ? 'text-good' : ''}>{Math.abs(delta).toFixed(0)}% {delta >= 0 ? 'above' : 'below'} usual so far</span>} tone={delta > 5 ? 'warn' : 'cyan'} live />
        <Stat label="Bill this month" value={rupees(billSoFar(i, T, scenarios))} unit={`so far · ${rupees(billProjected(i, T, scenarios))} projected`} tone="teal" live />
        <Stat label="Efficiency rank" value={`#${rank} of ${HH.length}`} unit={`score ${hh.effScore} · ${eff.label.toLowerCase()}`} tone={eff.tone} icon={Trophy} />
        <Stat label="This week" value={`${change >= 0 ? '+' : ''}${change.toFixed(1)}%`} unit={`${Math.abs(weekly[i].kwhSaved).toFixed(0)} kWh ${weekly[i].kwhSaved >= 0 ? 'saved' : 'more'} vs last week`} tone={change <= 0 ? 'good' : 'warn'} icon={change <= 0 ? TrendingDown : TrendingUp} />
      </div>
      <TargetSummary idx={i} T={T} scenarios={scenarios} />
      <div className="mt-4">
        <div className="flex justify-between gap-3 gp-caption mb-1"><span>Today (solid) vs your usual day (dashed) · amber = 17–22 h peak</span><span>{formatHourLabel(hour)}</span></div>
        <DayCurve today={todayHourly} usual={usual} nowHour={hour + frac} label={`Today's hourly use against the usual day; ${used.toFixed(0)} kWh so far`} />
        <div className="flex justify-between gp-caption mt-1"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div>
      </div>
      <div className="mt-4">
        <h3 className="text-sm font-semibold text-ink mb-2 flex items-center gap-2"><Lightbulb size={14} aria-hidden="true" className="text-teal" />Recommended for {hh.id}</h3>
        <ul className="grid gap-2">
          {recs.map((r) => (
            <li key={r.id}>
              <Link to={`/household/${hh.id}?tab=${r.tab}`} className="flex items-center gap-3 gp-panel p-3 hover:border-line-strong">
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-ink">{r.title}</div>
                  <div className="gp-caption">{r.detail}</div>
                </div>
                <span className="gp-num text-good text-sm whitespace-nowrap">−{rupees(r.saving)}/mo</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  )
})

function FleetNow({ T, isLive, scenarios }) {
  const { width } = useViewport()
  const readings = useGridStore((s) => s.liveReadings)
  const alerts = useGridStore((s) => s.alerts)
  const openHousehold = useGridStore((s) => s.openHousehold)
  const stress = stressAt(T, scenarios)
  const band = stressBand(stress)
  const open = alerts.filter(isOpen)
  const meters = HH.map((h, i) => {
    const latest = readings[i + 1]?.at(-1)
    return { id: h.id, name: h.name, tone: typeTone(h.type), kw: isLive && latest ? latest.kw : rateAt(i, T, scenarios), flagged: isLive && latest?.flagged }
  })
  return (
    <Panel className="h-full flex flex-col">
      <PanelHeader title="The fleet now" action={<Link to="/grid/city" className="gp-btn gp-btn-sm gp-btn-ghost">3D city <ArrowRight size={14} aria-hidden="true" /></Link>} />
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Consumed today" value={`${consumedToday(null, T, scenarios).toFixed(0)} kWh`} unit={`of ~${dailyKwh(null).toFixed(0)} on a typical day`} live={isLive} />
        <Stat label="Grid stress" value={`${Math.round(Math.min(stress, 100))}%`} unit={`${band.label} · ${band.advice.toLowerCase()}`} tone={band.tone} live={isLive} icon={Gauge} />
        <Stat label="Fleet draw" value={`${drawAt(null, T, scenarios).toFixed(0)} kW`} unit="15 meters, this instant" live={isLive} icon={Zap} />
        <Stat label="Open alerts" value={open.length} unit={`${open.filter((a) => a.severity === 'critical').length} critical`} tone={open.some((a) => a.severity === 'critical') ? 'critical' : open.length ? 'warn' : 'good'} icon={Siren} />
      </div>
      <div className="mt-4 flex-1 flex flex-col justify-end min-h-[160px]">
        <div className="flex-1 min-h-[140px] flex"><Skyline meters={meters} height="100%" interactive={width >= 720} onSelect={(m) => openHousehold(m.id)} /></div>
        <div className="flex flex-wrap gap-3 mt-2 gp-caption">
          {[['Residential', 'cyan'], ['Commercial', 'teal'], ['Industrial', 'warn']].map(([t, tone]) => (
            <span key={t} className={cx('inline-flex items-center gap-1.5', `tone-${tone}`)}><span aria-hidden="true" className="w-2.5 h-2.5 rounded-sm bg-tone-soft border border-tone" />{t}</span>
          ))}
          <span className="ml-auto">Bar height = draw{width >= 720 ? ' · select a bar to open that meter' : ''}</span>
        </div>
      </div>
    </Panel>
  )
}

const ModelReadouts = memo(function ModelReadouts({ i, T, scenarios }) {
  const { day, hour } = splitT(T)
  const alerts = useGridStore((s) => s.alerts)
  const f = forecastToday(T, scenarios)
  const next = (hour + 1) % 24
  const nextVal = f.upcoming[next] ?? f.dayAhead[next]
  const peak = peakForecast(T, scenarios)
  const toPeak = peak.peakHour - hour
  const mine = clusterOf(i, day)
  const cl = clustering(day)
  const stream = streamDetectorScores()
  const billS = billEstimatorScores(day)
  const anomalies = alerts.filter((a) => isOpen(a) && a.type !== 'GRID').length
  const cards = [
    { key: 'forecast', icon: LineChart, label: 'Forecast', value: `${nextVal.toFixed(0)} kWh`, unit: `fleet at ${formatHourLabel(next)} · backtest MAPE ${f.mape.toFixed(1)}%`, tone: 'cyan', to: '/insights/analytics' },
    { key: 'anomaly', icon: Siren, label: 'Anomalies', value: anomalies, unit: `open flags · detector F1 ${stream.f1.toFixed(2)}`, tone: anomalies ? 'critical' : 'good', to: '/grid/stress?alerts=open' },
    { key: 'cluster', icon: Users, label: 'Your cluster', value: mine.name, unit: `k-means k=5 · silhouette ${cl.silhouette.toFixed(2)}`, tone: 'violet', to: '/insights/analytics#clusters', small: true },
    { key: 'peak', icon: Zap, label: 'Peak', value: formatHourLabel(peak.peakHour), unit: toPeak > 0 ? `fleet peak in ${toPeak} h · ${peak.peakKwh.toFixed(0)} kWh` : toPeak === 0 ? 'fleet is at its peak hour now' : `today’s peak has passed (${peak.peakKwh.toFixed(0)} kWh)`, tone: 'cyan', to: '/grid/stress' },
    { key: 'bill', icon: IndianRupee, label: 'Bill estimate', value: rupees(billProjected(i, T, scenarios)), unit: `${HH[i].id} this month · weekly MAE ₹${Math.round(billS.maeRupees)}`, tone: 'cyan', to: `/household/${HH[i].id}?tab=bill` },
  ]
  return (
    <section aria-labelledby="models-h" className="mt-4">
      <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
        <h2 id="models-h" className="gp-h2 gp-section-title">Five AI models, running now</h2>
        <Badge tone="teal">Computed in your browser</Badge>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        {cards.map((c) => (
          <Link key={c.key} to={c.to} className="gp-card-btn last:col-span-2 xl:last:col-span-1" aria-label={`${c.label}: ${c.value}, ${c.unit}`}>
            <Stat label={c.label} value={<span className={c.small ? 'text-base' : undefined}>{c.value}</span>} unit={c.unit} tone={c.tone} icon={c.icon} />
          </Link>
        ))}
      </div>
    </section>
  )
})

export default function PageHome() {
  const { T, isLive, label } = useViewTime()
  const scenarios = useScenarios()
  const i = useMyIndex()
  const greeting = (() => { const h = splitT(T).hour; return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening' })()
  return (
    <div>
      <PageHeader title="Home" description={`${greeting}. Your household and the grid ${isLive ? 'right now' : `at ${label}`}. All data is simulated on this device.`} />
      <TourCard />
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7"><MyHome i={i} T={minuteT(T)} scenarios={scenarios} /></div>
        <div className="lg:col-span-5"><FleetNow T={T} isLive={isLive} scenarios={scenarios} /></div>
      </div>
      <ModelReadouts i={i} T={minuteT(T)} scenarios={scenarios} />
    </div>
  )
}
