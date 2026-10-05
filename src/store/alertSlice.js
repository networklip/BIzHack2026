import { playAlertChime } from '../utils/sound'

let _notifId = 100
let _alertSeq = 0

const SEVERITY_SETTING = { critical: 'critical', warning: 'warnings', info: 'info' }

function makeNotif(type, severity, hh, message) {
  return { id: ++_notifId, type, severity, hh, message, timestamp: new Date().toISOString(), read: false }
}

export function makeAlert(alert) {
  return {
    id: alert.id ?? `A-${Date.now().toString(36)}-${++_alertSeq}`,
    household_id: alert.household_id ?? null,
    type: alert.type ?? 'ANOMALY',
    severity: alert.severity ?? 'warning',
    message: alert.message ?? '',
    time: alert.time ?? new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    hh: alert.hh ?? (alert.household_id ? `HH-${String(alert.household_id).padStart(2, '0')}` : 'ALL'),
    status: alert.status ?? 'open',
    acknowledgedBy: alert.acknowledgedBy ?? null,
    acknowledgedAt: alert.acknowledgedAt ?? null,
    resolvedBy: alert.resolvedBy ?? null,
    resolvedAt: alert.resolvedAt ?? null,
    createdAt: alert.createdAt ?? new Date().toISOString(),
  }
}

export function activeAlertCount(alerts) {
  return alerts.filter((a) => a.status !== 'resolved').length
}

export const createAlertSlice = (set, get) => ({
  // Alerts
  alerts: [
    makeAlert({ id:1, household_id:13, type:'ANOMALY',    severity:'critical', message:'Voltage spike: 248V',        time:'14:32', hh:'HH-13', status:'open' }),
    makeAlert({ id:2, household_id:9,  type:'PEAK',       severity:'warning',  message:'Peak load: 12.1 kWh',        time:'14:15', hh:'HH-09', status:'open' }),
    makeAlert({ id:3, household_id:3,  type:'ANOMALY',    severity:'warning',  message:'Power factor drop: 0.71',    time:'13:58', hh:'HH-03', status:'open' }),
    makeAlert({ id:4, household_id:6,  type:'BILLING',    severity:'info',     message:'Bill +18% vs last month',    time:'13:30', hh:'HH-06', status:'open' }),
    makeAlert({ id:5, household_id:15, type:'ANOMALY',    severity:'critical', message:'Reactive surge: 4.2 kVAR',   time:'12:45', hh:'HH-15', status:'open' }),
    makeAlert({ id:6, household_id:11, type:'EFFICIENCY', severity:'warning',  message:'Efficiency: 51→42',          time:'12:00', hh:'HH-11', status:'open' }),
    makeAlert({ id:7, household_id:5,  type:'PEAK',       severity:'info',     message:'Peak forecast: 18:00–20:00', time:'11:30', hh:'HH-05', status:'open' }),
  ],
  prependAlert: (alert) =>
    set((s) => {
      const nextAlerts = [makeAlert(alert), ...s.alerts.slice(0, 49)]
      return { alerts: nextAlerts, kpis: { ...s.kpis, active_alerts: activeAlertCount(nextAlerts) } }
    }),
  sanitizeAlerts: () =>
    set((s) => {
      const sourceAlerts = Array.isArray(s.alerts) ? s.alerts : []
      const nextAlerts = sourceAlerts
        .filter((a) => a && typeof a === 'object')
        .map((a) => makeAlert(a))
        .slice(0, 50)
      return { alerts: nextAlerts, kpis: { ...s.kpis, active_alerts: activeAlertCount(nextAlerts) } }
    }),
  acknowledgeAlert: (id, actor = 'operator') =>
    set((s) => {
      const now = new Date().toISOString()
      const nextAlerts = s.alerts.map((a) =>
        a.id === id && a.status === 'open'
          ? { ...a, status: 'acknowledged', acknowledgedBy: actor, acknowledgedAt: now }
          : a
      )
      return { alerts: nextAlerts, kpis: { ...s.kpis, active_alerts: activeAlertCount(nextAlerts) } }
    }),
  resolveAlert: (id, actor = 'operator') =>
    set((s) => {
      const now = new Date().toISOString()
      const nextAlerts = s.alerts.map((a) =>
        a.id === id && a.status !== 'resolved'
          ? { ...a, status: 'resolved', resolvedBy: actor, resolvedAt: now }
          : a
      )
      return { alerts: nextAlerts, kpis: { ...s.kpis, active_alerts: activeAlertCount(nextAlerts) } }
    }),
  reopenAlert: (id) =>
    set((s) => {
      const nextAlerts = s.alerts.map((a) =>
        a.id === id && a.status === 'resolved'
          ? { ...a, status: 'open', resolvedBy: null, resolvedAt: null }
          : a
      )
      return { alerts: nextAlerts, kpis: { ...s.kpis, active_alerts: activeAlertCount(nextAlerts) } }
    }),
  acknowledgeAllOpen: (actor = 'operator') =>
    set((s) => {
      const now = new Date().toISOString()
      const nextAlerts = s.alerts.map((a) =>
        a.status === 'open' ? { ...a, status: 'acknowledged', acknowledgedBy: actor, acknowledgedAt: now } : a
      )
      return { alerts: nextAlerts, kpis: { ...s.kpis, active_alerts: activeAlertCount(nextAlerts) } }
    }),
  getActiveAlertsCount: () => activeAlertCount(get().alerts),

  // Notifications
  notifications: [
    makeNotif('ANOMALY',    'critical', 'HH-13', 'Voltage spike detected: 248V at Heavy Forge Ltd'),
    makeNotif('PEAK',       'warning',  'HH-09', 'City Mall peak load exceeded: 12.1 kWh'),
    makeNotif('EFFICIENCY', 'info',     'HH-07', 'Reddy Bungalow efficiency improved 8 points'),
    makeNotif('BILLING',    'warning',  'HH-06', 'Kumar Family on track to exceed budget by ₹800'),
    makeNotif('PEAK',       'info',     'ALL',   'High demand predicted 8pm — North Zone'),
  ],
  // Honours Profile → Notifications: master switch, per-severity filters and the critical chime.
  addNotification: (notif) => {
    const prefs = get().settings?.notifications || {}
    if (prefs.enabled === false) return
    const severityKey = SEVERITY_SETTING[notif.severity]
    if (severityKey && prefs[severityKey] === false) return
    set((s) => ({ notifications: [{ ...notif, id: ++_notifId, timestamp: new Date().toISOString(), read: false }, ...s.notifications.slice(0, 49)] }))
    if (notif.severity === 'critical' && prefs.sound) playAlertChime()
  },
  markRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
  clearNotifications: () => set({ notifications: [] }),
  markAllRead: () => set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
  dismissNotif: (id) => set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) })),
  getUnreadCount: () => get().notifications.filter((n) => !n.read).length,
})