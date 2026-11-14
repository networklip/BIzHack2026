/**
 * GridPulse — useLiveData (Singleton WebSocket + on-device simulator)
 * ONE connection shared across all component mounts, exponential backoff reconnect.
 *
 * If no backend socket is reachable, a simulator drives the same message handlers
 * using the household load model, so pages stay alive. The store's `dataSource`
 * says which one is feeding the UI ('live' | 'simulated' | 'connecting') — the
 * product must never present simulated data as a real meter feed.
 */
import { useEffect } from 'react'
import { useGridStore } from '../store'
import { WS_URL, WS_RECONNECT } from '../constants'
import { HOUSEHOLDS } from '../data/households'
import { getHourly, getIstHour, FLEET_HOURLY, FLEET_STRESS } from '../utils/gridMath'
import { toast } from './useToast'

// ── Singleton state (module-level, never recreated) ──────────────────────────
let _ws = null
let _backoff = WS_RECONNECT.initialDelay
let _reconnTimer = null
let _pingInterval = null
let _simInterval = null
let _subscribers = 0
let _mounted = true
let _everConnected = false

const WS_ENABLED = Boolean(import.meta.env?.VITE_WS_URL)
const SIM_TICK_MS = 2000
const SIM_START_DELAY_MS = 1200

function getStore() {
  return useGridStore.getState()
}

// ── Simulator ────────────────────────────────────────────────────────────────
function simulatedPulse() {
  const now = new Date()
  const hour = getIstHour()
  const minuteFrac = now.getMinutes() / 60
  // kWh consumed so far today (IST), from the fleet model plus a little jitter.
  const consumedToday = FLEET_HOURLY.slice(0, hour).reduce((a, b) => a + b, 0) + FLEET_HOURLY[hour] * minuteFrac
  const stress = FLEET_STRESS[hour] + (Math.random() - 0.5) * 6
  return {
    event: 'grid_pulse',
    total_kwh_now: consumedToday * (0.98 + Math.random() * 0.04),
    grid_stress_pct: Math.max(5, Math.min(99, stress)),
    active_anomalies: getStore().alerts.filter((a) => a.type === 'ANOMALY' && a.status !== 'resolved').length,
    peak_household_id: HOUSEHOLDS.reduce((best, _hh, i) => (getHourly(i, hour) > getHourly(best, hour) ? i : best), 0) + 1,
  }
}

function startSimulator() {
  if (_simInterval) return
  getStore().setDataSource('simulated')
  handleMessage(simulatedPulse())
  _simInterval = setInterval(() => {
    if (typeof document !== 'undefined' && document.hidden) return // no work while the tab is in the background
    const idx = Math.floor(Math.random() * HOUSEHOLDS.length)
    const base = getHourly(idx, getIstHour())
    const isAnomaly = Math.random() > 0.985
    handleMessage({
      event: 'reading',
      household_id: idx + 1,
      kwh: base * (isAnomaly ? 1.8 + Math.random() * 0.6 : 0.9 + Math.random() * 0.2),
      voltage: isAnomaly ? 244 + Math.random() * 8 : 230 + (Math.random() - 0.5) * 8,
      timestamp: new Date().toISOString(),
      is_anomaly: isAnomaly,
    })
    if (Math.random() > 0.6) handleMessage(simulatedPulse())
  }, SIM_TICK_MS)
}

function stopSimulator() {
  clearInterval(_simInterval)
  _simInterval = null
}

// ── Backend socket ───────────────────────────────────────────────────────────
function startPing() {
  clearInterval(_pingInterval)
  _pingInterval = setInterval(() => {
    if (_ws?.readyState === WebSocket.OPEN) _ws.send('ping')
  }, 20_000)
}

function scheduleReconnect() {
  clearTimeout(_reconnTimer)
  _reconnTimer = setTimeout(() => {
    if (_mounted && _subscribers > 0) connect()
  }, _backoff)
  _backoff = Math.min(_backoff * WS_RECONNECT.multiplier, WS_RECONNECT.maxDelay)
}

function connect() {
  if (_ws && (_ws.readyState === WebSocket.OPEN || _ws.readyState === WebSocket.CONNECTING)) return

  try {
    _ws = new WebSocket(WS_URL)

    _ws.onopen = () => {
      if (!_mounted) return
      _backoff = WS_RECONNECT.initialDelay
      stopSimulator()
      getStore().setDataSource('live')
      if (_everConnected) toast.success('Live feed reconnected')
      _everConnected = true
      startPing()
    }

    _ws.onmessage = (e) => {
      if (!_mounted) return
      try {
        handleMessage(JSON.parse(e.data))
      } catch {
        // Ignore malformed frames
      }
    }

    _ws.onclose = (ev) => {
      clearInterval(_pingInterval)
      if (!_mounted) return
      if (ev.code === 1000) return
      if (getStore().dataSource === 'live') {
        toast.warning('Live feed lost — switching to simulated data while reconnecting')
      }
      startSimulator()
      scheduleReconnect()
    }

    _ws.onerror = () => {
      // onclose fires after onerror — reconnect is handled there
      _ws?.close()
    }
  } catch {
    // e.g. ws:// blocked on an https page
    startSimulator()
    scheduleReconnect()
  }
}

function handleMessage(data) {
  const store = getStore()

  if (data.event === 'reading') {
    store.addLiveReading(data)
    if (data.is_anomaly) {
      const label = `HH-${String(data.household_id).padStart(2, '0')}`
      store.addNotification({
        type: 'ANOMALY', severity: 'critical', hh: label,
        message: `Anomaly: ${data.kwh?.toFixed(2)} kWh @ ${data.voltage?.toFixed(0)}V`,
      })
      store.prependAlert({
        household_id: data.household_id,
        type: 'ANOMALY', severity: 'critical',
        message: `Consumption spike: ${data.kwh?.toFixed(2)} kWh at ${data.voltage?.toFixed(0)}V`,
        hh: label,
      })
    }
  }

  if (data.event === 'grid_pulse') {
    const prevStress = store.gridPulse?.grid_stress_pct ?? 0
    store.setGridPulse(data)
    // Notify on the upward crossing only, not on every pulse while above the line.
    if (data.grid_stress_pct >= 90 && prevStress < 90) {
      store.addNotification({
        type: 'GRID', severity: 'critical', hh: 'ALL',
        message: `Grid at ${data.grid_stress_pct?.toFixed(0)}% capacity — critical load`,
      })
    }
  }

  if (data.event === 'snapshot') {
    if (data.grid_pulse) store.setGridPulse(data.grid_pulse)
    if (data.readings) {
      Object.values(data.readings).forEach((r) => store.addLiveReading(r))
    }
  }

  if (data.event === 'challenge_update') {
    store.addChallengeEvent(data)
    if (data.type === 'challenge_completed') {
      store.addNotification({
        type: 'CHALLENGE', severity: 'info', hh: data.winner || 'ALL',
        message: `🏆 ${data.message}`,
      })
      toast.success(data.message || 'Challenge completed!')
    }
  }
}

// ── React hook (just manages subscriber count) ───────────────────────────────
export function useLiveData() {
  useEffect(() => {
    _mounted = true
    _subscribers++

    if (_subscribers === 1) {
      // The backend socket is opt-in: without VITE_WS_URL the on-device simulator is the data engine.
      const connectTimer = WS_ENABLED ? setTimeout(connect, 400) : null
      // Don't leave the dashboard empty while the backend handshake is pending.
      const simTimer = setTimeout(() => {
        if (getStore().dataSource !== 'live') startSimulator()
      }, SIM_START_DELAY_MS)
      return () => {
        clearTimeout(connectTimer)
        clearTimeout(simTimer)
        _subscribers--
        if (_subscribers <= 0) {
          _mounted = false
          clearTimeout(_reconnTimer)
          clearInterval(_pingInterval)
          stopSimulator()
          _ws?.close(1000, 'Component unmounted')
          _ws = null
          _backoff = WS_RECONNECT.initialDelay
          _subscribers = 0
          getStore().setDataSource('connecting')
        }
      }
    }

    return () => {
      _subscribers = Math.max(0, _subscribers - 1)
    }
  }, [])
}
