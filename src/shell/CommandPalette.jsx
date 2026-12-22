/**
 * Command palette (Ctrl/⌘+K or /): pages, households, actions, timeline and scenarios.
 * Combobox pattern: the input owns focus, arrow keys move aria-activedescendant.
 */
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Search, ArrowRight, House, PlayCircle, MessageSquare, Download, CheckCheck, Keyboard, Radio, History, Clock, RotateCcw, MapPin, CloudLightning, UserCircle } from 'lucide-react'
import { useGridStore } from '../store'
import { HOUSEHOLDS } from '../data/households'
import { SCENARIO_TYPES } from '../sim/scenarios'
import { NAV_ITEMS } from './nav'
import { useFocusTrap, toast } from '../components/ui'

function score(c, q) {
  const hay = `${c.label} ${c.hint || ''} ${c.keywords || ''}`.toLowerCase()
  if (c.label.toLowerCase().startsWith(q)) return 3
  if (hay.includes(q)) return 2
  return q.split(/\s+/).every((w) => hay.includes(w)) ? 1 : 0
}

function buildCommands() {
  const s = () => useGridStore.getState()
  return [
    ...NAV_ITEMS.map((i) => ({ id: `page-${i.page}`, group: 'Pages', icon: i.icon, label: `Go to ${i.label}`, hint: i.description, key: i.key, run: () => s().setPage(i.page) })),
    { id: 'page-profile', group: 'Pages', icon: UserCircle, label: 'Go to Profile & settings', key: '=', keywords: 'preferences', run: () => s().setPage('profile') },
    ...Object.entries(SCENARIO_TYPES).map(([type, t]) => ({ id: `sc-${type}`, group: 'Scenarios', icon: CloudLightning, label: `Trigger: ${t.label}`, hint: t.summary, keywords: 'event demo inject', run: () => { s().triggerScenario(type); toast.warning(`${t.label} triggered — watch detection, alerts and the stress gauge`) } })),
    { id: 'tour', group: 'Actions', icon: PlayCircle, label: 'Take the 60-second tour', key: 'D', keywords: 'demo walkthrough onboarding', run: () => { if (!s().demoMode) s().toggleDemoMode() } },
    { id: 'chat', group: 'Actions', icon: MessageSquare, label: 'Ask the AI assistant', key: 'C', keywords: 'claude copilot help', run: () => s().setChatOpen(true) },
    { id: 'export', group: 'Actions', icon: Download, label: 'Export alerts', hint: 'Format from Profile settings', keywords: 'download csv json', run: () => { const n = s().exportData(); toast.success(`Exported ${n} alerts`) } },
    { id: 'ack-all', group: 'Actions', icon: CheckCheck, label: 'Acknowledge all open alerts', run: () => { s().acknowledgeAllOpen(); toast.info('All open alerts acknowledged') } },
    { id: 'shortcuts', group: 'Actions', icon: Keyboard, label: 'Keyboard shortcuts', key: '?', run: () => s().setShortcutsOpen(true) },
    { id: 'live', group: 'Timeline', icon: Radio, label: 'Return to live', key: 'L', run: () => s().setTimelineMode('live') },
    { id: 'replay', group: 'Timeline', icon: History, label: 'Replay the last 24 hours', key: 'Space', run: () => s().toggleTimelinePlaying() },
    { id: 'peak', group: 'Timeline', icon: Clock, label: 'Jump to the evening peak (19:00)', run: () => { s().setTimelineMode('replay'); s().setTimelineHour(19) } },
    { id: 'reset', group: 'Filters', icon: RotateCcw, label: 'Reset zone, type and city filters', run: () => s().resetFilters() },
    ...['North', 'South', 'East', 'West'].map((z) => ({ id: `zone-${z}`, group: 'Filters', icon: MapPin, label: `Filter to ${z} zone`, run: () => s().setFilter('zone', z) })),
    ...HOUSEHOLDS.map((hh) => ({ id: `hh-${hh.id}`, group: 'Households', icon: House, label: `${hh.id} ${hh.name}`, hint: `${hh.type} · ${hh.city}`, keywords: `${hh.zone} ${hh.tariff} household meter`, run: () => s().openHousehold(hh.id) })),
  ]
}

export function CommandPalette() {
  const open = useGridStore((s) => s.commandPaletteOpen)
  const setOpen = useGridStore((s) => s.setCommandPaletteOpen)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const ref = useFocusTrap(open, () => setOpen(false), { initialFocus: 'input' })
  const commands = useMemo(buildCommands, [])

  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        const isOpen = useGridStore.getState().commandPaletteOpen
        if (isOpen || !document.querySelector('[aria-modal="true"]')) setOpen(!isOpen) // never on top of another dialog
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setOpen])

  useEffect(() => { if (open) { setQuery(''); setActive(0) } }, [open])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands.filter((c) => c.group !== 'Households').concat(commands.filter((c) => c.group === 'Households').slice(0, 4))
    const hits = commands.map((c) => ({ c, s: score(c, q) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.c).slice(0, 30)
    // Best match first, and each group once: groups follow the order of their best match.
    return [...new Set(hits.map((c) => c.group))].flatMap((g) => hits.filter((c) => c.group === g))
  }, [commands, query])

  useEffect(() => { document.getElementById(`cmd-${results[active]?.id}`)?.scrollIntoView({ block: 'nearest' }) }, [active, results])

  if (!open) return null
  const run = (c) => { if (!c) return; setOpen(false); c.run() }
  function onKeyDown(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(results.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); run(results[active]) }
  }

  let lastGroup = null
  return createPortal(
    <>
      <div className="gp-overlay" aria-hidden="true" onClick={() => setOpen(false)} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Command palette" className="fixed z-[61] left-1/2 -translate-x-1/2 top-[8vh] w-[min(640px,calc(100vw-24px))] gp-panel bg-raised overflow-hidden">
        <div className="flex items-center gap-3 px-4 border-b border-line">
          <Search size={18} aria-hidden="true" className="text-cyan" />
          <input
            role="combobox"
            aria-expanded="true"
            aria-controls="cmd-list"
            aria-activedescendant={results[active] ? `cmd-${results[active].id}` : undefined}
            aria-label="Search pages, households and actions"
            className="gp-focus-inset flex-1 min-w-0 px-2 h-13 bg-transparent outline-none text-base text-ink placeholder:text-dim"
            placeholder="Search pages, households, actions…"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0) }}
            onKeyDown={onKeyDown}
          />
          <kbd className="gp-badge tone-muted">Esc</kbd>
        </div>
        <ul id="cmd-list" role="listbox" aria-label="Results" className="max-h-[60vh] overflow-y-auto py-2">
          {results.length === 0 && <li className="px-4 py-6 text-center gp-body">No matches for “{query}”.</li>}
          {results.map((c, i) => {
            const header = c.group !== lastGroup ? c.group : null
            lastGroup = c.group
            const Icon = c.icon || ArrowRight
            return (
              <li key={c.id} role="presentation">
                {header && <div className="gp-label px-4 pt-2 pb-1 text-dim" aria-hidden="true">{header}</div>}
                <div
                  id={`cmd-${c.id}`}
                  role="option"
                  aria-selected={i === active}
                  tabIndex={-1}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => run(c)}
                  onKeyDown={(e) => { if (e.key === 'Enter') run(c) }}
                  className={`flex items-center gap-3 mx-2 px-3 min-h-[44px] rounded cursor-pointer ${i === active ? 'bg-cyan/15 text-ink' : 'text-muted'}`}
                >
                  <Icon size={16} aria-hidden="true" className="text-cyan flex-shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm text-ink truncate">{c.label}</span>
                    {c.hint && <span className="block gp-caption truncate">{c.hint}</span>}
                  </span>
                  {c.key && <kbd className="text-xs text-dim">{c.key}</kbd>}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </>,
    document.body,
  )
}
