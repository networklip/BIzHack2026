/**
 * Map — the fleet's seven Indian cities. Markers are sized by live draw and coloured by how
 * that draw compares with the city's usual for the hour (or red when a meter there is
 * flagged). Picking a city lists its meters and filters the City view to them.
 */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, MapPin } from 'lucide-react'
import { useGridStore } from '../store'
import { useViewTime, useScenarios } from '../sim/useSim'
import { HOUSEHOLDS as HH } from '../data/households'
import { INDIA_OUTLINE, FLEET_CITIES, CORRIDORS, project, MAP_SIZE } from '../data/india'
import { rateAt } from '../sim/fleet'
import { consumedToday, bill } from '../sim/selectors'
import { householdExpected } from '../ai/models'
import { splitT } from '../sim/clock'
import { isOpen } from '../store/alertSlice'
import { typeTone } from '../sim/status'
import { PageHeader, Panel, PanelHeader, Button, Badge, DataTable, Stat, cx } from '../components/ui'

const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`
// Labels that would collide with a neighbour go on the left.
const LEFT_LABEL = new Set(['Mumbai', 'Bangalore'])
const outline = `M${INDIA_OUTLINE.map(project).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}Z`

function statusFor(ratio, flagged) {
  if (flagged) return { tone: 'critical', label: 'Anomaly' }
  if (ratio >= 1.25) return { tone: 'high', label: 'Well above usual' }
  if (ratio >= 1.08) return { tone: 'warn', label: 'Above usual' }
  return { tone: 'good', label: 'Normal' }
}

export default function PageMap() {
  const { T, isLive, label } = useViewTime()
  const scenarios = useScenarios()
  const readings = useGridStore((s) => s.liveReadings)
  const alerts = useGridStore((s) => s.alerts)
  const setFilter = useGridStore((s) => s.setFilter)
  const navigate = useNavigate()
  const [selected, setSelected] = useState('Delhi')
  const { day, hour } = splitT(T)

  const cities = useMemo(() => Object.entries(FLEET_CITIES).map(([name, latlon]) => {
    const members = HH.map((h, i) => ({ ...h, idx: i })).filter((h) => h.city === name)
    const draw = members.reduce((s, m) => s + (isLive && readings[m.idx + 1]?.length ? readings[m.idx + 1].at(-1).kw : rateAt(m.idx, T, scenarios)), 0)
    const usual = members.reduce((s, m) => s + householdExpected(m.idx, day)[hour], 0)
    const flagged = isLive && members.some((m) => readings[m.idx + 1]?.at(-1)?.flagged)
    const open = alerts.filter((a) => isOpen(a) && members.some((m) => m.id === a.hh)).length
    const [x, y] = project(latlon)
    return { id: name, name, members, draw, usual, ratio: draw / Math.max(usual, 0.01), flagged, open, x, y, today: members.reduce((s, m) => s + consumedToday(m.idx, T, scenarios), 0), bill: members.reduce((s, m) => s + bill(m.idx), 0), status: statusFor(draw / Math.max(usual, 0.01), flagged) }
  }), [T, isLive, readings, scenarios, alerts, day, hour])

  const maxDraw = Math.max(...cities.map((c) => c.draw))
  const sel = cities.find((c) => c.name === selected) || cities[0]
  const openInCity = (name) => { setFilter('city', name); navigate(`/grid/city?city=${encodeURIComponent(name)}`) }

  return (
    <div>
      <PageHeader eyebrow="Grid" title="Map" description={`The fleet’s 15 meters across seven Indian cities, ${isLive ? 'live' : `at ${label}`}. Marker size = draw; colour = draw against the city’s usual for this hour. Outline is illustrative.`} />
      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-4">
        <Panel padded={false} className="overflow-hidden">
          <svg viewBox={`-10 -10 ${MAP_SIZE[0] + 20} ${MAP_SIZE[1] + 20}`} className="w-full h-auto max-h-[620px]" role="group" aria-label={`Map of India with ${cities.length} fleet cities. ${cities.map((c) => `${c.name}: ${c.draw.toFixed(0)} kW, ${c.status.label}`).join('; ')}`}>
            <defs>
              <radialGradient id="map-glow"><stop offset="0%" stopColor="rgb(var(--c))" stopOpacity="0.55" /><stop offset="100%" stopColor="rgb(var(--c))" stopOpacity="0" /></radialGradient>
            </defs>
            <path d={outline} className="fill-cyan/5 stroke-cyan/40" strokeWidth="1.2" strokeLinejoin="round" />
            {CORRIDORS.map(([a, b]) => {
              const p = cities.find((c) => c.name === a)
              const q = cities.find((c) => c.name === b)
              return <line key={a + b} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className="stroke-teal/30 gp-corridor" strokeWidth="1" strokeDasharray="4 6" />
            })}
            {cities.map((c) => {
              const r = 6 + 14 * Math.sqrt(c.draw / maxDraw)
              const active = c.name === sel.name
              return (
                <g key={c.name} className={cx(`tone-${c.status.tone}`, 'cursor-pointer')} role="button" tabIndex={0} aria-pressed={active} aria-label={`${c.name}: ${c.draw.toFixed(0)} kW, ${c.status.label}. Show its meters`}
                  onClick={() => setSelected(c.name)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(c.name) } }}>
                  <circle cx={c.x} cy={c.y} r={r * 2.2} fill="url(#map-glow)" />
                  <circle cx={c.x} cy={c.y} r={r} fill="rgb(var(--c) / 0.25)" stroke="rgb(var(--c))" strokeWidth={active ? 2.5 : 1.5} />
                  {c.flagged && <circle cx={c.x} cy={c.y} r={r + 6} fill="none" stroke="rgb(var(--c))" strokeWidth="1" className="gp-ping" />}
                  <text x={LEFT_LABEL.has(c.name) ? c.x - r - 6 : c.x + r + 6} textAnchor={LEFT_LABEL.has(c.name) ? 'end' : 'start'} y={c.y + 4} className="fill-ink" style={{ fontSize: 13, fontWeight: active ? 700 : 500 }}>{c.name}</text>
                  <text x={LEFT_LABEL.has(c.name) ? c.x - r - 6 : c.x + r + 6} textAnchor={LEFT_LABEL.has(c.name) ? 'end' : 'start'} y={c.y + 18} className="fill-dim gp-num" style={{ fontSize: 12 }}>{c.draw.toFixed(0)} kW</text>
                </g>
              )
            })}
          </svg>
          <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-3 border-t border-line gp-caption">
            {[['good', 'Normal'], ['warn', 'Above usual'], ['high', 'Well above usual'], ['critical', 'Anomaly']].map(([tone, l]) => (
              <span key={tone} className={cx('inline-flex items-center gap-1.5', `tone-${tone}`)}><span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-tone-soft border border-tone" />{l}</span>
            ))}
          </div>
        </Panel>

        <div className="grid gap-4 content-start">
          <Panel tone={sel.status.tone}>
            <PanelHeader title={sel.name} action={<Badge tone={sel.status.tone} dot live={sel.flagged}>{sel.status.label}</Badge>} />
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Draw" value={`${sel.draw.toFixed(0)} kW`} unit={`usual ${sel.usual.toFixed(0)} kW this hour`} tone={sel.status.tone} live={isLive} />
              <Stat label="Today" value={`${sel.today.toFixed(0)} kWh`} unit={`${sel.members.length} meter${sel.members.length > 1 ? 's' : ''}`} />
            </div>
            <ul className="grid gap-1 mt-3">
              {sel.members.map((m) => (
                <li key={m.id} className="flex items-center gap-2 text-sm">
                  <MapPin size={14} aria-hidden="true" className={cx('text-tone', `tone-${typeTone(m.type)}`)} />
                  <span className="gp-num text-ink">{m.id}</span><span className="text-muted truncate">{m.name}</span>
                </li>
              ))}
            </ul>
            <Button className="mt-3" block icon={Building2} onClick={() => openInCity(sel.name)}>Show {sel.name} in the City view</Button>
          </Panel>
        </div>
      </div>
      <Panel className="mt-4">
        <PanelHeader title="Cities" />
        <DataTable caption="Fleet cities" rows={cities} initialSort={{ key: 'draw', dir: -1 }} selectedKey={sel.name} onRowClick={(c) => setSelected(c.name)} rowLabel={(c) => `Select ${c.name}`}
          columns={[
            { key: 'name', label: 'City', primary: true, render: (c) => <span className="flex items-center gap-2"><span className={cx('gp-dot text-tone', `tone-${c.status.tone}`)} aria-hidden="true" /><span className="text-ink">{c.name}</span></span> },
            { key: 'meters', label: 'Meters', align: 'right', sortValue: (c) => c.members.length, render: (c) => c.members.length },
            { key: 'draw', label: 'Draw', align: 'right', render: (c) => <span className="gp-num">{c.draw.toFixed(0)} kW</span> },
            { key: 'ratio', label: 'vs usual', align: 'right', render: (c) => <span className={cx('gp-num text-tone', `tone-${c.status.tone}`)}>{c.ratio >= 1 ? '+' : ''}{Math.round((c.ratio - 1) * 100)}%</span> },
            { key: 'today', label: 'Today', align: 'right', render: (c) => <span className="gp-num text-muted">{c.today.toFixed(0)} kWh</span> },
            { key: 'bill', label: 'Bills / mo', align: 'right', render: (c) => <span className="gp-num text-teal">{rupees(c.bill)}</span> },
            { key: 'open', label: 'Open alerts', align: 'right', render: (c) => <span className={cx('gp-num text-tone', c.open ? 'tone-critical' : 'tone-good')}>{c.open}</span> },
          ]} />
      </Panel>
    </div>
  )
}
