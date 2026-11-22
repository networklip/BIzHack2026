/**
 * Shell overlays: keyboard shortcuts dialog and the notifications drawer.
 */
import { X, AlertTriangle, Info, Siren, CheckCheck, Trash2, House } from 'lucide-react'
import { useGridStore } from '../store'
import { HOUSEHOLDS } from '../data/households'
import { NAV_ITEMS } from './nav'
import { Dialog, Drawer, Button, EmptyState, cx } from '../components/ui'

const GENERAL = [
  ['Ctrl/⌘ K or /', 'Command palette'],
  ['?', 'This help'],
  ['C', 'Open or close the AI assistant'],
  ['D', 'Start or stop the guided tour'],
  ['L', 'Return the clock to live'],
  ['Space', 'Play or pause the 24-hour replay'],
  ['← →', 'Step the replay hour'],
  ['=', 'Profile & settings'],
  ['Esc', 'Close the open panel'],
]

export function ShortcutsDialog() {
  const open = useGridStore((s) => s.shortcutsOpen)
  const setOpen = useGridStore((s) => s.setShortcutsOpen)
  const rows = [...NAV_ITEMS.map((i) => [i.key, `Go to ${i.label}`]), ...GENERAL]
  return (
    <Dialog open={open} onClose={() => setOpen(false)} title="Keyboard shortcuts" footer={<Button onClick={() => setOpen(false)}>Close</Button>}>
      <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
        {rows.map(([k, label]) => (
          <div key={label} className="flex items-center justify-between gap-3">
            <dt className="text-sm text-muted">{label}</dt>
            <dd><kbd className="gp-badge tone-cyan">{k}</kbd></dd>
          </div>
        ))}
      </dl>
    </Dialog>
  )
}

const SEVERITY = { critical: { tone: 'critical', Icon: Siren }, warning: { tone: 'warn', Icon: AlertTriangle }, info: { tone: 'cyan', Icon: Info } }

function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return `${Math.floor(s / 86400)} d ago`
}

export function NotificationsDrawer() {
  const open = useGridStore((s) => s.notifDrawerOpen)
  const notifications = useGridStore((s) => s.notifications)
  const st = useGridStore.getState
  const close = () => st().setNotifDrawerOpen(false)
  return (
    <Drawer open={open} onClose={close} title="Notifications" closeIcon={X} closeLabel="Close notifications"
      footer={notifications.length > 0 && <>
        <Button variant="ghost" size="sm" icon={Trash2} onClick={() => st().clearNotifications()}>Clear all</Button>
        <Button size="sm" icon={CheckCheck} onClick={() => st().markAllRead()}>Mark all read</Button>
      </>}>
      {notifications.length === 0 ? (
        <EmptyState title="All caught up" message="Detector alerts and challenge updates appear here. Set which ones in Profile → Notifications." />
      ) : (
        <ul className="grid gap-2">
          {notifications.map((n) => {
            const { tone, Icon } = SEVERITY[n.severity] || SEVERITY.info
            const hhIdx = HOUSEHOLDS.findIndex((h) => h.id === n.hh)
            return (
              <li key={n.id} className={cx('gp-panel p-3 flex gap-3', `tone-${tone}`, !n.read && 'border-tone')}>
                <Icon size={18} aria-hidden="true" className="text-tone flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-ink">{n.message}</div>
                  <div className="gp-caption">{timeAgo(n.timestamp)}{!n.read && <span className="text-tone"> · new</span>}</div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {hhIdx >= 0 && <Button size="sm" variant="ghost" icon={House} onClick={() => { st().markRead(n.id); close(); st().openHousehold(n.hh) }}>Open {n.hh}</Button>}
                    {!n.read && <Button size="sm" variant="ghost" onClick={() => st().markRead(n.id)}>Mark read</Button>}
                    <Button size="sm" variant="ghost" onClick={() => st().dismissNotif(n.id)}>Dismiss</Button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Drawer>
  )
}
