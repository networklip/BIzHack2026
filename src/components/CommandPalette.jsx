import { useEffect, useMemo, useRef, useState } from 'react'
import { useGridStore } from '../store'
import { CITY_BLUEPRINTS } from '../data/globeWorldData'

const ZONE_OPTIONS = ['all', 'North', 'South', 'East', 'West']

export function CommandPalette() {
  const commandPaletteOpen = useGridStore(s => s.commandPaletteOpen)
  const setCommandPaletteOpen = useGridStore(s => s.setCommandPaletteOpen)
  const setPage = useGridStore(s => s.setPage)
  const setFilter = useGridStore(s => s.setFilter)
  const resetFilters = useGridStore(s => s.resetFilters)
  const toggleTheme = useGridStore(s => s.toggleTheme)
  const setFocusedCityId = useGridStore(s => s.setFocusedCityId)
  const setTimelineMode = useGridStore(s => s.setTimelineMode)
  const toggleTimelinePlaying = useGridStore(s => s.toggleTimelinePlaying)
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef(null)

  useEffect(() => {
    function onKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandPaletteOpen(!commandPaletteOpen)
      } else if (event.key === 'Escape') {
        setCommandPaletteOpen(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [commandPaletteOpen, setCommandPaletteOpen])

  useEffect(() => {
    if (!commandPaletteOpen) return
    setSelectedIndex(0)
    setTimeout(() => inputRef.current?.focus(), 30)
  }, [commandPaletteOpen])

  const commands = useMemo(
    () => [
      { id: 'hero', label: 'Go to Hero', hint: 'Page 1', run: () => setPage('hero') },
      { id: 'city', label: 'Go to City Dashboard', hint: 'Page 2', run: () => setPage('city') },
      { id: 'analytics', label: 'Go to Analytics', hint: 'Page 3', run: () => setPage('analytics') },
      { id: 'heatmap', label: 'Go to Heatmap', hint: 'Page 4', run: () => setPage('heatmap') },
      { id: 'comparison', label: 'Go to Comparison', hint: 'Page 5', run: () => setPage('comparison') },
      { id: 'stress', label: 'Go to Stress Monitor', hint: 'Page 8', run: () => setPage('stress') },
      { id: 'globe', label: 'Go to Global Globe', hint: 'Page 9', run: () => setPage('globe') },
      { id: 'leaderboard', label: 'Go to Leaderboard', hint: 'Page 10', run: () => setPage('leaderboard') },
      { id: 'challenges', label: 'Go to Challenges', hint: 'Page 11', run: () => setPage('challenges') },
      { id: 'theme', label: 'Toggle Theme', hint: 'Light / Dark', run: () => toggleTheme() },
      { id: 'replay', label: 'Enter Replay Mode', hint: 'Timeline', run: () => setTimelineMode('replay') },
      { id: 'live', label: 'Return to Live Mode', hint: 'Timeline', run: () => setTimelineMode('live') },
      { id: 'play', label: 'Play or Pause Timeline', hint: 'Replay control', run: () => toggleTimelinePlaying() },
      { id: 'reset', label: 'Reset Dashboard Filters', hint: 'Zone + type', run: () => resetFilters() },
      ...ZONE_OPTIONS.map((zone) => ({
        id: `zone-${zone}`,
        label: `Filter Zone: ${zone === 'all' ? 'All' : zone}`,
        hint: 'Quick filter',
        run: () => setFilter('zone', zone),
      })),
      ...CITY_BLUEPRINTS.slice(0, 10).map((city) => ({
        id: `city-${city.id}`,
        label: `Focus City: ${city.name}`,
        hint: city.region,
        run: () => {
          setFocusedCityId(city.id)
          setPage('globe')
        },
      })),
    ],
    [resetFilters, setCommandPaletteOpen, setFilter, setFocusedCityId, setPage, setTimelineMode, toggleTheme, toggleTimelinePlaying]
  )

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return commands
    return commands.filter((command) =>
      `${command.label} ${command.hint}`.toLowerCase().includes(normalized)
    )
  }, [commands, query])

  useEffect(() => {
    if (selectedIndex >= results.length) setSelectedIndex(0)
  }, [results.length, selectedIndex])

  useEffect(() => {
    if (!commandPaletteOpen) return

    function onPaletteKey(event) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setSelectedIndex((index) => Math.min(index + 1, Math.max(0, results.length - 1)))
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setSelectedIndex((index) => Math.max(index - 1, 0))
      } else if (event.key === 'Enter') {
        event.preventDefault()
        const command = results[selectedIndex]
        if (!command) return
        command.run()
        setCommandPaletteOpen(false)
        setQuery('')
      }
    }

    window.addEventListener('keydown', onPaletteKey)
    return () => window.removeEventListener('keydown', onPaletteKey)
  }, [commandPaletteOpen, results, selectedIndex, setCommandPaletteOpen])

  if (!commandPaletteOpen) return null

  return (
    <div
      onClick={() => setCommandPaletteOpen(false)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9998,
        background: 'rgba(2, 12, 24, 0.72)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: 72,
      }}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        style={{
          width: 'min(720px, calc(100vw - 32px))',
          borderRadius: 18,
          background: 'rgba(4,17,27,0.96)',
          border: '1px solid rgba(0,212,255,0.22)',
          boxShadow: '0 20px 60px rgba(0,0,0,0.45)',
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '14px 16px', borderBottom: '1px solid rgba(0,212,255,0.12)' }}>
          <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, letterSpacing: 1.5, color: '#00ffcc', marginBottom: 8 }}>
            COMMAND PALETTE
          </div>
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Jump to pages, cities, filters, or controls..."
            style={{
              width: '100%',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(0,212,255,0.18)',
              borderRadius: 10,
              padding: '12px 14px',
              color: '#e0f4ff',
              outline: 'none',
              fontSize: 13,
            }}
          />
        </div>

        <div style={{ maxHeight: 420, overflowY: 'auto' }}>
          {results.map((command, index) => (
            <button
              key={command.id}
              onMouseEnter={() => setSelectedIndex(index)}
              onClick={() => {
                command.run()
                setCommandPaletteOpen(false)
                setQuery('')
              }}
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                gap: 12,
                padding: '12px 16px',
                border: 'none',
                borderBottom: '1px solid rgba(0,212,255,0.05)',
                background: index === selectedIndex ? 'rgba(0,212,255,0.08)' : 'transparent',
                color: '#e0f4ff',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 600 }}>{command.label}</span>
              <span style={{ fontSize: 10, color: 'rgba(224,244,255,0.42)', letterSpacing: 0.8 }}>{command.hint}</span>
            </button>
          ))}
          {results.length === 0 && (
            <div style={{ padding: '18px 16px', color: 'rgba(224,244,255,0.5)', fontSize: 12 }}>
              No commands found.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
