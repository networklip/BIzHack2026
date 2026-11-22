/**
 * Alerts and notifications.
 *
 * Alert lifecycle: detectors call `raiseAlert` with a `key` (household + type). An open alert
 * with the same key is updated instead of duplicated. `clearCondition(key)` auto-resolves it
 * when readings return to band. Resolved alerts age out after RESOLVED_TTL_MS, and at most
 * MAX_OPEN_CRITICAL alerts are critical at once (further ones are downgraded to warnings),
 * so the briefing can reach its calm state. Display times derive from `createdAt`.
 */
import { playAlertChime } from '../utils/sound'

export const RESOLVED_TTL_MS = 30 * 60 * 1000
export const MAX_ALERTS = 60
export const MAX_OPEN_CRITICAL = 3

const SEVERITY_SETTING = { critical: 'critical', warning: 'warnings', info: 'info' }

export const newId = (prefix) => `${prefix}-${globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`

/** Normalise any alert-like object (including ones persisted by older versions). */
export function makeAlert(alert) {
  const createdAt = alert.createdAt ?? new Date().toISOString()
  return {
    id: alert.id != null ? String(alert.id) : newId('A'),
    key: alert.key ?? `${alert.hh ?? 'ALL'}:${alert.type ?? 'ANOMALY'}`,
    hh: alert.hh ?? 'ALL',
    type: alert.type ?? 'ANOMALY',
    severity: alert.severity ?? 'warning',
    message: alert.message ?? '',
    detail: alert.detail ?? null,
    status: alert.status ?? 'open',
    source: alert.source ?? 'detector',
    createdAt,
    lastSeenAt: alert.lastSeenAt ?? createdAt,
    acknowledgedBy: alert.acknowledgedBy ?? null,
    acknowledgedAt: alert.acknowledgedAt ?? null,
    resolvedBy: alert.resolvedBy ?? null,
    resolvedAt: alert.resolvedAt ?? null,
  }
}

/** "14:32" in IST, from the alert's own timestamp. */
export function alertTime(alert) {
  const d = new Date(alert.createdAt)
  return Number.isFinite(d.getTime()) ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }) : '--:--'
}

export const isOpen = (a) => a.status !== 'resolved'
export const activeAlertCount = (alerts) => alerts.filter(isOpen).length

function capCriticals(alerts) {
  let critical = 0
  return alerts.map((a) => {
    if (!isOpen(a) || a.severity !== 'critical') return a
    critical++
    return critical > MAX_OPEN_CRITICAL ? { ...a, severity: 'warning', detail: `${a.detail ? `${a.detail} · ` : ''}downgraded: ${MAX_OPEN_CRITICAL} criticals already open` } : a
  })
}

/** Age out old resolved alerts and keep the list bounded (newest first). */
export function pruneAlertList(alerts, nowMs = Date.now()) {
  return alerts
    .filter((a) => !(a.status === 'resolved' && nowMs - Date.parse(a.resolvedAt || a.createdAt) > RESOLVED_TTL_MS))
    .slice(0, MAX_ALERTS)
}

const stamp = (s, alerts) => ({ alerts, kpis: { ...s.kpis, active_alerts: activeAlertCount(alerts) } })

export const createAlertSlice = (set, get) => ({
  alerts: [],

  /** Raise (or refresh) an alert. Returns the alert id and whether it is new. */
  raiseAlert: (input) => {
    let result = null
    set((s) => {
      const now = new Date().toISOString()
      const key = input.key ?? `${input.hh}:${input.type}`
      const existing = s.alerts.find((a) => a.key === key && isOpen(a))
      let alerts
      if (existing) {
        const severity = existing.severity === 'critical' || input.severity !== 'critical' ? existing.severity : 'critical'
        alerts = s.alerts.map((a) => (a === existing ? { ...a, message: input.message ?? a.message, detail: input.detail ?? a.detail, severity, lastSeenAt: now } : a))
        result = { id: existing.id, isNew: false }
      } else {
        const alert = makeAlert({ ...input, key, createdAt: input.createdAt ?? now })
        alerts = [alert, ...s.alerts]
        result = { id: alert.id, isNew: true }
      }
      return stamp(s, capCriticals(pruneAlertList(alerts)))
    })
    return result
  },

  /** Readings are back in band: auto-resolve the open alert for this key, if any. */
  clearCondition: (key, note = 'auto') =>
    set((s) => {
      if (!s.alerts.some((a) => a.key === key && isOpen(a))) return {}
      const now = new Date().toISOString()
      const alerts = s.alerts.map((a) => (a.key === key && isOpen(a) ? { ...a, status: 'resolved', resolvedBy: note, resolvedAt: now } : a))
      return stamp(s, capCriticals(alerts))
    }),

  pruneAlerts: () => set((s) => stamp(s, pruneAlertList(s.alerts))),

  sanitizeAlerts: () =>
    set((s) => {
      const source = Array.isArray(s.alerts) ? s.alerts : []
      const seen = new Set()
      const alerts = source.filter((a) => a && typeof a === 'object').map(makeAlert).filter((a) => !seen.has(a.id) && seen.add(a.id))
      return stamp(s, capCriticals(pruneAlertList(alerts)))
    }),

  acknowledgeAlert: (id, actor = 'operator') =>
    set((s) => {
      const now = new Date().toISOString()
      return stamp(s, s.alerts.map((a) => (a.id === id && a.status === 'open' ? { ...a, status: 'acknowledged', acknowledgedBy: actor, acknowledgedAt: now } : a)))
    }),
  resolveAlert: (id, actor = 'operator') =>
    set((s) => {
      const now = new Date().toISOString()
      return stamp(s, capCriticals(s.alerts.map((a) => (a.id === id && a.status !== 'resolved' ? { ...a, status: 'resolved', resolvedBy: actor, resolvedAt: now } : a))))
    }),
  /** Undo for acknowledge / resolve: restore the alert's previous state exactly. */
  restoreAlert: (snapshot) =>
    set((s) => stamp(s, capCriticals(s.alerts.map((a) => (a.id === snapshot.id ? { ...snapshot } : a))))),
  reopenAlert: (id) =>
    set((s) => stamp(s, capCriticals(s.alerts.map((a) => (a.id === id && a.status === 'resolved' ? { ...a, status: 'open', resolvedBy: null, resolvedAt: null } : a))))),
  acknowledgeAllOpen: (actor = 'operator') =>
    set((s) => {
      const now = new Date().toISOString()
      return stamp(s, s.alerts.map((a) => (a.status === 'open' ? { ...a, status: 'acknowledged', acknowledgedBy: actor, acknowledgedAt: now } : a)))
    }),
  getActiveAlertsCount: () => activeAlertCount(get().alerts),

  // Notifications — ids are UUIDs so they never collide with persisted ones after a reload.
  notifications: [],
  addNotification: (notif) => {
    const prefs = get().settings?.notifications || {}
    if (prefs.enabled === false) return
    const severityKey = SEVERITY_SETTING[notif.severity]
    if (severityKey && prefs[severityKey] === false) return
    set((s) => ({ notifications: [{ ...notif, id: newId('N'), timestamp: new Date().toISOString(), read: false }, ...s.notifications.slice(0, 49)] }))
    if (notif.severity === 'critical' && prefs.sound) playAlertChime()
  },
  markRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
  clearNotifications: () => set({ notifications: [] }),
  markAllRead: () => set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
  dismissNotif: (id) => set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),
  getUnreadCount: () => get().notifications.filter((n) => !n.read).length,
})
