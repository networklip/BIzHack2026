/**
 * React access to the one shared clock. Every page that shows time-dependent data calls
 * useViewTime() and passes `T` (and `scenarios`) to the selectors, so live and replay
 * behave identically everywhere.
 */
import { useGridStore } from '../store'
import { viewTime, msToT, formatClock, formatRelative, splitT } from './clock'

const EMPTY = []

export function useScenarios() {
  return useGridStore((s) => s.scenarios) || EMPTY
}

/**
 * { T, nowT, isLive, hour, label } — `T` is the time the page should display (now, or the
 * replay point), `nowT` is always now. Re-renders on every engine tick.
 */
export function useViewTime() {
  const clockMs = useGridStore((s) => s.clockMs)
  const mode = useGridStore((s) => s.timelineMode)
  const replayHour = useGridStore((s) => s.filters.hour)
  const nowT = msToT(clockMs)
  const T = viewTime({ mode, replayHour, nowMs: clockMs })
  const isLive = mode !== 'replay'
  return {
    T,
    nowT,
    isLive,
    hour: splitT(T).hour,
    label: isLive ? `${formatClock(nowT)} IST` : formatRelative(T, nowT),
  }
}

/** Fleet index of the viewer's own household. */
export function useMyIndex() {
  const id = useGridStore((s) => s.myHousehold)
  const idx = Number.parseInt(String(id).slice(3), 10) - 1
  return Number.isFinite(idx) && idx >= 0 && idx < 15 ? idx : 5
}
