/**
 * GridPulse — Page 8: Grid Stress Monitor
 * Live stress gauge (with an explicit simulation mode), 24h modelled trend,
 * load-shedding planner, and the alert triage feed.
 */
import { useMemo, useState } from 'react'
import { useGridStore } from './store'
import { useViewport } from './hooks/useViewport'
import { HOUSEHOLDS as HH } from './data/households'
import { INDIA_PEAK_HOURS } from './constants'
import { getHourly, polarToCartesian, describeArc, stressColor, stressLabel, typeColor, FLEET_HOURLY, FLEET_STRESS } from './utils/gridMath'
import { normalizeKpis, normalizeGridPulse } from './utils/normalize'
import { Panel } from './components/ui/Panel'
import { SectionTitle } from './components/ui/SectionTitle'
import { Chip, ghostButtonStyle } from './components/ui/Chip'
import { EmptyState } from './components/ErrorBoundary'
import { toast } from './hooks/useToast'
import { alertTime } from './store/alertSlice'

const GAUGE_START = -135
const GAUGE_RANGE = 270
const SEVERITY_COLOR = { critical: '#ff4444', warning: '#ffaa00', info: '#00d4ff' }
const STATUS_COLOR = { resolved: '#00ff88', acknowledged: '#00d4ff', open: '#ff8800' }

function StressGauge({ value }) {
  const color = stressColor(value)
  return (
    <svg viewBox="0 0 320 220" style={{ maxWidth: 320, width: '100%', height: 200, overflow: 'visible' }} role="img" aria-label={`Grid stress gauge at ${value}%`}>
      <path d={describeArc(160, 165, 105, GAUGE_START, GAUGE_START + GAUGE_RANGE)} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="20" strokeLinecap="round" />
      {[[0, 50, '#00ff88'], [50, 75, '#ffaa00'], [75, 90, '#ff8800'], [90, 100, '#ff4444']].map(([start, end, segmentColor]) => {
        if (start >= value) return null
        const segmentEnd = Math.min(end, value)
        return (
          <path key={start} d={describeArc(160, 165, 105, GAUGE_START + (start / 100) * GAUGE_RANGE, GAUGE_START + (segmentEnd / 100) * GAUGE_RANGE)} fill="none" stroke={segmentColor} strokeWidth="20" strokeLinecap="butt" />
        )
      })}
      {Array.from({ length: 11 }, (_, i) => {
        const angle = GAUGE_START + (i / 10) * GAUGE_RANGE
        const inner = polarToCartesian(160, 165, 88, angle)
        const outer = polarToCartesian(160, 165, 122, angle)
        const labelPoint = polarToCartesian(160, 165, 138, angle)
        return (
          <g key={i}>
            <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="rgba(224,244,255,0.16)" strokeWidth="1.5" />
            <text x={labelPoint.x} y={labelPoint.y + 4} textAnchor="middle" fontSize="10" fill="rgba(224,244,255,0.45)">{i * 10}</text>
          </g>
        )
      })}
      {(() => {
        const tip = polarToCartesian(160, 165, 92, GAUGE_START + (value / 100) * GAUGE_RANGE)
        return <line x1="160" y1="165" x2={tip.x} y2={tip.y} stroke={color} strokeWidth="3" strokeLinecap="round" style={{ transition: 'all 0.6s ease', filter: `drop-shadow(0 0 4px ${color})` }} />
      })()}
      <circle cx="160" cy="165" r="7" fill={color} />
    </svg>
  )
}

export default function PageStress() {
  const { isTablet, isMobile } = useViewport()
  const kpis = useGridStore(s => s.kpis)
  const alerts = useGridStore(s => s.alerts)
  const gridPulse = useGridStore(s => s.gridPulse)
  const filters = useGridStore(s => s.filters)
  const timelineMode = useGridStore(s => s.timelineMode)
  const acknowledgeAlert = useGridStore(s => s.acknowledgeAlert)
  const acknowledgeAllOpen = useGridStore(s => s.acknowledgeAllOpen)
  const resolveAlert = useGridStore(s => s.resolveAlert)
  const reopenAlert = useGridStore(s => s.reopenAlert)
  const exportData = useGridStore(s => s.exportData)
  const exportFormat = useGridStore(s => s.settings?.export?.format || 'csv')
  const openHousehold = useGridStore(s => s.openHousehold)
  const safeKpis = normalizeKpis(kpis)
  const safeGridPulse = normalizeGridPulse(gridPulse)
  const isReplay = timelineMode === 'replay'

  const liveStress = Math.round(safeGridPulse ? safeGridPulse.grid_stress_pct : safeKpis.grid_stress)
  const baseStress = isReplay ? FLEET_STRESS[filters.hour] : liveStress
  const [simStress, setSimStress] = useState(null) // null = follow live/replay data
  const [shed, setShed] = useState([])
  const [alertFilter, setAlertFilter] = useState('open')
  const [severityFilter, setSeverityFilter] = useState('all')

  const planningHour = filters.hour
  const fleetAtHour = FLEET_HOURLY[planningHour]
  const shedKwh = shed.reduce((sum, idx) => sum + getHourly(idx, planningHour) * 0.6, 0) // curtail 60% of a shed meter's draw
  const stressBeforeShed = simStress ?? baseStress
  const displayStress = Math.max(0, Math.round(stressBeforeShed * (1 - shedKwh / Math.max(fleetAtHour, 1))))
  const color = stressColor(displayStress)

  const sheddable = useMemo(() => HH.map((hh, idx) => ({ hh, idx, kwh: getHourly(idx, planningHour) }))
    .filter(({ hh }) => hh.type !== 'Residential')
    .sort((a, b) => b.kwh - a.kwh)
    .slice(0, 6), [planningHour])

  const safeAlerts = (Array.isArray(alerts) ? alerts : []).filter((a) => a && typeof a === 'object')
  const statusCounts = safeAlerts.reduce((acc, a) => { const s = a.status || 'open'; acc[s] = (acc[s] || 0) + 1; return acc }, {})
  const visibleAlerts = safeAlerts.filter((a) => {
    const status = a.status || 'open'
    if (alertFilter !== 'all' && status !== alertFilter) return false
    if (severityFilter !== 'all' && (a.severity || 'info') !== severityFilter) return false
    return true
  })

  function toggleShed(idx) {
    setShed(s => (s.includes(idx) ? s.filter(i => i !== idx) : [...s, idx]))
  }

  function handleExport() {
    const n = exportData()
    toast.success(`Exported ${n} alert${n === 1 ? '' : 's'} as ${exportFormat.toUpperCase()}`)
  }

  function openAlertHousehold(a) {
    const idx = HH.findIndex(h => h.id === a.hh)
    if (idx >= 0) openHousehold(idx)
  }

  const sourceLabel = simStress !== null ? 'SIMULATION' : isReplay ? `REPLAY ${String(filters.hour).padStart(2, '0')}:00` : 'LIVE'

  return (
    <div style={{ padding: 16 }}>
      <SectionTitle>Grid Stress Monitor</SectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: isTablet ? '1fr' : 'minmax(0,1fr) 340px', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
          <Panel style={{ padding: 20, textAlign: 'center', borderColor: simStress !== null ? '#ffaa00' : undefined }}>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 10, letterSpacing: 2, color: 'rgba(224,244,255,0.5)' }}>GRID STRESS LEVEL</span>
              <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1, padding: '2px 7px', borderRadius: 3, color: simStress !== null ? '#ffaa00' : isReplay ? '#00d4ff' : '#00ff88', border: '1px solid currentColor' }}>{sourceLabel}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center' }}><StressGauge value={displayStress} /></div>
            <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 40, fontWeight: 900, marginTop: -10, color, textShadow: `0 0 20px ${color}66`, transition: 'color 0.6s' }} aria-live="polite">{displayStress}%</div>
            <div style={{ fontSize: 12, letterSpacing: 1, marginTop: 4, color, transition: 'color 0.6s' }}>{stressLabel(displayStress)}</div>
            {shed.length > 0 && <div style={{ fontSize: 11, color: '#00ff88', marginTop: 4 }}>▼ {stressBeforeShed - displayStress} pts after shedding {shed.length} meter{shed.length > 1 ? 's' : ''} ({shedKwh.toFixed(1)} kWh)</div>}

            <div style={{ maxWidth: 380, margin: '16px auto 0' }}>
              <label htmlFor="stress-sim" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'rgba(224,244,255,0.6)' }}>
                <span>What-if: simulate grid load</span>
                {simStress !== null && <button onClick={() => setSimStress(null)} style={{ ...ghostButtonStyle('#00ff88'), minHeight: 0, padding: '2px 8px' }}>↺ Back to {isReplay ? 'replay' : 'live'} ({baseStress}%)</button>}
              </label>
              <input id="stress-sim" type="range" min={0} max={100} value={simStress ?? baseStress} onChange={e => setSimStress(parseInt(e.target.value, 10))} style={{ width: '100%', marginTop: 6, accentColor: simStress !== null ? '#ffaa00' : '#00d4ff' }} />
            </div>
            {safeGridPulse && !isReplay && <div style={{ marginTop: 8, fontSize: 11, color: 'rgba(224,244,255,0.55)' }}>{safeGridPulse.active_anomalies} active anomalies · Peak meter: HH-{String(safeGridPulse.peak_household_id).padStart(2, '0')}</div>}
          </Panel>

          <Panel style={{ padding: 14 }}>
            <SectionTitle as="h3" action={<span style={{ fontSize: 10, color: 'rgba(224,244,255,0.45)' }}>Modelled · shaded = IST peak window</span>}>24H Stress Trend</SectionTitle>
            <div style={{ height: 110, display: 'grid', gridTemplateColumns: 'repeat(24,minmax(0,1fr))', gap: isMobile ? 2 : 4, alignItems: 'end' }}>
              {FLEET_STRESS.map((value, index) => {
                const barColor = stressColor(value)
                const isCurrent = index === filters.hour
                const inPeak = index >= INDIA_PEAK_HOURS.start && index < INDIA_PEAK_HOURS.end
                return (
                  <div key={index} title={`${index}:00 — ${value}%`} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', height: '100%', background: inPeak ? 'rgba(255,170,0,0.06)' : 'transparent', borderRadius: 3 }}>
                    <div style={{ width: '100%', height: `${Math.max(8, value)}%`, borderRadius: '3px 3px 0 0', background: `linear-gradient(180deg,${barColor},${barColor}88)`, boxShadow: isCurrent ? `0 0 12px ${barColor}` : 'none', outline: isCurrent ? '1px solid #ffffff' : 'none', transition: 'height 0.3s ease' }} />
                    <div style={{ fontSize: 9, color: isCurrent ? '#fff' : index % 6 === 0 ? 'rgba(224,244,255,0.5)' : 'transparent', marginTop: 4 }}>{index}h</div>
                  </div>
                )
              })}
            </div>
          </Panel>

          <Panel style={{ padding: 14 }}>
            <SectionTitle as="h3" action={shed.length > 0 && <button onClick={() => setShed([])} style={ghostButtonStyle('#ff4444')}>Reset</button>}>Load-Shedding Planner</SectionTitle>
            <p style={{ fontSize: 11, color: 'rgba(224,244,255,0.55)', margin: '0 0 10px' }}>
              Largest non-residential loads at {String(planningHour).padStart(2, '0')}:00. Select meters to curtail by 60% and see the projected stress on the gauge.
              {displayStress >= 75 && shed.length === 0 && <span style={{ color: '#ffaa00' }}> AI suggests starting with {sheddable[0]?.hh.id}.</span>}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0,1fr))', gap: 6 }}>
              {sheddable.map(({ hh, idx, kwh }) => {
                const on = shed.includes(idx)
                return (
                  <label key={hh.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 6, border: `1px solid ${on ? '#00ff88' : 'rgba(0,212,255,0.12)'}`, background: on ? 'rgba(0,255,136,0.08)' : 'rgba(0,0,0,0.2)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={on} onChange={() => toggleShed(idx)} style={{ accentColor: '#00ff88', width: 15, height: 15 }} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: 11, color: '#e0f4ff', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{hh.id} · {hh.name}</span>
                      <span style={{ fontSize: 10, color: typeColor(hh.type) }}>{hh.type} · {hh.zone}</span>
                    </span>
                    <span style={{ fontFamily: 'Orbitron,monospace', fontSize: 11, color: '#ffaa00' }}>{kwh.toFixed(1)}</span>
                  </label>
                )
              })}
            </div>
          </Panel>
        </div>

        <Panel style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', maxHeight: isTablet ? 560 : 'calc(100vh - 140px)', position: isTablet ? 'static' : 'sticky', top: 64 }}>
          <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(0,212,255,0.15)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <h3 style={{ fontFamily: 'Orbitron,monospace', fontSize: 10, letterSpacing: 1.5, color: '#00ffcc', margin: 0 }}>⚡ ALERT FEED</h3>
              <div style={{ display: 'flex', gap: 6 }}>
                {(statusCounts.open || 0) > 0 && <button onClick={() => { acknowledgeAllOpen(); toast.info('All open alerts acknowledged') }} style={{ ...ghostButtonStyle('#00d4ff'), minHeight: 24, padding: '3px 8px', fontSize: 9 }}>Ack all</button>}
                <button onClick={handleExport} title={`Export alerts (${exportFormat.toUpperCase()}) — format set in Profile`} style={{ ...ghostButtonStyle('#00ffcc'), minHeight: 24, padding: '3px 8px', fontSize: 9 }}>⤓ {exportFormat.toUpperCase()}</button>
              </div>
            </div>
            <div role="group" aria-label="Alert status" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 6 }}>
              {[['open', 'Open'], ['acknowledged', 'Ack'], ['resolved', 'Resolved'], ['all', 'All']].map(([key, label]) => (
                <Chip key={key} active={alertFilter === key} onClick={() => setAlertFilter(key)}>
                  {label} {key === 'all' ? safeAlerts.length : statusCounts[key] || 0}
                </Chip>
              ))}
            </div>
            <div role="group" aria-label="Severity" style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {['all', 'critical', 'warning', 'info'].map(s => (
                <Chip key={s} active={severityFilter === s} color={SEVERITY_COLOR[s] || '#00d4ff'} onClick={() => setSeverityFilter(s)}>{s === 'all' ? 'Any severity' : s}</Chip>
              ))}
            </div>
          </div>
          <div style={{ overflowY: 'auto', flex: 1 }} aria-live="polite">
            {visibleAlerts.length === 0 && (
              <EmptyState icon="✅" title={alertFilter === 'open' ? 'No open alerts' : 'Nothing here'} message="New anomalies from the meter feed appear here automatically." onClear={alertFilter !== 'all' || severityFilter !== 'all' ? () => { setAlertFilter('all'); setSeverityFilter('all') } : undefined} clearLabel="Show all alerts" />
            )}
            {visibleAlerts.map(a => {
              const severity = a.severity || 'info'
              const status = a.status || 'open'
              const c = SEVERITY_COLOR[severity] || '#00d4ff'
              const statusColor = STATUS_COLOR[status] || '#ff8800'
              const hasHousehold = HH.some(h => h.id === a.hh)
              const btn = (col) => ({ fontSize: 10, padding: '3px 9px', minHeight: 24, borderRadius: 3, cursor: 'pointer', background: `${col}22`, border: `1px solid ${col}66`, color: col })
              return (
                <div key={a.id} style={{ display: 'flex', gap: 10, padding: '10px 12px', borderBottom: '1px solid rgba(0,212,255,0.06)', opacity: status === 'resolved' ? 0.65 : 1 }}>
                  <div aria-hidden="true" style={{ width: 7, height: 7, borderRadius: '50%', background: c, boxShadow: `0 0 4px ${c}`, marginTop: 4, flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, marginBottom: 2 }}>
                      <span style={{ fontSize: 10, fontWeight: 600, color: c, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {a.type || 'ALERT'} ·{' '}
                        {hasHousehold
                          ? <button onClick={() => openAlertHousehold(a)} style={{ background: 'none', border: 'none', padding: 0, color: c, font: 'inherit', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}>{a.hh}</button>
                          : a.hh || 'ALL'}
                        <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 3, background: `${statusColor}22`, border: `1px solid ${statusColor}55`, color: statusColor, textTransform: 'uppercase' }}>{status}</span>
                      </span>
                      <span style={{ fontSize: 10, color: 'rgba(224,244,255,0.4)', flexShrink: 0 }}>{alertTime(a)}</span>
                    </div>
                    <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.75)' }}>{a.message || 'No message'}</div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                      {status === 'open' && <button onClick={() => acknowledgeAlert(a.id, 'operator')} style={btn('#00d4ff')}>Acknowledge</button>}
                      {status !== 'resolved' && <button onClick={() => resolveAlert(a.id, 'operator')} style={btn('#00ff88')}>Resolve</button>}
                      {status === 'resolved' && <button onClick={() => reopenAlert(a.id)} style={btn('#ffaa00')}>Reopen</button>}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </Panel>
      </div>
    </div>
  )
}
