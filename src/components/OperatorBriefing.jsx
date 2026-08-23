import { useMemo } from 'react'
import { useGridStore } from '../store'
import { CITY_BLUEPRINTS } from '../data/globeWorldData'
import { useViewport } from '../hooks/useViewport'

export function OperatorBriefing() {
  const kpis = useGridStore(s => s.kpis)
  const alerts = useGridStore(s => s.alerts)
  const filters = useGridStore(s => s.filters)
  const timelineMode = useGridStore(s => s.timelineMode)
  const focusedCityId = useGridStore(s => s.focusedCityId)
  const clearFocusedCity = useGridStore(s => s.clearFocusedCity)
  const setPage = useGridStore(s => s.setPage)
  const { isTablet } = useViewport()

  const openAlerts = Array.isArray(alerts) ? alerts.filter((alert) => alert.status !== 'resolved') : []
  const criticalAlerts = openAlerts.filter((alert) => alert.severity === 'critical').length
  const focusedCity = useMemo(
    () => CITY_BLUEPRINTS.find((city) => city.id === focusedCityId) || null,
    [focusedCityId]
  )

  const recommendation = useMemo(() => {
    if (criticalAlerts > 0) return 'Escalate critical anomalies and prioritize the stress monitor.'
    if (Number(kpis.grid_stress) >= 80) return 'Grid stress is high. Shift heavy commercial and industrial loads to off-peak.'
    if (focusedCity) return `Use ${focusedCity.name} as the active drilldown context across analytics and stress views.`
    return 'System is stable. Use replay mode to walk stakeholders through the last 24 hours.'
  }, [criticalAlerts, focusedCity, kpis.grid_stress])

  return (
    <div
      style={{
        position: 'relative',
        zIndex: 3,
        margin: '12px 12px 0',
        padding: isTablet ? '10px 12px' : '12px 16px',
        borderRadius: 12,
        border: '1px solid rgba(0,212,255,0.16)',
        background: 'linear-gradient(135deg, rgba(0,212,255,0.08), rgba(0,255,204,0.03))',
        backdropFilter: 'blur(10px)',
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 9, letterSpacing: 1.5, color: '#00ffcc', marginBottom: 4 }}>
            OPERATOR BRIEFING
          </div>
          <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.78)', lineHeight: 1.5 }}>
            {recommendation}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {[
            { label: 'GRID STRESS', value: `${Math.round(kpis.grid_stress)}%`, color: '#ffaa00' },
            { label: 'OPEN ALERTS', value: String(openAlerts.length), color: criticalAlerts > 0 ? '#ff4444' : '#00d4ff' },
            { label: 'TIME WINDOW', value: `${String(filters.hour).padStart(2, '0')}:00 ${timelineMode === 'replay' ? 'REPLAY' : 'LIVE'}`, color: '#00ffcc' },
            focusedCity ? { label: 'FOCUSED CITY', value: focusedCity.name.toUpperCase(), color: '#00ff99' } : null,
          ].filter(Boolean).map((item) => (
            <div key={item.label} style={{ padding: '7px 10px', borderRadius: 10, background: 'rgba(0,0,0,0.24)', border: `1px solid ${item.color}33` }}>
              <div style={{ fontSize: 8, color: 'rgba(224,244,255,0.35)', letterSpacing: 1.2 }}>{item.label}</div>
              <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 11, color: item.color, fontWeight: 700, marginTop: 3 }}>
                {item.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {focusedCity && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 10 }}>
          <button
            onClick={() => setPage('globe')}
            style={{ padding: '6px 10px', borderRadius: 999, border: '1px solid rgba(0,255,153,0.35)', background: 'rgba(0,255,153,0.12)', color: '#00ff99', cursor: 'pointer', fontSize: 10, fontWeight: 700 }}
          >
            OPEN CITY ON GLOBE
          </button>
          <button
            onClick={() => clearFocusedCity()}
            style={{ padding: '6px 10px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(0,0,0,0.18)', color: 'rgba(224,244,255,0.7)', cursor: 'pointer', fontSize: 10, fontWeight: 700 }}
          >
            CLEAR CITY CONTEXT
          </button>
        </div>
      )}
    </div>
  )
}
