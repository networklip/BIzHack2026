/**
 * GridPulse — live data driver.
 *
 * The on-device engine (src/sim/engine.js) is the data source: it samples every meter from
 * the fleet model each tick, so every page reads one consistent world. A backend WebSocket
 * is strictly opt-in via VITE_WS_URL; while it is connected its `reading` frames feed the
 * same store fields and the engine only keeps the clock and totals moving.
 */
import { useEffect } from 'react'
import { useGridStore } from '../store'
import { WS_RECONNECT } from '../constants'
import { tick, TICK_MS } from '../sim/engine'
import { toast } from './useToast'

const WS_URL = import.meta.env?.VITE_WS_URL || ''

let timer = null
let ws = null
let backoff = WS_RECONNECT.initialDelay
let reconnectTimer = null
let subscribers = 0
let pruneCounter = 0

const store = () => useGridStore.getState()

function runTick() {
  if (typeof document !== 'undefined' && document.hidden) return // no work in a background tab
  const s = store()
  const out = tick(Date.now(), s.scenarios)
  s.applyTick(out, { replaceReadings: s.dataSource !== 'live' })
  for (const a of out.raise) {
    const res = s.raiseAlert(a)
    if (res?.isNew) s.addNotification({ type: a.type, severity: a.severity, hh: a.hh, message: `${a.hh} — ${a.message}` })
  }
  for (const key of out.clear) s.clearCondition(key)
  if (out.first) {
    // Detector alerts left open from a previous session: resolve the ones whose condition
    // isn't flagged now. A scenario still running is re-detected within two ticks.
    for (const a of useGridStore.getState().alerts) {
      if (a.status !== 'resolved' && a.source === 'detector' && !out.active.has(a.key) && ['ANOMALY', 'OUTAGE', 'GRID'].includes(a.type)) s.clearCondition(a.key, 'auto')
    }
  }
  if (pruneCounter++ % 30 === 0) { s.pruneAlerts(); s.checkBudgets() }
}

function start() {
  if (timer) return
  if (store().dataSource !== 'live') store().setDataSource('simulated')
  runTick()
  timer = setInterval(runTick, TICK_MS)
}

function stop() {
  clearInterval(timer)
  timer = null
}

function connect() {
  if (!WS_URL || (ws && ws.readyState <= 1)) return
  try {
    ws = new WebSocket(WS_URL)
  } catch {
    return
  }
  ws.onopen = () => {
    backoff = WS_RECONNECT.initialDelay
    store().setDataSource('live')
    toast.success('Live meter feed connected')
  }
  ws.onmessage = (e) => {
    try {
      const data = JSON.parse(e.data)
      if (data.event === 'reading' && data.household_id) store().addLiveReading(data)
    } catch { /* ignore malformed frames */ }
  }
  ws.onclose = (ev) => {
    if (store().dataSource === 'live') {
      store().setDataSource('simulated')
      toast.warning('Live feed lost — showing the on-device simulation while reconnecting')
    }
    if (ev.code !== 1000 && subscribers > 0) {
      clearTimeout(reconnectTimer)
      reconnectTimer = setTimeout(connect, backoff)
      backoff = Math.min(backoff * WS_RECONNECT.multiplier, WS_RECONNECT.maxDelay)
    }
  }
  ws.onerror = () => ws?.close()
}

export function useLiveData() {
  useEffect(() => {
    subscribers++
    if (subscribers === 1) {
      start()
      connect()
      const onVisible = () => { if (!document.hidden) runTick() }
      document.addEventListener('visibilitychange', onVisible)
      return () => {
        document.removeEventListener('visibilitychange', onVisible)
        subscribers--
        stop()
        clearTimeout(reconnectTimer)
        ws?.close(1000)
        ws = null
      }
    }
    return () => { subscribers = Math.max(0, subscribers - 1) }
  }, [])
}
