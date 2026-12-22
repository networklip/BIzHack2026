/**
 * One "now" for the whole app.
 *
 * Simulation time `T` is an absolute IST hour index: T = dayNumber * 24 + hour + minutes/60,
 * where dayNumber counts IST calendar days since 1970-01-01. Integer hours of T index the
 * fleet's hourly data; the fractional part is how far into the current hour we are.
 *
 * Live mode reads the wall clock. Replay mode points at an hour in the last 24 hours —
 * an hour later in the day than now means yesterday — so replay never shows the future.
 */
export const IST_OFFSET_MS = 5.5 * 3600 * 1000
export const MS_PER_HOUR = 3600 * 1000

/** Absolute IST hour index for a wall-clock instant. */
export function msToT(ms) {
  return (ms + IST_OFFSET_MS) / MS_PER_HOUR
}

/** Wall-clock instant for an IST hour index. */
export function tToMs(T) {
  return T * MS_PER_HOUR - IST_OFFSET_MS
}

export function splitT(T) {
  const hourIndex = Math.floor(T)
  const day = Math.floor(hourIndex / 24)
  const hour = hourIndex - day * 24
  return { day, hour, hourIndex, frac: T - hourIndex, minute: Math.floor((T - hourIndex) * 60) }
}

export const dayOf = (T) => Math.floor(T / 24)

/**
 * T held to the start of its minute. Hourly charts take this instead of T, so they redraw once
 * a minute rather than on every two-second tick.
 */
export const minuteT = (T) => Math.floor(T * 60) / 60

/** Day of week with Monday = 0. Day 0 (1970-01-01) was a Thursday. */
export function dayOfWeek(day) {
  return ((day + 3) % 7 + 7) % 7
}

export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Current hour in IST (0–23). */
export function istHour(ms = Date.now()) {
  return splitT(msToT(ms)).hour
}

/**
 * The time every page should display.
 * live → now. replay → `replayHour` today if it has started (its half-hour mark, or now if
 * that's still ahead), otherwise the same hour yesterday.
 */
export function viewTime({ mode = 'live', replayHour = 0, nowMs = Date.now() } = {}) {
  const nowT = msToT(nowMs)
  if (mode !== 'replay') return nowT
  const { day, hour } = splitT(nowT)
  const h = ((Math.round(replayHour) % 24) + 24) % 24
  const targetDay = h > hour ? day - 1 : day
  return Math.min(nowT, targetDay * 24 + h + 0.5)
}

export const pad2 = (n) => String(n).padStart(2, '0')

/** "14:05" for an IST hour index. */
export function formatClock(T) {
  const { hour, minute } = splitT(T)
  return `${pad2(hour)}:${pad2(minute)}`
}

/** "Today 14:05", "Yesterday 21:30" relative to `nowT`. */
export function formatRelative(T, nowT) {
  const diff = dayOf(nowT) - dayOf(T)
  const prefix = diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : `${diff} days ago`
  return `${prefix} ${formatClock(T)}`
}

export function formatHourLabel(h) {
  return `${pad2(((h % 24) + 24) % 24)}:00`
}

/** IST calendar date of a day number, for display. */
export function dayToDate(day) {
  return new Date(day * 24 * MS_PER_HOUR)
}

/** Day number of the first day of the IST calendar month containing `day`. */
export function monthStartDay(day) {
  const d = dayToDate(day)
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / (24 * MS_PER_HOUR))
}

export function daysInMonth(day) {
  const d = dayToDate(day)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
}
