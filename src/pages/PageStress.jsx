/**
 * Grid stress — feeder gauge, 24 h trend (observed up to now, typical after), the
 * load-shedding planner, scenario triggers, and alert triage. Each alert opens a drawer
 * with the reading that raised it against its expected band, with acknowledge / resolve
 * and undo.
 */
import { memo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Bar } from 'react-chartjs-2'
import { X, Download, CheckCheck, CloudLightning, RotateCcw, House, Check, Eye, Undo2 } from 'lucide-react'
import { useGridStore } from '../store'
import { useViewTime, useScenarios } from '../sim/useSim'
import { HOUSEHOLDS as HH } from '../data/households'
import { FEEDER_CAPACITY_KW, rateAt } from '../sim/fleet'
import { stressAt, typicalStress, energy } from '../sim/selectors'
import { stressBand, typeTone, SEVERITY_TONE } from '../sim/status'
import { SCENARIO_TYPES, activeScenarios } from '../sim/scenarios'
import { splitT, msToT, formatHourLabel, minuteT } from '../sim/clock'
import { alertTime, isOpen } from '../store/alertSlice'
import { chartOptions, HOUR_LABELS, TOKENS, alpha } from '../charts/theme'
import { PageHeader, Panel, PanelHeader, Button, Badge, ChipGroup, Drawer, EmptyState, Switch, toast, cx } from '../components/ui'
import { num } from '../utils/format'
import { StressGauge, Sparkline } from '../components/viz'

const EMPTY = []

function ScenarioPanel() {
  const scenarios = useScenarios()
  const clockMs = useGridStore((s) => s.clockMs)
  const trigger = useGridStore((s) => s.triggerScenario)
  const end = useGridStore((s) => s.endScenario)
  const active = activeScenarios(scenarios, msToT(clockMs))
  return (
    <Panel className="min-w-0">
      <PanelHeader title="Trigger an event" description="Perturb the simulation and watch detection, alerts and this planner respond." />
      <div className="grid sm:grid-cols-2 gap-2">
        {Object.entries(SCENARIO_TYPES).map(([type, s]) => {
          const on = active.find((a) => a.type === type)
          return (
            <div key={type} className={cx('gp-panel p-3 flex flex-col gap-2', on && 'tone-warn border-tone')}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-ink font-semibold">{s.label}</span>
                {on && <Badge tone="warn" dot live>{Math.max(0, Math.ceil((on.endT - msToT(clockMs)) * 60))} min left</Badge>}
              </div>
              <p className="gp-caption flex-1">{s.summary}</p>
              {on
                ? <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => end(on.id)}>End now</Button>
                : <Button size="sm" tone="warn" icon={CloudLightning} onClick={() => { trigger(type); toast.warning(`${s.label} started — alerts should appear within seconds`) }}>Trigger · {s.minutes} min</Button>}
            </div>
          )
        })}
      </div>
    </Panel>
  )
}

function AlertDrawer({ alert, onClose }) {
  const st = useGridStore.getState
  const idx = HH.findIndex((h) => h.id === alert?.hh)
  const readings = useGridStore((s) => (idx >= 0 ? s.liveReadings[idx + 1] : null)) || EMPTY
  if (!alert) return null
  const tone = SEVERITY_TONE[alert.severity] || 'cyan'
  const last = readings.at(-1)
  const band = last ? [last.expected * 0.8, last.expected * 1.2] : null
  function act(kind) {
    const snapshot = { ...alert }
    if (kind === 'ack') st().acknowledgeAlert(alert.id)
    else st().resolveAlert(alert.id)
    toast.info(`${alert.hh} ${kind === 'ack' ? 'acknowledged' : 'resolved'}`, { action: { label: 'Undo', onClick: () => st().restoreAlert(snapshot) } })
    onClose()
  }
  return (
    <Drawer open={Boolean(alert)} onClose={onClose} title={`${alert.type} · ${alert.hh}`} closeIcon={X}
      footer={<>
        {idx >= 0 && <Button variant="ghost" icon={House} onClick={() => { onClose(); st().openHousehold(alert.hh) }}>Open {alert.hh}</Button>}
        {alert.status === 'open' && <Button variant="ghost" icon={Eye} onClick={() => act('ack')}>Acknowledge</Button>}
        {isOpen(alert) ? <Button tone="good" icon={Check} onClick={() => act('resolve')}>Resolve</Button> : <Button variant="ghost" icon={Undo2} onClick={() => { st().reopenAlert(alert.id); onClose() }}>Reopen</Button>}
      </>}>
      <div className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Badge tone={tone} dot>{alert.severity}</Badge>
          <Badge tone={alert.status === 'resolved' ? 'good' : alert.status === 'acknowledged' ? 'cyan' : 'warn'}>{alert.status}</Badge>
          <span className="gp-caption self-center">raised {alertTime(alert)} IST{alert.resolvedAt ? ` · resolved by ${alert.resolvedBy}` : ''}</span>
        </div>
        <p className="text-base text-ink">{alert.message}</p>
        {alert.detail && <p className="gp-caption">{alert.detail}</p>}
        {idx >= 0 && (
          <div>
            <div className="gp-label mb-2">Readings vs expected band (±20%)</div>
            {readings.length > 1 ? (
              <>
                <Sparkline values={readings.map((r) => r.kw)} tone={last?.flagged ? 'critical' : 'cyan'} height={64} label={`Recent readings for ${alert.hh}`} />
                <div className="grid grid-cols-3 gap-2 mt-2 text-center">
                  <div><div className="gp-label">Now</div><div className="gp-num text-ink">{last.kw.toFixed(1)} kW</div></div>
                  <div><div className="gp-label">Expected</div><div className="gp-num text-muted">{last.expected.toFixed(1)} kW</div></div>
                  <div><div className="gp-label">Band</div><div className="gp-num text-muted">{band[0].toFixed(1)}–{band[1].toFixed(1)}</div></div>
                </div>
                <p className="gp-caption mt-2">{last.flagged ? 'Still outside its normal range — the alert stays open until readings return.' : 'Readings are back in band; the detector auto-resolves after three normal readings.'}</p>
              </>
            ) : <p className="gp-caption">No recent readings for this meter.</p>}
          </div>
        )}
      </div>
    </Drawer>
  )
}

function AlertFeed() {
  const alerts = useGridStore((s) => s.alerts)
  const exportData = useGridStore((s) => s.exportData)
  const format = useGridStore((s) => s.settings?.export?.format || 'csv')
  const [params, setParams] = useSearchParams()
  const statusFilter = ['open', 'acknowledged', 'resolved', 'all'].includes(params.get('alerts')) ? params.get('alerts') : 'open'
  const [severity, setSeverity] = useState('all')
  const [openId, setOpenId] = useState(null)
  const counts = alerts.reduce((a, x) => ({ ...a, [x.status]: (a[x.status] || 0) + 1 }), {})
  const visible = alerts.filter((a) => (statusFilter === 'all' || a.status === statusFilter) && (severity === 'all' || a.severity === severity))
  const setStatus = (v) => setParams((p) => { const n = new URLSearchParams(p); n.set('alerts', v); return n }, { replace: true })
  return (
    <Panel id="alerts" padded={false} className="flex flex-col min-w-0 max-h-[620px] xl:max-h-[min(720px,calc(100vh-88px))] xl:sticky xl:top-16 xl:self-start xl:row-span-2">
      <div className="p-4 border-b border-line">
        <PanelHeader title="Alert triage" className="mb-2" action={<div className="flex gap-1">
          {(counts.open || 0) > 0 && <Button size="sm" variant="ghost" icon={CheckCheck} onClick={() => { useGridStore.getState().acknowledgeAllOpen(); toast.info('All open alerts acknowledged') }}>Ack all</Button>}
          <Button size="sm" variant="ghost" icon={Download} onClick={() => { const n = exportData(); if (n) toast.success(`Exported ${n} alert${n === 1 ? '' : 's'} as ${format.toUpperCase()}`); else toast.info('No alerts to export yet') }}>{format.toUpperCase()}</Button>
        </div>} />
        <ChipGroup label="Alert status" value={statusFilter} onChange={setStatus} options={[['open', 'Open'], ['acknowledged', 'Acknowledged'], ['resolved', 'Resolved'], ['all', 'All']].map(([v, l]) => ({ value: v, label: `${l} ${v === 'all' ? alerts.length : counts[v] || 0}` }))} />
        <ChipGroup className="mt-2" label="Severity" value={severity} onChange={setSeverity} options={['all', 'critical', 'warning', 'info'].map((s) => ({ value: s, label: s === 'all' ? 'Any severity' : s[0].toUpperCase() + s.slice(1), tone: SEVERITY_TONE[s] || 'cyan' }))} />
      </div>
      <div className="flex-1 overflow-y-auto" aria-live="polite">
        {visible.length === 0 ? (
          <EmptyState tone="good" title={statusFilter === 'open' ? 'No open alerts' : 'Nothing here'} message="The streaming detector raises alerts here and resolves them when readings return to band. Trigger an event to see it work." />
        ) : (
          <ul>
            {visible.map((a) => {
              const tone = SEVERITY_TONE[a.severity] || 'cyan'
              return (
                <li key={a.id} className="border-b border-line">
                  <button type="button" onClick={() => setOpenId(a.id)} className={cx('w-full text-left flex gap-3 p-3 hover:bg-cyan/5 min-h-[56px]', `tone-${tone}`, a.status === 'resolved' && 'opacity-70')}>
                    <span aria-hidden="true" className="gp-dot text-tone mt-1.5" />
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-tone">{a.type} · {a.hh}</span>
                        <span className="gp-caption">{alertTime(a)}</span>
                      </span>
                      <span className="block text-sm text-muted truncate">{a.message}</span>
                      <span className="block gp-caption capitalize">{a.status}{a.resolvedBy === 'auto' ? ' automatically' : ''}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <AlertDrawer alert={alerts.find((a) => a.id === openId)} onClose={() => setOpenId(null)} />
    </Panel>
  )
}

const typical = typicalStress()
const peakHour = typical.indexOf(Math.max(...typical))

const StressTrend = memo(function StressTrend({ T, scenarios, isLive }) {
  const { day, hour } = splitT(T)
  const observed = Array.from({ length: 24 }, (_, h) => (h <= hour ? (energy(null, day * 24 + h, Math.min(day * 24 + h + 1, T), scenarios) / Math.max(1e-3, Math.min(1, T - (day * 24 + h))) / FEEDER_CAPACITY_KW) * 100 : null))
  const top = Math.max(100, Math.ceil(Math.max(...observed, ...typical) / 20) * 20)
  return (
    <Panel>
      <PanelHeader title="24-hour stress" description="Bars = observed today up to now · line = typical day · shaded = 17–22 h ToD peak." />
      <div className="gp-chart" style={{ height: 300 }}>
        <Bar
          data={{ labels: HOUR_LABELS, datasets: [
            { type: 'bar', label: 'Observed', data: observed, backgroundColor: observed.map((v) => (v == null ? 'transparent' : alpha(stressBand(v).color, 0.45))), borderColor: observed.map((v) => (v == null ? 'transparent' : stressBand(v).color)), borderWidth: 1, borderRadius: 3 },
            { type: 'line', label: 'Typical', data: typical, borderColor: TOKENS.textDim, borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, tension: 0.3 },
          ] }}
          options={chartOptions({ legend: true, y: { max: top, format: (v) => `${v}%` }, plugins: { band: { from: 17, to: 21 }, nowLine: { index: hour, label: isLive ? 'Now' : formatHourLabel(hour) } } })}
          role="img" aria-label="Observed grid stress per hour today against the typical day"
        />
      </div>
    </Panel>
  )
})

export default function PageStress() {
  const { T, isLive, label } = useViewTime()
  const scenarios = useScenarios()
  const [shed, setShed] = useState([])
  const base = stressAt(T, scenarios)
  const candidates = HH.map((hh, idx) => ({ hh, idx, kw: rateAt(idx, T, scenarios) })).filter((c) => c.hh.type !== 'Residential').sort((a, b) => b.kw - a.kw).slice(0, 6)
  const shedKw = shed.reduce((s, idx) => s + rateAt(idx, T, scenarios) * 0.6, 0)
  const after = Math.max(0, base - (shedKw / FEEDER_CAPACITY_KW) * 100)
  const afterKw = (after / 100) * FEEDER_CAPACITY_KW
  const band = stressBand(after)

  return (
    <div>
      <PageHeader title="Grid stress" description={`Fleet draw as a share of feeder capacity (${FEEDER_CAPACITY_KW.toFixed(0)} kW) ${isLive ? 'right now' : `at ${label}`}, the load-shedding planner and alert triage.`} />
      <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-4">
        <div className="grid gap-4 min-w-0 content-start">
          <div className="grid lg:grid-cols-2 gap-4">
            <Panel className={cx('text-center', `tone-${band.tone}`)}>
              <PanelHeader title="Feeder load" action={<Badge tone={isLive ? 'good' : 'cyan'} dot live={isLive}>{isLive ? 'Live' : 'Replay'}</Badge>} />
              <div className="flex justify-center"><StressGauge value={after} /></div>
              <div className="gp-num text-xl text-tone -mt-6">{Math.round(Math.min(after, 100))}%</div>
              <div className="text-sm text-tone mt-1" aria-live="polite">{band.label} — {band.advice}</div>
              {shed.length > 0 && <p className="text-sm text-good mt-2">−{(base - after).toFixed(1)} pts after curtailing {shed.length} meter{shed.length > 1 ? 's' : ''} ({shedKw.toFixed(0)} kW)</p>}
              {base > 100 && <p className="gp-caption mt-1">Raw load {Math.round(base)}% — above capacity.</p>}
              <dl className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-line">
                {[['Fleet draw', `${num(afterKw)} kW`], [afterKw > FEEDER_CAPACITY_KW ? 'Over capacity' : 'Headroom', `${num(Math.abs(FEEDER_CAPACITY_KW - afterKw))} kW`], ['Usual peak', `${Math.round(typical[peakHour])}% at ${formatHourLabel(peakHour)}`]].map(([l, v]) => (
                  <div key={l}><dt className="gp-label">{l}</dt><dd className="gp-num text-sm text-ink mt-1">{v}</dd></div>
                ))}
              </dl>
            </Panel>
            <Panel id="planner">
              <PanelHeader title="Load-shedding planner" description={`Largest non-residential loads ${isLive ? 'now' : `at ${label}`}. Curtail a meter by 60% and see the projected stress.`} action={shed.length > 0 && <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => setShed([])}>Reset</Button>} />
              {base >= 75 && shed.length === 0 && <p className="text-sm text-warn mb-2">Suggested first: {candidates[0]?.hh.id} ({candidates[0]?.kw.toFixed(0)} kW).</p>}
              <ul className="grid gap-2">
                {candidates.map(({ hh, idx, kw }) => {
                  const on = shed.includes(idx)
                  return (
                    <li key={hh.id} className={cx('flex items-center gap-3 gp-panel px-3 py-2', on && 'tone-good border-tone')}>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm text-ink truncate">{hh.id} · {hh.name}</span>
                        <span className={cx('block text-xs text-tone', `tone-${typeTone(hh.type)}`)}>{hh.type} · {hh.zone}</span>
                      </span>
                      <span className="gp-num text-ink text-sm">{kw.toFixed(0)} kW</span>
                      <Switch checked={on} onChange={() => setShed((s) => (on ? s.filter((x) => x !== idx) : [...s, idx]))} label={`Curtail ${hh.id}`} />
                    </li>
                  )
                })}
              </ul>
            </Panel>
          </div>
          <StressTrend T={minuteT(T)} scenarios={scenarios} isLive={isLive} />
        </div>
        <AlertFeed />
        <ScenarioPanel />
      </div>
    </div>
  )
}
