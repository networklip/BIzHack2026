/**
 * GridPulse — Notification Center
 * Bell icon with unread badge + slide-in drawer with tabs.
 */
import { useRef, useEffect } from 'react'
import { useGridStore } from './store'
import { HOUSEHOLDS } from './data/households'

function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return `${Math.floor(diff)}s ago`
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

const SEVERITY_ICON = { critical: '🔴', warning: '⚠️', info: 'ℹ️' }
const SEVERITY_COLOR = { critical: '#ff4444', warning: '#ffaa00', info: '#00d4ff' }

export function NotificationBell() {
  const notifications = useGridStore(s => s.notifications)
  const notifDrawerOpen = useGridStore(s => s.notifDrawerOpen)
  const setNotifDrawerOpen = useGridStore(s => s.setNotifDrawerOpen)
  const unread = notifications.filter((n) => !n.read).length

  return (
    <>
      <button
        onClick={() => setNotifDrawerOpen(!notifDrawerOpen)}
        aria-label={`Notifications${unread > 0 ? ` (${unread} unread)` : ''}`}
        aria-expanded={notifDrawerOpen}
        style={{
          position: 'relative',
          background: notifDrawerOpen ? 'rgba(0,212,255,0.12)' : 'transparent',
          border: `1px solid ${notifDrawerOpen ? '#00d4ff' : 'rgba(0,212,255,0.2)'}`,
          borderRadius: 6,
          color: notifDrawerOpen ? '#00d4ff' : 'rgba(224,244,255,0.6)',
          cursor: 'pointer',
          padding: '5px 10px',
          fontSize: 16,
          lineHeight: 1,
          transition: 'all 0.2s',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
        }}
        title="Notifications"
      >
        🔔
        {unread > 0 && (
          <span style={{
            position: 'absolute',
            top: -4,
            right: -4,
            background: '#ff4444',
            color: '#fff',
            fontSize: 9,
            fontWeight: 700,
            width: 16,
            height: 16,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid #050a14',
            animation: 'notifPing 2s ease-in-out infinite',
          }}>{unread > 9 ? '9+' : unread}</span>
        )}
      </button>

      <NotificationDrawer />

      <style>{`
        @keyframes notifPing {
          0%,100%{transform:scale(1)} 50%{transform:scale(1.3)}
        }
      `}</style>
    </>
  )
}

function NotificationDrawer() {
  const notifications = useGridStore(s => s.notifications)
  const notifDrawerOpen = useGridStore(s => s.notifDrawerOpen)
  const setNotifDrawerOpen = useGridStore(s => s.setNotifDrawerOpen)
  const notifTab = useGridStore(s => s.notifTab)
  const setNotifTab = useGridStore(s => s.setNotifTab)
  const markAllRead = useGridStore(s => s.markAllRead)
  const dismissNotif = useGridStore(s => s.dismissNotif)
  const setPage = useGridStore(s => s.setPage)
  const openHousehold = useGridStore(s => s.openHousehold)
  const markRead = useGridStore(s => s.markRead)
  const clearNotifications = useGridStore(s => s.clearNotifications)

  const drawerRef = useRef()

  useEffect(() => {
    function handleClick(e) {
      if (notifDrawerOpen && drawerRef.current && !drawerRef.current.contains(e.target)) {
        setNotifDrawerOpen(false)
      }
    }
    function handleKey(e) {
      if (notifDrawerOpen && e.key === 'Escape') setNotifDrawerOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [notifDrawerOpen, setNotifDrawerOpen])

  const bg = 'rgba(5,10,20,0.97)'
  const border = 'rgba(0,212,255,0.2)'
  const textPrimary = '#e0f4ff'
  const textMuted = 'rgba(224,244,255,0.6)'
  const cardBg = 'rgba(255,255,255,0.04)'

  // Jump to the most specific place: the household if we know it, else the relevant page.
  function viewNotification(n) {
    markRead(n.id)
    const idx = HOUSEHOLDS.findIndex((h) => h.id === n.hh)
    if (idx >= 0 && n.type !== 'CHALLENGE') openHousehold(idx)
    else setPage(n.type === 'CHALLENGE' ? 'challenges' : n.severity === 'critical' ? 'stress' : 'analytics')
    setNotifDrawerOpen(false)
  }

  const filtered = notifications.filter((n) => {
    if (notifTab === 'all') return true
    if (notifTab === 'critical') return n.severity === 'critical'
    if (notifTab === 'warning') return n.severity === 'warning'
    if (notifTab === 'info') return n.severity === 'info'
    return true
  })

  if (!notifDrawerOpen) return null

  return (
    <div
      ref={drawerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
      style={{
        position: 'fixed',
        top: 52,
        right: 0,
        width: 'min(380px, 100vw)',
        height: 'calc(100vh - 52px)',
        background: bg,
        backdropFilter: 'blur(16px)',
        borderLeft: `1px solid ${border}`,
        zIndex: 500,
        display: 'flex',
        flexDirection: 'column',
        animation: 'slideInRight 0.25s ease-out',
        boxShadow: '-8px 0 32px rgba(2,10,20,0.5), 0 0 24px rgba(0,212,255,0.06)',
      }}
    >
      {/* Header */}
      <div style={{ padding: '14px 16px', borderBottom: `1px solid ${border}`, flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ fontFamily: 'Orbitron, monospace', fontSize: 12, fontWeight: 700, color: '#00d4ff', letterSpacing: 1 }}>
            🔔 NOTIFICATIONS
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={markAllRead} style={{
              background: 'transparent', border: '1px solid rgba(0,212,255,0.25)',
              color: '#00d4ff', fontSize: 10, padding: '4px 9px', borderRadius: 4, cursor: 'pointer',
              letterSpacing: 0.5,
            }}>MARK ALL READ</button>
            {notifications.length > 0 && (
              <button onClick={clearNotifications} style={{
                background: 'transparent', border: '1px solid rgba(255,68,68,0.3)',
                color: '#ff6b6b', fontSize: 10, padding: '4px 9px', borderRadius: 4, cursor: 'pointer',
                letterSpacing: 0.5,
              }}>CLEAR</button>
            )}
          </div>
        </div>
        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4 }}>
          {['all', 'critical', 'warning', 'info'].map((tab) => {
            const count = tab === 'all' ? notifications.length : notifications.filter((n) => n.severity === tab).length
            return (
            <button key={tab} onClick={() => setNotifTab(tab)} style={{
              background: notifTab === tab ? 'rgba(0,212,255,0.15)' : 'transparent',
              border: `1px solid ${notifTab === tab ? '#00d4ff' : 'rgba(0,212,255,0.1)'}`,
              color: notifTab === tab ? '#00d4ff' : textMuted,
              fontSize: 9, padding: '3px 8px', borderRadius: 3, cursor: 'pointer',
              textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600,
              transition: 'all 0.2s',
            }}>{tab} {count}</button>
          )})}
        </div>
      </div>

      {/* Notification list */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: textMuted }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
            <div style={{ fontSize: 12 }}>All clear — no notifications</div>
            <button onClick={() => { setPage('profile'); setNotifDrawerOpen(false) }} style={{ marginTop: 10, background: 'none', border: 'none', color: '#00d4ff', fontSize: 11, cursor: 'pointer', textDecoration: 'underline' }}>Notification settings</button>
          </div>
        ) : (
          filtered.map((n) => (
            <div key={n.id} style={{
              background: n.read ? cardBg : 'rgba(0,212,255,0.06)',
              border: `1px solid ${n.read ? border : SEVERITY_COLOR[n.severity] + '44'}`,
              borderRadius: 8,
              padding: '10px 12px',
              marginBottom: 6,
              transition: 'all 0.2s',
              cursor: 'default',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8, flex: 1, minWidth: 0 }}>
                  <span style={{ fontSize: 14, flexShrink: 0, marginTop: 1 }}>{SEVERITY_ICON[n.severity]}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 3 }}>
                      <span style={{
                        fontSize: 8, fontWeight: 700, letterSpacing: 0.8, padding: '1px 5px',
                        borderRadius: 3, background: SEVERITY_COLOR[n.severity] + '22',
                        color: SEVERITY_COLOR[n.severity], border: `1px solid ${SEVERITY_COLOR[n.severity]}44`,
                      }}>{n.type}</span>
                      <span style={{ fontSize: 9, color: textMuted, fontFamily: 'Orbitron, monospace' }}>{n.hh}</span>
                    </div>
                    <div style={{ fontSize: 11, color: textPrimary, lineHeight: 1.4,
                      overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                      {n.message}
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 6, alignItems: 'center' }}>
                      <span style={{ fontSize: 9, color: textMuted }}>{timeAgo(n.timestamp)}</span>
                      <button onClick={() => viewNotification(n)} style={{
                        background: 'transparent', border: `1px solid ${SEVERITY_COLOR[n.severity]}44`,
                        color: SEVERITY_COLOR[n.severity], fontSize: 8, padding: '2px 7px',
                        borderRadius: 3, cursor: 'pointer', letterSpacing: 0.5,
                      }}>VIEW →</button>
                    </div>
                  </div>
                </div>
                <button onClick={() => dismissNotif(n.id)} aria-label="Dismiss notification" style={{
                  background: 'transparent', border: 'none', color: textMuted,
                  cursor: 'pointer', fontSize: 14, padding: '0 2px', flexShrink: 0,
                  lineHeight: 1,
                }}>×</button>
              </div>
            </div>
          ))
        )}
      </div>

      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>
    </div>
  )
}
