/**
 * Grouped navigation: a left rail on desktop (labels ≥1280px, icons 720–1279px) and a
 * bottom bar with group sheets on phones.
 */
import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Zap, MoreHorizontal, UserCircle, PlayCircle, Search, Bell, Palette, X } from 'lucide-react'
import { useGridStore } from '../store'
import { pageToPath, pathToPage, isKnownPath, householdFromPath } from '../store/navigation'
import { NAV_GROUPS } from './nav'
import { Drawer, cx } from '../components/ui'

function useIsActive() {
  const location = useLocation()
  const myHousehold = useGridStore((s) => s.myHousehold)
  const currentPage = pathToPage(location.pathname)
  const known = isKnownPath(location.pathname)
  return (page) => {
    if (!known) return false
    if (page === 'household') return householdFromPath(location.pathname) === myHousehold
    if (page === 'households') return currentPage === 'households' || (currentPage === 'household' && householdFromPath(location.pathname) !== myHousehold)
    return currentPage === page
  }
}

function useHref() {
  const myHousehold = useGridStore((s) => s.myHousehold)
  return (page) => pageToPath(page, { household: myHousehold })
}

export function Wordmark({ compact }) {
  return (
    <NavLink to="/" className="flex items-center gap-2 h-11 px-3 text-cyan" aria-label="GridPulse home">
      <Zap size={20} aria-hidden="true" />
      {!compact && <span className="font-display font-bold tracking-[0.12em] text-sm text-ink">GRIDPULSE</span>}
    </NavLink>
  )
}

export function Rail({ compact }) {
  const isActive = useIsActive()
  const href = useHref()
  return (
    <nav aria-label="Main" className={cx('fixed left-0 top-0 bottom-0 z-40 flex flex-col border-r border-line bg-void', compact ? 'w-16 items-center' : 'w-[var(--gp-rail-w)]')}>
      <Wordmark compact={compact} />
      <div className="flex-1 overflow-y-auto py-2 w-full">
        {NAV_GROUPS.map((g) => (
          <div key={g.id} className="mb-3">
            {!compact && g.items.length > 1 && <div className="gp-label px-4 py-1.5 text-dim">{g.label}</div>}
            <ul className="grid gap-0.5 px-2">
              {g.items.map((item) => {
                const active = isActive(item.page)
                const Icon = item.icon
                return (
                  <li key={item.page}>
                    <NavLink
                      to={href(item.page)}
                      aria-current={active ? 'page' : undefined}
                      aria-label={compact ? item.label : undefined}
                      title={compact ? `${item.label} (${item.key})` : undefined}
                      className={cx(
                        'flex items-center gap-3 rounded-md min-h-[40px] transition-colors',
                        compact ? 'justify-center w-11 mx-auto' : 'px-3',
                        active ? 'bg-cyan/15 text-cyan' : 'text-muted hover:text-ink hover:bg-cyan/5',
                      )}
                    >
                      <Icon size={18} aria-hidden="true" />
                      {!compact && <span className="text-sm font-medium flex-1">{item.label}</span>}
                      {!compact && <kbd className="text-xs text-dim" aria-hidden="true">{item.key}</kbd>}
                    </NavLink>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
      {!compact && <p className="gp-caption px-4 pb-4">Simulated fleet of 15 meters · not real customer data</p>}
    </nav>
  )
}

export function BottomNav() {
  const isActive = useIsActive()
  const href = useHref()
  const [sheet, setSheet] = useState(null)
  const unread = useGridStore((st) => st.notifications.filter((n) => !n.read).length)
  const s = useGridStore.getState
  const group = NAV_GROUPS.find((g) => g.id === sheet)
  const more = [
    { label: 'Search & commands', icon: Search, run: () => s().setCommandPaletteOpen(true) },
    { label: 'Notifications', description: unread ? `${unread} unread` : undefined, icon: Bell, run: () => s().setNotifDrawerOpen(true) },
    { label: 'Take the tour', icon: PlayCircle, run: () => s().toggleDemoMode() },
    ...(import.meta.env.DEV ? [{ label: 'Styleguide', icon: Palette, to: '/styleguide' }] : []),
    { label: 'Profile & settings', icon: UserCircle, to: '/profile' },
  ]
  const tabs = [...NAV_GROUPS.map((g) => ({ ...g, active: g.items.some((i) => isActive(i.page)) })), { id: 'more', label: 'More', icon: MoreHorizontal, items: [] }]

  return (
    <>
      <nav aria-label="Main" className="fixed bottom-0 left-0 right-0 z-40 h-14 border-t border-line bg-void grid grid-cols-5" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {tabs.map((g) => {
          const Icon = g.icon
          const single = g.items.length === 1
          const cls = cx('flex flex-col items-center justify-center gap-0.5 text-xs min-h-[44px]', g.active ? 'text-cyan' : 'text-muted')
          return single ? (
            <NavLink key={g.id} to={href(g.items[0].page)} className={cls} aria-current={g.active ? 'page' : undefined}>
              <Icon size={20} aria-hidden="true" />{g.label}
            </NavLink>
          ) : (
            <button key={g.id} type="button" className={cls} aria-haspopup="dialog" aria-expanded={sheet === g.id} onClick={() => setSheet(g.id)}>
              <span className="relative">
                <Icon size={20} aria-hidden="true" />
                {g.id === 'more' && unread > 0 && <span aria-hidden="true" className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-critical" />}
              </span>
              {g.label}{g.id === 'more' && unread > 0 && <span className="sr-only">, {unread} unread notifications</span>}
            </button>
          )
        })}
      </nav>
      <Drawer open={Boolean(sheet)} onClose={() => setSheet(null)} side="bottom" title={sheet === 'more' ? 'More' : group?.label} closeIcon={X}>
        <ul className="grid gap-1">
          {(sheet === 'more' ? more : group?.items || []).map((item) => {
            const Icon = item.icon
            const inner = (
              <>
                <Icon size={20} aria-hidden="true" className="text-cyan" />
                <span className="flex-1 text-left">
                  <span className="block text-base text-ink">{item.label}</span>
                  {item.description && <span className="block gp-caption">{item.description}</span>}
                </span>
              </>
            )
            const cls = 'flex items-center gap-3 w-full min-h-[52px] px-3 rounded-md hover:bg-cyan/5'
            return (
              <li key={item.label}>
                {item.page || item.to ? (
                  <NavLink to={item.to || href(item.page)} className={cls} onClick={() => setSheet(null)}>{inner}</NavLink>
                ) : (
                  <button type="button" className={cls} onClick={() => { setSheet(null); item.run() }}>{inner}</button>
                )}
              </li>
            )
          })}
        </ul>
      </Drawer>
    </>
  )
}
