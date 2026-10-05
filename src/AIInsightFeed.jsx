/**
 * GridPulse — AI Insight Feed
 * Rolling insights refreshed every 60s: Claude when the proxy is deployed, otherwise
 * computed on-device from the fleet model and live store (never static copy).
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import { useGridStore } from './store'
import { HOUSEHOLDS as HH } from './data/households'
import { EMISSION_FACTOR, INDIA_PEAK_HOURS } from './constants'
import { getHourly, getIstHour, monthlyBill, cheapestTariff, FLEET_HOURLY, FLEET_FORECAST, FLEET_PEAK_HOUR } from './utils/gridMath'
import { askClaude, isAIBackendAvailable } from './utils/aiClient'

const COLORS = { warn: '#ff4444', good: '#00ff88', info: '#00d4ff', caution: '#ffaa00' }

function computeInsights(state, rotation) {
  const hour = getIstHour()
  const zoneNow = ['North', 'South', 'East', 'West'].map(z => [z, HH.reduce((s, h, i) => s + (h.zone === z ? getHourly(i, hour) : 0), 0)])
  const [topZone, topZoneKwh] = zoneNow.reduce((a, b) => (b[1] > a[1] ? b : a))
  const fleetNow = FLEET_HOURLY[hour]
  const savings = HH.map((h, i) => ({ h, s: monthlyBill(i) - monthlyBill(i, cheapestTariff(h)), best: cheapestTariff(h) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s)
  const solar = HH.filter(h => h.solar)
  const nonSolarRes = HH.filter(h => !h.solar && h.type === 'Residential')
  const avg = (arr) => arr.reduce((a, h) => a + h.effScore, 0) / Math.max(arr.length, 1)
  const openAlerts = state.alerts.filter(a => a.status !== 'resolved')
  const critical = openAlerts.filter(a => a.severity === 'critical')
  const worst = [...HH].sort((a, b) => a.effScore - b.effScore)[0]
  const stress = Math.round(Number(state.kpis.grid_stress) || 0)
  const toPeak = (INDIA_PEAK_HOURS.start - hour + 24) % 24
  const industrialShare = HH.filter(h => h.type === 'Industrial').reduce((a, h) => a + h.avgKwh, 0) / HH.reduce((a, h) => a + h.avgKwh, 0)

  // Live: compare latest readings against the model for the same hour.
  const deviations = HH.map((h, i) => {
    const r = state.liveReadings[i + 1]
    if (!r?.length) return null
    const latest = r[r.length - 1].kwh
    const expected = getHourly(i, hour)
    return { h, pct: ((latest - expected) / expected) * 100 }
  }).filter(Boolean).sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))

  const all = [
    { icon: '🔺', text: `${topZone} zone is drawing the most right now: ${topZoneKwh.toFixed(1)} kWh (${Math.round(topZoneKwh / fleetNow * 100)}% of fleet)`, color: COLORS.caution },
    savings[0] && { icon: '💡', text: `${savings[0].h.id} could save ₹${savings[0].s.toLocaleString('en-IN')}/month by moving to the ${savings[0].best} tariff`, color: COLORS.good },
    { icon: '🔋', text: `Solar households average efficiency ${avg(solar).toFixed(0)} vs ${avg(nonSolarRes).toFixed(0)} for grid-only residences`, color: COLORS.info },
    critical.length
      ? { icon: '⚠️', text: `${critical.length} critical alert${critical.length > 1 ? 's' : ''} open — latest ${critical[0].hh}: ${critical[0].message}`, color: COLORS.warn }
      : { icon: '✅', text: 'No critical alerts open — anomaly model is quiet', color: COLORS.good },
    { icon: '📈', text: toPeak === 0 || (hour >= INDIA_PEAK_HOURS.start && hour < INDIA_PEAK_HOURS.end) ? `In the evening peak now — fleet forecast peaks at ${String(FLEET_PEAK_HOUR).padStart(2, '0')}:00` : `Evening peak in ${toPeak}h; forecast fleet peak ${FLEET_HOURLY[FLEET_PEAK_HOUR].toFixed(0)} kWh at ${String(FLEET_PEAK_HOUR).padStart(2, '0')}:00`, color: COLORS.caution },
    { icon: '🏭', text: `Industrial meters are ${Math.round(industrialShare * 100)}% of load — ${worst.id} ${worst.name} has the lowest score (${worst.effScore})`, color: COLORS.warn },
    { icon: '🌍', text: `Grid stress ${stress}% · fleet emitting ~${Math.round(fleetNow * EMISSION_FACTOR)} kg CO₂ this hour`, color: stress >= 75 ? COLORS.warn : COLORS.info },
    { icon: '🎯', text: `Forecast error today is ${FLEET_FORECAST.mape}% MAPE with ${FLEET_FORECAST.anomalyCount} anomalous hour${FLEET_FORECAST.anomalyCount === 1 ? '' : 's'} flagged`, color: COLORS.info },
    deviations[0] && Math.abs(deviations[0].pct) > 15 && { icon: deviations[0].pct > 0 ? '⚡' : '📉', text: `${deviations[0].h.id} is reading ${Math.abs(deviations[0].pct).toFixed(0)}% ${deviations[0].pct > 0 ? 'above' : 'below'} its modelled load for this hour`, color: deviations[0].pct > 0 ? COLORS.warn : COLORS.info },
  ].filter(Boolean)

  // Rotate which five are shown so each refresh surfaces something new.
  const start = rotation % all.length
  return [...all.slice(start), ...all.slice(0, start)].slice(0, 5)
}

async function fetchClaudeInsights(state) {
  const context = {
    kpis: state.kpis,
    data_source: state.dataSource,
    recent_alerts: state.alerts.slice(0, 4).map(({ hh, type, severity, status, message }) => ({ hh, type, severity, status, message })),
    households: HH.map(({ id, name, type, zone, avgKwh, effScore, tariff, solar }) => ({ id, name, type, zone, avgKwh, effScore, tariff, solar })),
    ist_hour: getIstHour(),
  }
  const text = await askClaude({
    purpose: 'insights',
    system: 'You generate short, data-driven insights for a smart-meter dashboard covering a simulated fleet of Indian households. Use only figures derivable from the provided JSON. India constants: peak 17:00–22:00 IST, 0.82 kg CO₂/kWh.',
    messages: [{
      role: 'user',
      content: `Context: ${JSON.stringify(context)}\n\nReturn ONLY a JSON array of 5 objects: [{"icon":"single emoji","text":"insight under 16 words","tone":"warn|good|info|caution"}]`,
    }],
  })
  const parsed = JSON.parse(text.replace(/```json|```/g, '').trim())
  if (!Array.isArray(parsed) || !parsed.length) throw new Error('Bad insight payload')
  return parsed.slice(0, 5).map(p => ({ icon: String(p.icon || '•').slice(0, 4), text: String(p.text || ''), color: COLORS[p.tone] || COLORS.info }))
}

export default function AIInsightFeed() {
  const [insights, setInsights] = useState(() => computeInsights(useGridStore.getState(), 0))
  const [loading, setLoading] = useState(false)
  const [source, setSource] = useState('local')
  const [lastRefresh, setLastRefresh] = useState(() => new Date())
  const rotation = useRef(0)

  // Reads the store at call time, so the 60s interval never works from stale KPIs.
  const refresh = useCallback(async () => {
    setLoading(true)
    const state = useGridStore.getState()
    try {
      if (!isAIBackendAvailable()) throw new Error('offline')
      setInsights(await fetchClaudeInsights(state))
      setSource('claude')
    } catch {
      rotation.current += 3
      setInsights(computeInsights(state, rotation.current))
      setSource('local')
    }
    setLastRefresh(new Date())
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
    const interval = setInterval(() => { if (!document.hidden) refresh() }, 60000)
    return () => clearInterval(interval)
  }, [refresh])

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8 }}>
        <h3 style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: '#00ffcc', display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
          <span aria-hidden="true" style={{ width: 3, height: 12, background: '#00ffcc', borderRadius: 2, display: 'inline-block' }} />
          AI INSIGHT FEED
        </h3>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 10, color: 'rgba(224,244,255,0.45)' }}>
            Updated {lastRefresh.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          </span>
          <button onClick={refresh} disabled={loading} aria-label="Refresh insights" style={{ background: 'transparent', border: '1px solid rgba(0,212,255,0.25)', color: loading ? 'rgba(0,212,255,0.4)' : '#00d4ff', fontSize: 11, padding: '3px 9px', borderRadius: 3, cursor: loading ? 'wait' : 'pointer' }}>
            <span style={{ display: 'inline-block', animation: loading ? 'spin 0.8s linear infinite' : 'none' }}>↻</span>
          </button>
        </div>
      </div>

      <ul aria-live="polite" aria-busy={loading} style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, listStyle: 'none', padding: 0, margin: 0, opacity: loading ? 0.6 : 1, transition: 'opacity 0.2s' }}>
        {insights.map((ins, i) => (
          <li key={`${lastRefresh.getTime()}-${i}`} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '9px 11px', background: `${ins.color}0d`, border: `1px solid ${ins.color}33`, borderRadius: 6, animation: `fadeInSlide 0.35s ease ${i * 0.05}s both` }}>
            <span aria-hidden="true" style={{ fontSize: 14, flexShrink: 0, lineHeight: 1.4 }}>{ins.icon}</span>
            <span style={{ fontSize: 12, color: 'rgba(224,244,255,0.88)', lineHeight: 1.5 }}>{ins.text}</span>
          </li>
        ))}
      </ul>

      <div style={{ marginTop: 8, fontSize: 10, color: 'rgba(224,244,255,0.4)', textAlign: 'right' }}>
        {source === 'claude' ? 'Generated by Claude' : 'Computed on-device from fleet data'} · refreshes every 60s
      </div>

      <style>{`@keyframes fadeInSlide { from{opacity:0;transform:translateX(-8px)} to{opacity:1;transform:none} }`}</style>
    </div>
  )
}
