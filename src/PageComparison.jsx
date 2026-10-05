/**
 * GridPulse — Page 5: Household Comparison
 * Fleet bar chart (click to drill in), sortable/filterable table, and side-by-side 24h load curves.
 */
import { useMemo, useState } from 'react'
import { Bar, Line } from 'react-chartjs-2'
import { useGridStore } from './store'
import { useViewport } from './hooks/useViewport'
import { HOUSEHOLDS as HH } from './data/households'
import { TARIFF_RATES } from './constants'
import { CHART_DEFAULTS } from './utils/chartConfig'
import { getHourly, effColor, typeColor, monthlyBill } from './utils/gridMath'
import { Panel } from './components/ui/Panel'
import { Stat } from './components/ui/Stat'
import { SectionTitle } from './components/ui/SectionTitle'
import { Chip, ghostButtonStyle } from './components/ui/Chip'
import { EmptyState } from './components/ErrorBoundary'

const COMPARE_COLORS = ['#00d4ff', '#ffaa00', '#ff55aa']
const MAX_COMPARE = 3
const COLUMNS = [
  ['id', 'ID'], ['name', 'Name'], ['type', 'Type'], ['zone', 'Zone'], ['avgKwh', 'Avg kWh/h'],
  ['effScore', 'Eff Score'], ['bill', 'Bill / mo'], ['tariff', 'Tariff'], ['solar', 'Solar'], ['segment', 'Segment'],
]
const TD = { padding: '9px 10px', borderBottom: '1px solid rgba(0,212,255,0.05)' }

export default function PageComparison() {
  const { isMobile, isTablet } = useViewport()
  const filters = useGridStore(s => s.filters)
  const setFilter = useGridStore(s => s.setFilter)
  const openHousehold = useGridStore(s => s.openHousehold)
  const [sort, setSort] = useState({ key: 'avgKwh', dir: -1 })
  const [compare, setCompare] = useState([])
  const typeFilter = String(filters.type).toLowerCase()

  const rows = useMemo(() => HH.map((hh, idx) => ({ ...hh, idx, bill: monthlyBill(idx) }))
    .filter(hh => (filters.zone === 'all' || hh.zone === filters.zone) && (typeFilter === 'all' || hh.type.toLowerCase() === typeFilter)),
  [filters.zone, typeFilter])

  const sorted = useMemo(() => [...rows].sort((a, b) => {
    const av = a[sort.key]
    const bv = b[sort.key]
    if (typeof av === 'string') return av.localeCompare(bv) * sort.dir
    return ((av === bv ? 0 : av > bv ? 1 : -1)) * sort.dir
  }), [rows, sort])

  const avg = rows.length ? rows.reduce((a, h) => a + h.avgKwh, 0) / rows.length : 0
  const highestConsumer = rows.reduce((best, hh) => (!best || hh.avgKwh > best.avgKwh ? hh : best), null)
  const mostEfficient = rows.reduce((best, hh) => (!best || hh.effScore > best.effScore ? hh : best), null)
  const solarRows = rows.filter(hh => hh.solar)

  function toggleCompare(idx) {
    setCompare(c => (c.includes(idx) ? c.filter(i => i !== idx) : c.length >= MAX_COMPARE ? [...c.slice(1), idx] : [...c, idx]))
  }

  function sortBy(key) {
    setSort(s => (s.key === key ? { key, dir: -s.dir } : { key, dir: typeof rows[0]?.[key] === 'string' ? 1 : -1 }))
  }

  const barOptions = {
    ...CHART_DEFAULTS,
    onClick: (_e, elements) => { const el = elements[0]; if (el && rows[el.index]) openHousehold(rows[el.index].idx) },
    onHover: (evt, elements) => { if (evt.native?.target) evt.native.target.style.cursor = elements.length ? 'pointer' : 'default' },
    scales: { x: { ...CHART_DEFAULTS.scales.x, ticks: { ...CHART_DEFAULTS.scales.x.ticks, autoSkip: false, maxRotation: 45 } }, y: CHART_DEFAULTS.scales.y },
    plugins: { legend: { labels: { color: '#8899aa', font: { size: 10 }, boxWidth: 8, padding: 8 } } },
  }

  return (
    <div style={{ padding: 16 }}>
      <SectionTitle>Household Comparison</SectionTitle>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
        {['all', 'North', 'South', 'East', 'West'].map(z => <Chip key={z} active={filters.zone === z} onClick={() => setFilter('zone', z)}>{z === 'all' ? 'ALL ZONES' : z}</Chip>)}
        <span aria-hidden="true" style={{ width: 1, background: 'rgba(0,212,255,0.2)', margin: '0 4px' }} />
        {['all', 'Residential', 'Commercial', 'Industrial'].map(t => <Chip key={t} active={typeFilter === t.toLowerCase()} color={t === 'all' ? '#00d4ff' : typeColor(t)} onClick={() => setFilter('type', t)}>{t === 'all' ? 'ALL TYPES' : t}</Chip>)}
      </div>

      {rows.length === 0 ? (
        <Panel><EmptyState title="No households match" message="This zone + type combination has no meters." onClear={() => { setFilter('zone', 'all'); setFilter('type', 'all') }} /></Panel>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : isTablet ? 'repeat(2,1fr)' : 'repeat(4,1fr)', gap: 8, marginBottom: 12 }}>
            <Stat label="Highest Consumer" value={highestConsumer.id} unit={`${highestConsumer.name} · ${highestConsumer.avgKwh.toFixed(1)} kWh/h`} color="#ff4444" />
            <Stat label="Most Efficient" value={mostEfficient.id} unit={`${mostEfficient.name} · score ${mostEfficient.effScore}`} color="#00ff88" />
            <Stat label="Solar Households" value={`${solarRows.length}/${rows.length}`} unit={solarRows.length ? `Avg score ${(solarRows.reduce((a, h) => a + h.effScore, 0) / solarRows.length).toFixed(0)}` : 'None in selection'} color="#00ffcc" />
            <Stat label="Selection Avg" value={`${avg.toFixed(1)} kWh`} unit="Per hour, per meter" />
          </div>

          <Panel style={{ padding: 14, marginBottom: 12 }}>
            <p style={{ fontSize: 11, color: 'rgba(224,244,255,0.5)', margin: '0 0 8px' }}>Average hourly draw per meter — click a bar to open that household.</p>
            <div style={{ height: 220 }}>
              <Bar data={{
                labels: rows.map(h => h.id),
                datasets: [
                  { label: 'Avg kWh', data: rows.map(h => h.avgKwh), backgroundColor: rows.map(h => typeColor(h.type) + '80'), borderColor: rows.map(h => typeColor(h.type)), borderWidth: 1.5 },
                  { label: 'Selection avg', data: Array(rows.length).fill(avg), type: 'line', borderColor: '#ff444499', borderWidth: 1, borderDash: [4, 3], pointRadius: 0, fill: false },
                ],
              }} options={barOptions} />
            </div>
          </Panel>

          <Panel style={{ padding: 14, marginBottom: 12 }}>
            <SectionTitle as="h3" action={compare.length > 0 && <button onClick={() => setCompare([])} style={ghostButtonStyle('#ff4444')}>Clear</button>}>
              Load Curve Comparison
            </SectionTitle>
            {compare.length === 0 ? (
              <p style={{ fontSize: 11, color: 'rgba(224,244,255,0.55)', margin: 0 }}>Tick up to {MAX_COMPARE} households in the table below to overlay their 24-hour load curves.</p>
            ) : (
              <>
                <div style={{ height: 200 }}>
                  <Line data={{
                    labels: Array.from({ length: 24 }, (_, i) => `${i}h`),
                    datasets: compare.map((idx, ci) => ({
                      label: `${HH[idx].id} ${HH[idx].name}`,
                      data: Array.from({ length: 24 }, (_, h) => getHourly(idx, h)),
                      borderColor: COMPARE_COLORS[ci], backgroundColor: COMPARE_COLORS[ci] + '22', borderWidth: 2, pointRadius: 0, tension: 0.35, fill: false,
                    })),
                  }} options={{ ...CHART_DEFAULTS, plugins: { legend: { labels: { color: '#aabbcc', font: { size: 10 }, boxWidth: 10, padding: 8 } } } }} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${compare.length}, minmax(0,1fr))`, gap: 8, marginTop: 10 }}>
                  {compare.map((idx, ci) => {
                    const hh = HH[idx]
                    const daily = Array.from({ length: 24 }, (_, h) => getHourly(idx, h)).reduce((a, b) => a + b, 0)
                    return (
                      <div key={idx} style={{ borderLeft: `3px solid ${COMPARE_COLORS[ci]}`, padding: '4px 10px', fontSize: 11, color: 'rgba(224,244,255,0.75)' }}>
                        <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 10, color: COMPARE_COLORS[ci] }}>{hh.id}</div>
                        <div>{daily.toFixed(0)} kWh/day · ₹{(daily * 30 * (TARIFF_RATES[hh.tariff] ?? 5.5)).toLocaleString('en-IN', { maximumFractionDigits: 0 })}/mo</div>
                        <div>Score <span style={{ color: effColor(hh.effScore) }}>{hh.effScore}</span> · {hh.segment}</div>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </Panel>

          <Panel>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11, minWidth: 900 }}>
                <caption className="sr-only">Households — sortable; select rows to compare load curves</caption>
                <thead>
                  <tr>
                    <th scope="col" style={{ ...TD, width: 40, borderBottom: '1px solid rgba(0,212,255,0.1)' }}><span className="sr-only">Compare</span></th>
                    {COLUMNS.map(([key, label]) => (
                      <th key={key} scope="col" aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'} style={{ ...TD, borderBottom: '1px solid rgba(0,212,255,0.1)', textAlign: 'left', fontWeight: 500 }}>
                        <button onClick={() => sortBy(key)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: sort.key === key ? '#00d4ff' : 'rgba(224,244,255,0.45)', whiteSpace: 'nowrap' }}>
                          {label} {sort.key === key ? (sort.dir === 1 ? '▲' : '▼') : ''}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((hh) => {
                    const ec = effColor(hh.effScore)
                    const tc = typeColor(hh.type)
                    const ci = compare.indexOf(hh.idx)
                    return (
                      <tr key={hh.id} className="gp-row" onClick={() => openHousehold(hh.idx)} style={{ cursor: 'pointer', background: ci >= 0 ? `${COMPARE_COLORS[ci]}0f` : undefined }}>
                        <td style={TD} onClick={e => e.stopPropagation()}>
                          <input type="checkbox" checked={ci >= 0} onChange={() => toggleCompare(hh.idx)} aria-label={`Compare ${hh.id} ${hh.name}`} style={{ accentColor: ci >= 0 ? COMPARE_COLORS[ci] : '#00d4ff', width: 15, height: 15, cursor: 'pointer' }} />
                        </td>
                        <td style={{ ...TD, fontFamily: 'Orbitron,monospace', fontSize: 10, color: '#00d4ff' }}>
                          <button onClick={(e) => { e.stopPropagation(); openHousehold(hh.idx) }} style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', font: 'inherit', cursor: 'pointer' }} aria-label={`Open ${hh.id} ${hh.name} detail`}>{hh.id}</button>
                        </td>
                        <td style={{ ...TD, color: 'rgba(224,244,255,0.88)' }}>{hh.name}</td>
                        <td style={TD}><span style={{ fontSize: 9, padding: '2px 6px', borderRadius: 3, background: `${tc}22`, color: tc, border: `1px solid ${tc}44` }}>{hh.type}</span></td>
                        <td style={{ ...TD, color: 'rgba(224,244,255,0.65)' }}>{hh.zone}</td>
                        <td style={{ ...TD, fontFamily: 'Orbitron,monospace', fontSize: 10, color: '#00d4ff' }}>{hh.avgKwh}</td>
                        <td style={{ ...TD, fontFamily: 'Orbitron,monospace', fontSize: 10, color: ec }}>{hh.effScore}</td>
                        <td style={{ ...TD, fontFamily: 'Orbitron,monospace', fontSize: 10, color: '#00ffcc' }}>₹{hh.bill.toLocaleString('en-IN')}</td>
                        <td style={{ ...TD, fontSize: 10, color: 'rgba(224,244,255,0.6)' }}>{hh.tariff}</td>
                        <td style={{ ...TD, color: hh.solar ? '#00ff88' : 'rgba(224,244,255,0.3)' }}>{hh.solar ? '☀ Yes' : '—'}</td>
                        <td style={TD}><span style={{ fontSize: 9, padding: '2px 6px', borderRadius: 3, background: 'rgba(0,212,255,0.12)', color: '#00d4ff', border: '1px solid rgba(0,212,255,0.3)', whiteSpace: 'nowrap' }}>{hh.segment}</span></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  )
}
