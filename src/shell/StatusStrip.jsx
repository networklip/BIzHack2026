/**
 * The 44px status strip that replaces the old briefing + timeline: data source, grid stress,
 * open alerts, the shared clock (live / replay with a scrubber that expands on click), and
 * the chat, notifications, search and profile controls. Nothing floats over page content.
 */
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Radio, History, Play, Pause, ChevronLeft, ChevronRight, MessageSquare, Bell, Search, UserCircle, Siren, AlertTriangle, X, PlayCircle, Keyboard, Settings, Palette, CloudLightning } from 'lucide-react'
import { useGridStore } from '../store'
import { useViewTime } from '../sim/useSim'
import { stressBand } from '../sim/status'
import { stressAt } from '../sim/selectors'
import { formatRelative, formatClock, msToT } from '../sim/clock'
import { SCENARIO_TYPES, activeScenarios } from '../sim/scenarios'
import { HOUSEHOLDS } from '../data/households'
import { isOpen } from '../store/alertSlice'
import { PAGE_META } from './nav'
import { Badge, IconButton, Button, Select, cx, toast } from '../components/ui'

/** Close a popover on outside click or Escape, returning focus to its trigger. */
function useDismiss(open, close, refs) {
  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => { if (!refs.some((r) => r.current?.contains(e.target))) close(false) }
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(true) } }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open, close, refs])
}

function Popover({ open, children, align = 'left', label, popRef, className }) {
  if (!open) return null
  return (
    <div ref={popRef} role="dialog" aria-label={label} className={cx('absolute top-full mt-2 z-50 gp-panel gp-panel-pad bg-raised shadow-[0_12px_32px_rgb(0_0_0/0.5)]', align === 'right' ? 'right-0' : 'left-0', className)}>
      {children}
    </div>
  )
}

export function ClockControl({ compact }) {
  const { T, nowT, isLive, hour } = useViewTime()
  const currentPage = useGridStore((s) => s.currentPage)
  const playing = useGridStore((s) => s.timelinePlaying)
  const appliesHere = PAGE_META[currentPage]?.clock !== false
  const [open, setOpen] = useState(false)
  const btn = useRef(null)
  const pop = useRef(null)
  const s = useGridStore.getState
  const close = (refocus) => { setOpen(false); if (refocus) btn.current?.focus() }
  useDismiss(open, close, [btn, pop])

  const label = isLive ? 'Live' : formatRelative(T, nowT)
  return (
    <div className="relative">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        className={cx('gp-btn gp-btn-ghost gp-btn-sm', isLive ? 'tone-good' : 'tone-cyan')}
        title={isLive ? 'Live — click to replay the last 24 hours' : 'Replaying — click to change the hour or return to live'}
      >
        {isLive ? <Radio size={16} aria-hidden="true" className="text-good" /> : <History size={16} aria-hidden="true" className="text-cyan" />}
        <span className={isLive ? 'text-good' : 'text-cyan'}>{isLive ? 'Live' : 'Replay'}</span>
        {!compact && <span className="gp-num text-ink">{isLive ? formatClock(nowT) : label}</span>}
      </button>
      <Popover open={open} popRef={pop} label="Timeline" className="w-[min(360px,calc(100vw-24px))]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div role="group" aria-label="Clock mode" className="flex gap-2">
            <button type="button" aria-pressed={isLive} className="gp-chip tone-good" onClick={() => s().setTimelineMode('live')}><Radio size={14} aria-hidden="true" />Live</button>
            <button type="button" aria-pressed={!isLive} className="gp-chip" onClick={() => s().setTimelineMode('replay')}><History size={14} aria-hidden="true" />Replay</button>
          </div>
          <div className="flex gap-1">
            <IconButton icon={ChevronLeft} label="One hour earlier" onClick={() => { s().setTimelineMode('replay'); s().setTimelineHour(hour - 1) }} />
            <IconButton icon={playing ? Pause : Play} label={playing ? 'Pause replay' : 'Play the last 24 hours'} onClick={() => s().toggleTimelinePlaying()} />
            <IconButton icon={ChevronRight} label="One hour later" onClick={() => { s().setTimelineMode('replay'); s().setTimelineHour(hour + 1) }} />
          </div>
        </div>
        <label htmlFor="gp-replay-hour" className="flex justify-between text-sm text-muted mb-1">
          <span>Hour</span><span className="gp-num text-cyan">{label}</span>
        </label>
        <input id="gp-replay-hour" type="range" min={0} max={23} step={1} value={hour} className="gp-range"
          aria-valuetext={label}
          onChange={(e) => { s().setTimelineMode('replay'); s().setTimelineHour(e.target.value) }} />
        <p className="gp-caption mt-2">
          Replay walks back through the last 24 hours — hours later than now are yesterday’s. Nothing after now is ever shown as observed.
          {!appliesHere && <span className="block text-warn mt-1">This page isn’t time-based; replay applies to Home, Grid and Insights.</span>}
        </p>
      </Popover>
    </div>
  )
}

function StressReadout({ compact }) {
  const live = useGridStore((s) => s.gridPulse?.stress)
  const scenarios = useGridStore((s) => s.scenarios)
  const { T, isLive } = useViewTime()
  const value = isLive ? live : stressAt(T, scenarios)
  if (value == null) return null
  const band = stressBand(value)
  return (
    <Link to="/grid/stress" className={cx('flex items-center gap-2 rounded px-2 min-h-[var(--gp-control-h)] hover:bg-cyan/5', `tone-${band.tone}`)} title={`Grid stress ${Math.round(value)}% — ${band.label}`}>
      {!compact && <span className="gp-label">Stress</span>}
      <span className="gp-num text-tone text-sm">{Math.round(Math.min(value, 100))}%</span>
      {!compact && <span className="text-xs text-tone">{band.label}</span>}
    </Link>
  )
}

function AlertsReadout({ compact }) {
  const alerts = useGridStore((s) => s.alerts)
  const open = alerts.filter(isOpen)
  const critical = open.filter((a) => a.severity === 'critical').length
  const tone = critical ? 'critical' : open.length ? 'warn' : 'good'
  return (
    <Link to="/grid/stress?alerts=open#alerts" className={cx('flex items-center gap-2 rounded px-2 min-h-[var(--gp-control-h)] hover:bg-cyan/5', `tone-${tone}`)} aria-label={`${open.length} open alerts, ${critical} critical`}>
      <Siren size={16} aria-hidden="true" className="text-tone" />
      <span className="gp-num text-tone text-sm">{open.length}</span>
      {!compact && <span className="text-xs text-muted">{critical ? `${critical} critical` : 'open alerts'}</span>}
    </Link>
  )
}

function DataSourceBadge() {
  const source = useGridStore((s) => s.dataSource)
  return source === 'live'
    ? <Badge tone="good" dot live title="Connected to a live meter backend">Live feed</Badge>
    : <Badge tone="warn" dot title="On-device simulation of 15 meters — no backend is connected">Simulated</Badge>
}

function ProfileMenu() {
  const [open, setOpen] = useState(false)
  const btn = useRef(null)
  const pop = useRef(null)
  const name = useGridStore((s) => s.settings?.profile?.name || 'Grid Administrator')
  const myHousehold = useGridStore((s) => s.myHousehold)
  const s = useGridStore.getState
  const close = (refocus) => { setOpen(false); if (refocus) btn.current?.focus() }
  useDismiss(open, close, [btn, pop])
  const item = 'flex items-center gap-3 w-full min-h-[40px] px-2 rounded text-sm text-ink hover:bg-cyan/5'
  return (
    <div className="relative">
      <IconButton ref={btn} icon={UserCircle} label="Profile and settings menu" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)} />
      <Popover open={open} popRef={pop} label="Profile" align="right" className="w-72">
        <div className="text-base text-ink font-semibold">{name}</div>
        <div className="gp-caption mb-3">Demo workspace · simulated data</div>
        <label htmlFor="gp-my-home" className="gp-label block mb-1">My home</label>
        <Select id="gp-my-home" className="w-full" value={myHousehold} onChange={(v) => s().setMyHousehold(v)}
          options={HOUSEHOLDS.map((h) => ({ value: h.id, label: `${h.id} · ${h.name}` }))} />
        <p className="gp-caption mt-1 mb-3">Home, Community and the assistant personalise to this household.</p>
        <div className="grid gap-0.5 border-t border-line pt-2">
          <Link to="/profile" className={item} onClick={() => setOpen(false)}><Settings size={16} aria-hidden="true" className="text-cyan" />Profile & settings</Link>
          <button type="button" className={item} onClick={() => { setOpen(false); s().toggleDemoMode() }}><PlayCircle size={16} aria-hidden="true" className="text-cyan" />Take the 60-second tour</button>
          <button type="button" className={item} onClick={() => { setOpen(false); s().setShortcutsOpen(true) }}><Keyboard size={16} aria-hidden="true" className="text-cyan" />Keyboard shortcuts</button>
          {import.meta.env.DEV && <Link to="/styleguide" className={item} onClick={() => setOpen(false)}><Palette size={16} aria-hidden="true" className="text-cyan" />Styleguide</Link>}
        </div>
      </Popover>
    </div>
  )
}

const SEARCH_KEYS = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'

/** `compact` drops the wordy labels when the strip is narrow; `phone` also drops what the bottom bar has. */
export function StatusStrip({ phone, compact }) {
  const chatOpen = useGridStore((s) => s.chatOpen)
  const unread = useGridStore((s) => s.notifications.filter((n) => !n.read).length)
  const s = useGridStore.getState
  return (
    <header className="sticky top-0 z-30 h-11 flex items-center gap-1 sm:gap-2 px-2 sm:px-4 border-b border-line bg-void" aria-label="Status">
      {!phone && <DataSourceBadge />}
      <StressReadout compact={compact} />
      <AlertsReadout compact={compact} />
      <ClockControl compact={phone} />
      <div className="flex-1" />
      <EventMenu compact={compact} />
      {!phone && (compact
        ? <IconButton icon={Search} label="Search" onClick={() => s().setCommandPaletteOpen(true)} aria-keyshortcuts="Control+K" />
        : <Button variant="ghost" size="sm" icon={Search} onClick={() => s().setCommandPaletteOpen(true)} aria-keyshortcuts="Control+K">Search <kbd className="text-xs text-dim">{SEARCH_KEYS}</kbd></Button>)}
      <IconButton icon={MessageSquare} label={chatOpen ? 'Close the AI assistant' : 'Open the AI assistant'} aria-expanded={chatOpen} tone={chatOpen ? 'cyan' : 'teal'} variant={chatOpen ? 'primary' : 'ghost'} onClick={() => s().setChatOpen(!chatOpen)} />
      {!phone && <IconButton icon={Bell} label={`Notifications${unread ? ` (${unread} unread)` : ''}`} badge={unread} onClick={() => s().setNotifDrawerOpen(true)} />}
      <ProfileMenu />
    </header>
  )
}

/**
 * "Trigger event" — the demo scenario injector, reachable from every page. Each event
 * perturbs the simulation for a few minutes; detection, alerts, the banner and the
 * load-shedding planner respond on their own.
 */
function EventMenu({ compact }) {
  const [open, setOpen] = useState(false)
  const btn = useRef(null)
  const pop = useRef(null)
  const scenarios = useGridStore((s) => s.scenarios)
  const clockMs = useGridStore((s) => s.clockMs)
  const st = useGridStore.getState
  const nowT = msToT(clockMs)
  const running = activeScenarios(scenarios, nowT)
  const close = (refocus) => { setOpen(false); if (refocus) btn.current?.focus() }
  useDismiss(open, close, [btn, pop])
  return (
    <div className="relative">
      {compact
        ? <IconButton ref={btn} icon={CloudLightning} label={`Trigger a demo event${running.length ? ` (${running.length} running)` : ''}`} tone="warn" variant={running.length ? 'primary' : 'ghost'} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)} />
        : <Button ref={btn} size="sm" tone="warn" variant={running.length ? 'primary' : 'ghost'} icon={CloudLightning} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>{running.length ? `${running.length} event${running.length > 1 ? 's' : ''} running` : 'Trigger event'}</Button>}
      <Popover open={open} popRef={pop} label="Demo events" align="right" className="w-[min(340px,calc(100vw-24px))]">
        <h2 className="gp-h2 mb-1">Demo events</h2>
        <p className="gp-caption mb-3">Perturbs the simulation for a few minutes. Watch the detector raise alerts, then resolve them when the event ends.</p>
        <ul className="grid gap-2">
          {Object.entries(SCENARIO_TYPES).map(([type, sc]) => {
            const on = running.find((r) => r.type === type)
            return (
              <li key={type} className={cx('gp-panel p-2 flex items-center gap-2', on && 'tone-warn border-tone')}>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm text-ink">{sc.label}</span>
                  <span className="block gp-caption">{on ? `${Math.max(1, Math.ceil((on.endT - nowT) * 60))} min left` : `${sc.minutes} min · ${sc.summary}`}</span>
                </span>
                {on
                  ? <Button size="sm" variant="ghost" onClick={() => st().endScenario(on.id)}>End</Button>
                  : <Button size="sm" tone="warn" onClick={() => { st().triggerScenario(type); setOpen(false); toast.warning(`${sc.label} started — alerts follow within seconds`) }}>Start</Button>}
              </li>
            )
          })}
        </ul>
      </Popover>
    </div>
  )
}

/** One-line banner shown only when something needs attention; dismissible per condition. */
export function AttentionBanner() {
  const alerts = useGridStore((s) => s.alerts)
  const stress = useGridStore((s) => s.gridPulse?.stress ?? 0)
  const dismissed = useGridStore((s) => s.dismissedBanners)
  const critical = alerts.filter((a) => isOpen(a) && a.severity === 'critical')
  let banner = null
  if (stress >= 90) banner = { key: `stress-${Math.floor(stress / 5)}`, tone: 'critical', text: `Grid at ${Math.round(stress)}% of feeder capacity — consider shedding load.`, to: '/grid/stress#planner', cta: 'Open planner' }
  else if (critical.length) banner = { key: `crit-${critical.map((a) => a.id).join(',')}`, tone: 'critical', text: `${critical.length} critical alert${critical.length > 1 ? 's' : ''} need triage — latest ${critical[0].hh}: ${critical[0].message}`, to: '/grid/stress?alerts=open#alerts', cta: 'Triage' }
  if (!banner || dismissed.includes(banner.key)) return null
  return (
    <div role="status" className={cx('flex items-center gap-3 px-4 py-2 border-b text-sm', `tone-${banner.tone}`, 'bg-tone-soft border-tone')}>
      <AlertTriangle size={16} aria-hidden="true" className="text-tone flex-shrink-0" />
      <span className="flex-1 min-w-0 text-ink sm:truncate">{banner.text}</span>
      <Link to={banner.to} className="gp-btn gp-btn-sm tone-critical">{banner.cta}</Link>
      <IconButton icon={X} label="Dismiss" onClick={() => useGridStore.getState().dismissBanner(banner.key)} />
    </div>
  )
}
