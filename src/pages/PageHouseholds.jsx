/**
 * Households — one filterable list of every meter with two views (sortable table, or
 * efficiency gauges) and multi-select to compare up to three load curves.
 */
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Line } from 'react-chartjs-2'
import { Table2, Gauge, X, Sun, House, Download } from 'lucide-react'
import { useGridStore } from '../store'
import { useViewport } from '../hooks/useViewport'
import { useViewTime, useScenarios } from '../sim/useSim'
import { HOUSEHOLDS as HH } from '../data/households'
import { dailyKwh, bill, consumedToday, typicalProfile } from '../sim/selectors'
import { efficiencyBand, typeTone } from '../sim/status'
import { weeklyStats } from '../sim/community'
import { clustering } from '../ai/models'
import { splitT } from '../sim/clock'
import { toCsv, downloadBlob } from '../utils/csv'
import { chartOptions, HOUR_LABELS, SERIES } from '../charts/theme'
import { PageHeader, Panel, PanelHeader, ChipGroup, Button, Badge, DataTable, EmptyState, Stat, toast, cx } from '../components/ui'
import { num, signedPct } from '../utils/format'

const MAX_COMPARE = 3
const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`
const BANDS = [{ value: 'all', label: 'All scores' }, { value: 'good', label: 'Efficient ≥71', tone: 'good' }, { value: 'fair', label: 'Fair 40–70', tone: 'warn' }, { value: 'poor', label: 'Poor <40', tone: 'critical' }]

function GaugeCard({ row, selected, onToggle, onOpen }) {
  const band = efficiencyBand(row.effScore)
  const r = 34
  const c = 2 * Math.PI * r
  return (
    <Panel tone={selected ? 'cyan' : undefined} className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={cx('gp-num text-tone text-sm', `tone-${typeTone(row.type)}`)}>{row.id}</div>
          <div className="text-sm text-ink truncate">{row.name}</div>
          <div className="gp-caption">{row.type} · {row.city}</div>
        </div>
        <svg viewBox="0 0 80 80" width="72" height="72" role="img" aria-label={`Efficiency ${row.effScore} of 100, ${band.label}`} className={`tone-${band.tone} flex-shrink-0`}>
          <circle cx="40" cy="40" r={r} fill="none" strokeWidth="7" className="stroke-ink/10" />
          <circle cx="40" cy="40" r={r} fill="none" strokeWidth="7" stroke="rgb(var(--c))" strokeDasharray={`${(row.effScore / 100) * c} ${c}`} strokeLinecap="round" transform="rotate(-90 40 40)" />
          <text x="40" y="45" textAnchor="middle" className="fill-ink gp-num" style={{ fontSize: 18 }}>{row.effScore}</text>
        </svg>
      </div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div><div className="gp-label">kWh/day</div><div className="gp-num text-ink">{num(row.daily)}</div></div>
        <div><div className="gp-label">Week</div><div className={cx('gp-num text-tone', row.change <= 0 ? 'tone-good' : 'tone-warn')}>{signedPct(row.change)}</div></div>
      </div>
      <div className="flex gap-2 mt-auto">
        <Button size="sm" variant={selected ? 'primary' : 'ghost'} aria-pressed={selected} onClick={onToggle}>{selected ? 'Comparing' : 'Compare'}</Button>
        <Button size="sm" variant="ghost" icon={House} onClick={onOpen}>Open</Button>
      </div>
    </Panel>
  )
}

export default function PageHouseholds() {
  const { T, isLive } = useViewTime()
  const { width } = useViewport()
  const scenarios = useScenarios()
  const filters = useGridStore((s) => s.filters)
  const setFilter = useGridStore((s) => s.setFilter)
  const resetFilters = useGridStore((s) => s.resetFilters)
  const openHousehold = useGridStore((s) => s.openHousehold)
  const myHousehold = useGridStore((s) => s.myHousehold)
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'gauges' ? 'gauges' : 'table'
  const setView = (v) => setParams((p) => { const n = new URLSearchParams(p); if (v === 'table') n.delete('view'); else n.set('view', v); return n }, { replace: true })
  const [band, setBand] = useState('all')
  const [compare, setCompare] = useState([])
  const { day } = splitT(T)
  const weekly = useMemo(() => weeklyStats(T, scenarios), [Math.floor(T), scenarios]) // eslint-disable-line react-hooks/exhaustive-deps
  const cl = clustering(day)

  const rows = HH.map((hh, i) => ({
    ...hh,
    idx: i,
    daily: dailyKwh(i),
    today: consumedToday(i, T, scenarios),
    bill: bill(i),
    change: weekly[i].change,
    cluster: cl.names[cl.labels[i]],
    band: efficiencyBand(hh.effScore).key,
  })).filter((r) => (filters.zone === 'all' || r.zone === filters.zone) && (filters.type === 'all' || r.type === filters.type) && (band === 'all' || r.band === band))

  function toggle(id) {
    if (compare.includes(id)) { setCompare(compare.filter((x) => x !== id)); return }
    const next = [...compare, id].slice(-MAX_COMPARE)
    setCompare(next)
    const text = compare.length >= MAX_COMPARE ? `${id} replaced ${compare[0]}; ${MAX_COMPARE} can be compared at once` : `Comparing ${next.join(', ')}`
    toast.info(text, { action: { label: 'Show', onClick: () => document.getElementById('compare')?.scrollIntoView({ block: 'start' }) } })
  }
  const avg = rows.length ? rows.reduce((s, r) => s + r.daily, 0) / rows.length : 0
  const top = rows.reduce((b, r) => (!b || r.effScore > b.effScore ? r : b), null)
  const biggest = rows.reduce((b, r) => (!b || r.daily > b.daily ? r : b), null)

  function exportCsv() {
    const header = ['Meter', 'Name', 'Type', 'Zone', 'City', 'Tariff', 'Solar', 'Typical kWh/day', 'Typical bill/month (INR)', 'Efficiency score', 'Week change %', 'Cluster']
    const lines = rows.map((r) => [r.id, r.name, r.type, r.zone, r.city, r.tariff, r.solar ? 'yes' : 'no', Number(r.daily.toFixed(1)), r.bill, r.effScore, Number((r.change * 100).toFixed(1)), r.cluster])
    downloadBlob(toCsv(header, lines), 'text/csv', `GridPulse_Households_simulated_${new Date().toISOString().slice(0, 10)}.csv`)
    toast.success(`Exported ${rows.length} household${rows.length === 1 ? '' : 's'}`)
  }

  return (
    <div>
      <PageHeader title="Households" description={`Every meter in one list. Select up to ${MAX_COMPARE} to compare their typical day. Figures match each household’s own page.`}
        actions={<><Button variant="ghost" icon={Download} disabled={!rows.length} onClick={exportCsv}>Export CSV</Button><div role="group" aria-label="View" className="flex gap-2">
          <Button variant={view === 'table' ? 'primary' : 'ghost'} icon={Table2} aria-pressed={view === 'table'} onClick={() => setView('table')}>Table</Button>
          <Button variant={view === 'gauges' ? 'primary' : 'ghost'} icon={Gauge} aria-pressed={view === 'gauges'} onClick={() => setView('gauges')}>Gauges</Button>
        </div></>} />
      <div className="flex flex-wrap gap-3 mb-4">
        <ChipGroup label="Zone" value={filters.zone} onChange={(v) => setFilter('zone', v)} options={['all', 'North', 'South', 'East', 'West'].map((z) => ({ value: z, label: z === 'all' ? 'All zones' : z }))} />
        <ChipGroup label="Type" value={filters.type} onChange={(v) => setFilter('type', v)} options={['all', 'Residential', 'Commercial', 'Industrial'].map((t) => ({ value: t, label: t === 'all' ? 'All types' : t, tone: t === 'all' ? 'cyan' : typeTone(t) }))} />
        <ChipGroup label="Efficiency band" value={band} onChange={setBand} options={BANDS} />
      </div>

      {rows.length === 0 ? (
        <Panel><EmptyState title="No households match" message="Try a different zone, type or efficiency band." action={<Button onClick={() => { resetFilters(); setBand('all') }}>Clear filters</Button>} /></Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <Stat label="Households" value={`${rows.length} of ${HH.length}`} unit={`${rows.filter((r) => r.solar).length} with rooftop solar`} />
            <Stat label="Average use" value={`${num(avg)} kWh`} unit="per day, typical" />
            <Stat label="Biggest consumer" value={biggest.id} unit={`${biggest.name} · ${num(biggest.daily)} kWh/day`} />
            <Stat label="Most efficient" value={top.id} unit={`${top.name} · score ${top.effScore}`} tone="good" />
          </div>

          {compare.length > 0 && (
            <Panel id="compare" className="mb-4">
              <PanelHeader title="Compare typical days" action={<Button size="sm" variant="ghost" icon={X} onClick={() => setCompare([])}>Clear</Button>} />
              <div className="gp-chart" style={{ height: 220 }}>
                <Line
                  data={{ labels: HOUR_LABELS, datasets: compare.map((id, k) => { const i = HH.findIndex((h) => h.id === id); return { label: `${id} ${HH[i].name}`, data: typicalProfile(i), borderColor: SERIES[k], borderWidth: 2, pointRadius: 0, tension: 0.35 } }) }}
                  options={chartOptions({ legend: true, y: { title: 'kWh per hour' }, plugins: { band: { from: 17, to: 21 } } })}
                  role="img" aria-label={`Typical daily load curves for ${compare.join(', ')}`}
                />
              </div>
              <div className="grid sm:grid-cols-3 gap-3 mt-3">
                {compare.map((id, k) => {
                  const i = HH.findIndex((h) => h.id === id)
                  return (
                    <div key={id} className="pl-3 border-l-2" style={{ borderColor: SERIES[k] }}>
                      <div className="gp-num text-sm text-ink">{id} · {HH[i].name}</div>
                      <div className="gp-caption">{num(dailyKwh(i))} kWh/day · {rupees(bill(i))}/mo · score {HH[i].effScore}</div>
                    </div>
                  )
                })}
              </div>
            </Panel>
          )}

          {view === 'table' ? (
            <Panel>
              <DataTable
                caption="Households — select rows to compare"
                rows={rows}
                rowKey="id"
                initialSort={{ key: 'daily', dir: -1 }}
                onRowClick={(r) => openHousehold(r.id)}
                rowLabel={(r) => `Open ${r.id} ${r.name}`}
                columns={[
                  { key: 'select', label: 'Compare', sortable: false, cardFooter: true, render: (r) => (
                    <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation">
                      <label className="flex items-center gap-3 min-h-[var(--gp-control-h)] cursor-pointer text-sm text-muted">
                        <input type="checkbox" checked={compare.includes(r.id)} onChange={() => toggle(r.id)} aria-label={`Compare ${r.id} ${r.name}`} className="w-5 h-5 accent-cyan cursor-pointer" />
                        {width < 720 && 'Compare'}
                      </label>
                    </span>
                  ) },
                  { key: 'id', label: 'Household', primary: true, render: (r) => (
                    <span className="flex items-center gap-2 min-w-0">
                      <span className={cx('gp-num text-tone', `tone-${typeTone(r.type)}`)}>{r.id}</span>
                      <span className="text-ink truncate">{r.name}</span>
                      {r.id === myHousehold && <Badge tone="cyan">Me</Badge>}
                      {r.solar && <Sun size={14} aria-label="Rooftop solar" className="text-good flex-shrink-0" />}
                    </span>
                  ) },
                  { key: 'type', label: 'Type' },
                  { key: 'city', label: 'City' },
                  { key: 'daily', label: 'kWh/day', align: 'right', render: (r) => <span className="gp-num">{num(r.daily)}</span> },
                  { key: 'today', label: isLive ? 'Today' : 'By then', align: 'right', render: (r) => <span className="gp-num text-muted">{num(r.today)}</span> },
                  { key: 'bill', label: 'Bill / mo', align: 'right', render: (r) => <span className="gp-num text-ink">{rupees(r.bill)}</span> },
                  { key: 'effScore', label: 'Efficiency', align: 'right', render: (r) => <span className={cx('gp-num text-tone', `tone-${efficiencyBand(r.effScore).tone}`)}>{r.effScore}</span> },
                  { key: 'change', label: 'Week', align: 'right', render: (r) => <span className={cx('gp-num text-tone', r.change <= 0 ? 'tone-good' : 'tone-warn')}>{signedPct(r.change)}</span> },
                  { key: 'cluster', label: 'Cluster', render: (r) => <span className="text-sm text-violet">{r.cluster}</span> },
                ]}
              />
            </Panel>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-3">
              {[...rows].sort((a, b) => b.effScore - a.effScore).map((r) => (
                <GaugeCard key={r.id} row={r} selected={compare.includes(r.id)} onToggle={() => toggle(r.id)} onOpen={() => openHousehold(r.id)} />
              ))}
            </div>
          )}
          <p className="gp-caption mt-3">Efficiency bands: <span className="text-good">≥71 efficient</span> · <span className="text-warn">40–70 fair</span> · <span className="text-critical">&lt;40 poor</span>. Week = kWh in the last 7 days against the 7 before.</p>
        </>
      )}
    </div>
  )
}
