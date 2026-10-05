import { useMemo } from 'react'
import { useGridStore } from '../store'
import { CITY_BLUEPRINTS } from '../data/globeWorldData'
import { useViewport } from '../hooks/useViewport'
import { INDIA_PEAK_HOURS } from '../constants'
import { stressColor, FLEET_STRESS } from '../utils/gridMath'

export function OperatorBriefing({ collapsed: collapsedProp, onToggle } = {}) {
  const kpis = useGridStore(s => s.kpis)
  const alerts = useGridStore(s => s.alerts)
  const hour = useGridStore(s => s.filters.hour)
  const timelineMode = useGridStore(s => s.timelineMode)
  const setTimelineMode = useGridStore(s => s.setTimelineMode)
  const focusedCityId = useGridStore(s => s.focusedCityId)
  const clearFocusedCity = useGridStore(s => s.clearFocusedCity)
  const setPage = useGridStore(s => s.setPage)
  const collapsedSetting = useGridStore(s => !!s.settings?.layout?.briefingCollapsed)
  const collapsed = collapsedProp ?? collapsedSetting
  const updateSettings = useGridStore(s => s.updateSettings)
  const { isTablet } = useViewport()

  const openAlerts = Array.isArray(alerts) ? alerts.filter((alert) => alert.status !== 'resolved') : []
  const criticalAlerts = openAlerts.filter((alert) => alert.severity === 'critical').length
  // In replay the chips describe the scrubbed hour, not the live feed.
  const stress = timelineMode === 'replay' ? FLEET_STRESS[hour] : Math.round(Number(kpis.grid_stress) || 0)
  const focusedCity = useMemo(() => CITY_BLUEPRINTS.find((city) => city.id === focusedCityId) || null, [focusedCityId])
  const hoursToPeak = (INDIA_PEAK_HOURS.start - hour + 24) % 24
  const inPeak = hour >= INDIA_PEAK_HOURS.start && hour < INDIA_PEAK_HOURS.end

  const brief = useMemo(() => {
    if (criticalAlerts > 0) return { text: `${criticalAlerts} critical anomal${criticalAlerts === 1 ? 'y needs' : 'ies need'} triage — open the stress monitor.`, action: ['Triage alerts', 'stress'], color: '#ff4444' }
    if (stress >= 80) return { text: 'Grid stress is high. Plan load shedding for the largest commercial and industrial meters.', action: ['Plan shedding', 'stress'], color: '#ff8800' }
    if (!inPeak && hoursToPeak > 0 && hoursToPeak <= 3) return { text: `Evening peak starts in ${hoursToPeak}h (${INDIA_PEAK_HOURS.start}:00 IST). Pre-cool and shift flexible loads now.`, action: ['See forecast', 'analytics'], color: '#ffaa00' }
    if (focusedCity) return { text: `Using ${focusedCity.name} as the drilldown context across analytics and stress views.`, action: null, color: '#00ff99' }
    return { text: 'System is stable. Use replay mode to walk stakeholders through the last 24 hours.', action: ['Open tour', null], color: '#00ffcc' }
  }, [criticalAlerts, focusedCity, stress, inPeak, hoursToPeak])

  const toggle = onToggle || (() => updateSettings('layout.briefingCollapsed', !collapsed))
  const chips = [
    { label: 'GRID STRESS', value: `${stress}%`, color: stressColor(stress) },
    { label: 'OPEN ALERTS', value: String(openAlerts.length), color: criticalAlerts > 0 ? '#ff4444' : '#00d4ff' },
    { label: 'TIME WINDOW', value: `${String(hour).padStart(2, '0')}:00 ${timelineMode === 'replay' ? 'REPLAY' : 'LIVE'}`, color: timelineMode === 'replay' ? '#00d4ff' : '#00ff99' },
    focusedCity ? { label: 'FOCUSED CITY', value: focusedCity.name.toUpperCase(), color: '#00ff99' } : null,
  ].filter(Boolean)

  const collapseBtn = (
    <button onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? 'Expand operator briefing and timeline' : 'Collapse operator briefing and timeline'} title={collapsed ? 'Expand' : 'Collapse'} style={{ background: 'transparent', border: '1px solid rgba(0,212,255,0.2)', color: 'rgba(224,244,255,0.7)', borderRadius: 4, cursor: 'pointer', fontSize: 11, padding: '3px 8px', minHeight: 26, flexShrink: 0 }}>
      {collapsed ? '▾' : '▴'}
    </button>
  )

  if (collapsed) {
    return (
      <div style={{ position: 'relative', zIndex: 3, margin: '8px 12px 0', padding: '6px 10px', borderRadius: 8, border: '1px solid rgba(0,212,255,0.16)', background: 'rgba(0,212,255,0.05)', display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: brief.color, flexShrink: 0, boxShadow: `0 0 6px ${brief.color}` }} />
        <span style={{ fontSize: 11, color: 'rgba(224,244,255,0.78)', flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{brief.text}</span>
        {!isTablet && chips.slice(0, 3).map(c => (
          <span key={c.label} style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, color: c.color, whiteSpace: 'nowrap' }}>{c.value}</span>
        ))}
        {timelineMode === 'replay' && <button onClick={() => setTimelineMode('live')} style={{ fontSize: 10, padding: '2px 8px', borderRadius: 4, border: '1px solid #00ff99', background: 'rgba(0,255,153,0.1)', color: '#00ff99', cursor: 'pointer', flexShrink: 0 }}>Go live</button>}
        {collapseBtn}
      </div>
    )
  }

  return (
    <section aria-label="Operator briefing" style={{ position: 'relative', zIndex: 3, margin: '12px 12px 0', padding: isTablet ? '10px 12px' : '12px 16px', borderRadius: 8, border: '1px solid rgba(0,212,255,0.16)', background: 'linear-gradient(135deg, rgba(0,212,255,0.08), rgba(0,255,204,0.03))', backdropFilter: 'blur(10px)' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ minWidth: 0, flex: '1 1 280px' }}>
          <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, letterSpacing: 1.5, color: '#00ffcc', marginBottom: 4 }}>OPERATOR BRIEFING</div>
          <div style={{ fontSize: 12, color: 'rgba(224,244,255,0.82)', lineHeight: 1.5, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span>{brief.text}</span>
            {brief.action && (
              <button
                onClick={() => (brief.action[1] ? setPage(brief.action[1]) : useGridStore.getState().toggleDemoMode())}
                style={{ fontSize: 10, fontWeight: 700, padding: '3px 9px', borderRadius: 4, border: `1px solid ${brief.color}66`, background: `${brief.color}18`, color: brief.color, cursor: 'pointer' }}
              >
                {brief.action[0]} →
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {chips.map((item) => (
            <div key={item.label} style={{ padding: '6px 10px', borderRadius: 4, background: 'rgba(0,0,0,0.24)', border: `1px solid ${item.color}33` }}>
              <div style={{ fontSize: 9, color: 'rgba(224,244,255,0.55)', letterSpacing: 1.2 }}>{item.label}</div>
              <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 11, color: item.color, fontWeight: 700, marginTop: 3 }}>{item.value}</div>
            </div>
          ))}
          {collapseBtn}
        </div>
      </div>

      {focusedCity && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 10 }}>
          <button onClick={() => setPage('globe')} style={{ padding: '6px 10px', borderRadius: 4, border: '1px solid rgba(0,255,153,0.35)', background: 'rgba(0,255,153,0.12)', color: '#00ff99', cursor: 'pointer', fontSize: 10, fontWeight: 700 }}>
            OPEN CITY ON GLOBE
          </button>
          <button onClick={() => clearFocusedCity()} style={{ padding: '6px 10px', borderRadius: 4, border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(0,0,0,0.18)', color: 'rgba(224,244,255,0.7)', cursor: 'pointer', fontSize: 10, fontWeight: 700 }}>
            CLEAR CITY CONTEXT
          </button>
        </div>
      )}
    </section>
  )
}
