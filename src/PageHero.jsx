/**
 * GridPulse — Page 1: Hero
 * Wordmark + the five AI capabilities as live readouts, each linking to where it's shown in depth.
 */
import { useGridStore } from './store'
import { useViewport } from './hooks/useViewport'
import { TARIFF_RATES, CLUSTER_NAMES, INDIA_PEAK_HOURS, EMISSION_FACTOR } from './constants'
import { HOUSEHOLDS as HH } from './data/households'
import { getIstHour, FLEET_HOURLY, FLEET_FORECAST } from './utils/gridMath'
import { normalizeKpis } from './utils/normalize'
import { Panel } from './components/ui/Panel'
import { Stat } from './components/ui/Stat'
import { SectionTitle } from './components/ui/SectionTitle'

export default function PageHero() {
  const { isMobile, isTablet } = useViewport()
  const kpis = useGridStore(s => s.kpis)
  const alerts = useGridStore(s => s.alerts)
  const setPage = useGridStore(s => s.setPage)
  const toggleDemoMode = useGridStore(s => s.toggleDemoMode)
  const replayOnboarding = useGridStore(s => s.replayOnboarding)
  const dataSource = useGridStore(s => s.dataSource)
  const safeKpis = normalizeKpis(kpis)

  const activeAlerts = (Array.isArray(alerts) ? alerts : []).filter((a) => a && a.status !== 'resolved').length
  const currentHour = getIstHour()
  const nextHour = (currentHour + 1) % 24
  const nextHourForecast = FLEET_FORECAST.forecast[nextHour]
  const forecastDelta = ((nextHourForecast - FLEET_HOURLY[currentHour]) / Math.max(FLEET_HOURLY[currentHour], 0.1)) * 100
  const clusterCount = Object.keys(CLUSTER_NAMES).length
  const avgMonthlyBill = Math.round(HH.reduce((sum, hh) => sum + hh.avgKwh * 24 * 30 * (TARIFF_RATES[hh.tariff] ?? TARIFF_RATES.Standard), 0) / HH.length)
  const inPeak = currentHour >= INDIA_PEAK_HOURS.start && currentHour < INDIA_PEAK_HOURS.end
  const hoursToPeak = inPeak ? 0 : (INDIA_PEAK_HOURS.start - currentHour + 24) % 24

  const capabilities = [
    { icon: '🔮', label: 'Forecast', value: `${nextHourForecast.toFixed(0)} kWh`, unit: `${String(nextHour).padStart(2, '0')}:00 IST · ${forecastDelta >= 0 ? '▲' : '▼'} ${Math.abs(forecastDelta).toFixed(0)}% vs now`, color: '#00d4ff', page: 'analytics', live: true, hint: 'Day-ahead demand forecast for the whole fleet, with a ±2σ confidence band' },
    { icon: '🚨', label: 'Anomaly', value: String(activeAlerts), unit: 'Open flags · residual > 2σ', color: '#ff4444', page: 'stress', live: true, hint: 'Readings that deviate from the forecast by more than two standard deviations' },
    { icon: '👥', label: 'Cluster', value: String(clusterCount), unit: 'Behaviour segments', color: '#8855ff', page: 'analytics', live: false, hint: 'Households grouped by when and how much they consume' },
    { icon: '⚡', label: 'Peak', value: inPeak ? 'IN PEAK' : `T-${hoursToPeak}h`, unit: `IST window ${INDIA_PEAK_HOURS.start}:00–${INDIA_PEAK_HOURS.end}:00`, color: '#ffaa00', page: 'stress', live: true, hint: 'Predicts the evening overload window before it starts' },
    { icon: '💸', label: 'Bill', value: `₹${avgMonthlyBill.toLocaleString('en-IN')}`, unit: 'Avg monthly · per household', color: '#00ff88', page: 'detail', live: false, hint: 'Tariff-aware monthly bill estimate — try the what-if simulator on the Household page' },
  ]

  return (
    <div style={{ padding: 20 }}>
      <div style={{ minHeight: isMobile ? 300 : 360, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
        {[180, 260, 340].map((r, i) => (
          <div key={i} aria-hidden="true" className="gp-spin" style={{ position: 'absolute', width: r, height: r, borderRadius: '50%', border: `1px solid rgba(0,212,255,${0.07 - i * 0.01})`, animationDuration: `${18 + i * 7}s`, animationDirection: i % 2 ? 'reverse' : 'normal' }} />
        ))}
        <div style={{ position: 'relative', zIndex: 2 }}>
          <div style={{ fontSize: 10, letterSpacing: 3, color: '#00ffcc', marginBottom: 12, fontWeight: 600 }}>AI GRID INTELLIGENCE · {HH.length} SMART METERS · INDIA</div>
          <h1 style={{ fontFamily: 'Orbitron,monospace', fontSize: isMobile ? 30 : 38, fontWeight: 900, letterSpacing: isMobile ? 4 : 6, color: '#fff', textShadow: '0 0 30px rgba(0,212,255,0.7),0 0 60px rgba(0,212,255,0.3)', margin: '0 0 8px' }}>GRIDPULSE</h1>
          <p style={{ fontSize: 13, color: 'rgba(224,244,255,0.6)', letterSpacing: 2, margin: '0 0 32px' }}>See the energy your meters never showed you</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            {[['⚡ LAUNCH DASHBOARD', () => setPage('city'), '#00d4ff'], ['▶ TAKE THE TOUR', () => toggleDemoMode(), '#ffaa00']].map(([t, onClick, c]) => (
              <button key={t} onClick={onClick} className="gp-cta" style={{ '--c': c, background: `linear-gradient(135deg,${c}22,${c}0d)`, border: `1px solid ${c}`, color: c, fontFamily: 'Orbitron,monospace', fontSize: 10, fontWeight: 700, letterSpacing: 2, padding: '12px 28px', borderRadius: 4, cursor: 'pointer', textTransform: 'uppercase' }}>{t}</button>
            ))}
          </div>
          <button onClick={replayOnboarding} style={{ marginTop: 14, background: 'none', border: 'none', color: 'rgba(224,244,255,0.5)', fontSize: 11, cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3 }}>
            How does GridPulse work?
          </button>
        </div>
      </div>

      <Panel style={{ padding: 14, marginTop: 8 }}>
        <SectionTitle action={
          <span style={{ fontSize: 10, color: dataSource === 'live' ? '#00ff88' : '#ffaa00', letterSpacing: 1 }}>
            {dataSource === 'live' ? '● LIVE METER FEED' : '◌ SIMULATED METER FEED'}
          </span>
        }>AI Models Running Live</SectionTitle>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : isTablet ? 'repeat(2,1fr)' : 'repeat(5,1fr)', gap: 8 }}>
          {capabilities.map(cap => (
            <button key={cap.label} onClick={() => setPage(cap.page)} aria-label={`${cap.label}: ${cap.value}, ${cap.unit}. Open ${cap.page}`} title={cap.hint} className="gp-card-btn">
              <Stat label={`${cap.icon} ${cap.label}`} value={cap.value} unit={cap.unit} color={cap.color} live={cap.live} />
            </button>
          ))}
        </div>
      </Panel>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : isTablet ? 'repeat(2,1fr)' : 'repeat(4,1fr)', gap: 8, marginTop: 8 }}>
        <Stat label="Consumed Today" value={`${safeKpis.total_kwh.toFixed(0)}`} unit="kWh across the fleet" live />
        <Stat label="Grid Stress" value={`${Math.round(safeKpis.grid_stress)}%`} unit="Of feeder capacity" color="#ffaa00" live />
        <Stat label="Active Alerts" value={activeAlerts} unit="Requires attention" color="#ff4444" live />
        <Stat label="Carbon Today" value={Math.round(safeKpis.total_kwh * EMISSION_FACTOR)} unit={`kg CO₂ (${EMISSION_FACTOR}/kWh)`} color="#00ff88" live />
      </div>
    </div>
  )
}
