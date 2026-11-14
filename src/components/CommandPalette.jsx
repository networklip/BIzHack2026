/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions, jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/interactive-supports-focus -- legacy overlay, replaced by the Dialog primitive in Phase 2 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useGridStore } from '../store'
import { CITY_BLUEPRINTS } from '../data/globeWorldData'
import { HOUSEHOLDS } from '../data/households'
import { PAGE_LABELS } from '../constants'
import { NAV_ITEMS } from './AppNav'
import { toast } from '../hooks/useToast'

const ZONE_OPTIONS = ['all', 'North', 'South', 'East', 'West']

function score(command, q) {
  if (!q) return 1
  const label = command.label.toLowerCase()
  const hay = `${label} ${command.hint} ${command.keywords || ''}`.toLowerCase()
  if (label.startsWith(q)) return 4
  if (label.split(/\s+/).some(w => w.startsWith(q))) return 3
  if (hay.includes(q)) return 2
  // every query word appears somewhere
  return q.split(/\s+/).every(w => hay.includes(w)) ? 1 : 0
}

export function CommandPalette() {
  const open = useGridStore(s => s.commandPaletteOpen)
  const setOpen = useGridStore(s => s.setCommandPaletteOpen)
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    function onKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(!useGridStore.getState().commandPaletteOpen)
      } else if (event.key === 'Escape' && useGridStore.getState().commandPaletteOpen) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setOpen])

  useEffect(() => {
    if (!open) return
    const prevFocus = document.activeElement
    setSelectedIndex(0)
    setQuery('')
    const t = setTimeout(() => inputRef.current?.focus(), 20)
    return () => { clearTimeout(t); prevFocus?.focus?.() }
  }, [open])

  const commands = useMemo(() => {
    const s = () => useGridStore.getState()
    return [
      ...NAV_ITEMS.map(({ page, key, icon }) => ({ id: `page-${page}`, group: 'Pages', icon, label: `Go to ${PAGE_LABELS[page]}`, hint: `Key ${key}`, run: () => s().setPage(page) })),
      { id: 'page-profile', group: 'Pages', icon: '👤', label: 'Go to Profile & Settings', hint: 'Key =', keywords: 'preferences', run: () => s().setPage('profile') },

      { id: 'tour', group: 'Actions', icon: '▶', label: 'Start guided demo tour', hint: 'Key D', keywords: 'presentation walkthrough', run: () => { if (!s().demoMode) s().toggleDemoMode() } },
      { id: 'chat', group: 'Actions', icon: '🤖', label: 'Ask the AI assistant', hint: 'Chat', keywords: 'claude copilot help', run: () => s().setChatOpen(true) },
      { id: 'export', group: 'Actions', icon: '⤓', label: 'Export alerts', hint: `${(s().settings?.export?.format || 'csv').toUpperCase()} · per Profile settings`, keywords: 'download csv json', run: () => { const n = s().exportData(); toast.success(`Exported ${n} alerts`) } },
      { id: 'ack-all', group: 'Actions', icon: '✓', label: 'Acknowledge all open alerts', hint: 'Alerts', run: () => { s().acknowledgeAllOpen(); toast.info('All open alerts acknowledged') } },
      { id: 'shortcuts', group: 'Actions', icon: '⌨', label: 'Show keyboard shortcuts', hint: 'Key ?', run: () => s().setShortcutsOpen(true) },
      { id: 'onboarding', group: 'Actions', icon: '🎓', label: 'Replay the quick-start guide', hint: 'Onboarding', run: () => s().replayOnboarding() },
      { id: 'collapse', group: 'Actions', icon: '▴', label: 'Toggle operator briefing & timeline', hint: 'Layout', keywords: 'collapse expand compact', run: () => s().updateSettings('layout.briefingCollapsed', !s().settings?.layout?.briefingCollapsed) },

      { id: 'live', group: 'Timeline', icon: '●', label: 'Return to live mode', hint: 'Key L', run: () => s().setTimelineMode('live') },
      { id: 'replay', group: 'Timeline', icon: '⏪', label: 'Enter replay mode', hint: 'Timeline', run: () => s().setTimelineMode('replay') },
      { id: 'play', group: 'Timeline', icon: '⏯', label: 'Play or pause replay', hint: 'Space', run: () => s().toggleTimelinePlaying() },
      { id: 'peak', group: 'Timeline', icon: '⚡', label: 'Jump to evening peak (19:00)', hint: 'Replay', run: () => { s().setTimelineMode('replay'); s().setTimelineHour(19) } },

      { id: 'reset', group: 'Filters', icon: '↺', label: 'Reset zone & type filters', hint: 'Filters', run: () => s().resetFilters() },
      ...ZONE_OPTIONS.map((zone) => ({ id: `zone-${zone}`, group: 'Filters', icon: '◎', label: `Filter zone: ${zone === 'all' ? 'All' : zone}`, hint: 'Zone', run: () => s().setFilter('zone', zone) })),

      ...HOUSEHOLDS.map((hh, idx) => ({
        id: `hh-${hh.id}`, group: 'Households', icon: '🏠', label: `${hh.id} ${hh.name}`, hint: `${hh.type} · ${hh.city}`,
        keywords: `${hh.zone} ${hh.segment} ${hh.tariff} household meter`, run: () => s().openHousehold(idx),
      })),
      ...CITY_BLUEPRINTS.map((city) => ({
        id: `city-${city.id}`, group: 'Cities', icon: '🌍', label: `Focus city: ${city.name}`, hint: city.region,
        run: () => { s().setFocusedCityId(city.id); s().setPage('globe') },
      })),
    ]
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands.filter(c => c.group !== 'Cities' && c.group !== 'Households').concat(commands.filter(c => c.group === 'Households').slice(0, 5))
    return commands
      .map(c => ({ c, s: score(c, q) }))
      .filter(x => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .map(x => x.c)
      .slice(0, 40)
  }, [commands, query])

  useEffect(() => {
    if (selectedIndex >= results.length) setSelectedIndex(0)
  }, [results.length, selectedIndex])

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex])

  function runCommand(command) {
    if (!command) return
    setOpen(false)
    command.run()
  }

  function onInputKey(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setSelectedIndex((i) => (results.length ? (i + 1) % results.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setSelectedIndex((i) => (results.length ? (i - 1 + results.length) % results.length : 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      runCommand(results[selectedIndex])
    }
  }

  if (!open) return null

  let lastGroup = null

  return (
    <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(2, 12, 24, 0.72)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 'min(72px, 8vh)' }}>
      <div role="dialog" aria-modal="true" aria-label="Command palette" onClick={(event) => event.stopPropagation()} style={{ width: 'min(680px, calc(100vw - 32px))', borderRadius: 8, background: 'rgba(4,17,27,0.97)', border: '1px solid rgba(0,212,255,0.22)', boxShadow: '0 20px 60px rgba(2,10,20,0.55), 0 0 40px rgba(0,212,255,0.08)', overflow: 'hidden' }}>
        <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(0,212,255,0.12)' }}>
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls="command-list"
            aria-activedescendant={results[selectedIndex] ? `cmd-${results[selectedIndex].id}` : undefined}
            aria-label="Search commands"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setSelectedIndex(0) }}
            onKeyDown={onInputKey}
            placeholder="Search pages, households (e.g. “HH-07”, “Pune”), cities, actions…"
            style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(0,212,255,0.18)', borderRadius: 6, padding: '12px 14px', color: '#e0f4ff', fontSize: 14, outline: 'none' }}
          />
        </div>

        <div id="command-list" ref={listRef} role="listbox" aria-label="Commands" style={{ maxHeight: 'min(420px, 60vh)', overflowY: 'auto', padding: '4px 0' }}>
          {results.map((command, index) => {
            const header = command.group !== lastGroup ? command.group : null
            lastGroup = command.group
            const active = index === selectedIndex
            return (
              <div key={command.id}>
                {header && <div style={{ padding: '8px 16px 4px', fontSize: 9, letterSpacing: 1.5, color: 'rgba(224,244,255,0.4)', textTransform: 'uppercase' }}>{header}</div>}
                <div
                  id={`cmd-${command.id}`}
                  role="option"
                  aria-selected={active}
                  onMouseMove={() => !active && setSelectedIndex(index)}
                  onClick={() => runCommand(command)}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 16px', background: active ? 'rgba(0,212,255,0.1)' : 'transparent', borderLeft: `2px solid ${active ? '#00d4ff' : 'transparent'}`, color: '#e0f4ff', cursor: 'pointer' }}
                >
                  <span aria-hidden="true" style={{ width: 18, textAlign: 'center', opacity: 0.8 }}>{command.icon}</span>
                  <span style={{ fontSize: 13, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{command.label}</span>
                  <span style={{ fontSize: 10, color: 'rgba(224,244,255,0.45)', letterSpacing: 0.5, whiteSpace: 'nowrap' }}>{command.hint}</span>
                </div>
              </div>
            )
          })}
          {results.length === 0 && (
            <div style={{ padding: '18px 16px', color: 'rgba(224,244,255,0.55)', fontSize: 12 }}>No matches for “{query}”. Try a page name, household ID, or city.</div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 14, padding: '8px 14px', borderTop: '1px solid rgba(0,212,255,0.1)', fontSize: 10, color: 'rgba(224,244,255,0.45)' }}>
          <span>↑↓ navigate</span><span>↵ run</span><span>Esc close</span>
        </div>
      </div>
    </div>
  )
}
