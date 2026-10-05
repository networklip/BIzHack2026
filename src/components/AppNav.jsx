import { useEffect, useRef, useState } from 'react'
import { useGridStore } from '../store'
import { useViewport } from '../hooks/useViewport'
import { NotificationBell } from '../NotificationCenter'
import { normalizeKpis } from '../utils/normalize'

export const NAV_ITEMS = [
  { page: 'hero', label: 'HOME', key: '1', icon: '⚡' },
  { page: 'city', label: 'CITY', key: '2', icon: '🏙' },
  { page: 'analytics', label: 'ANALYTICS', key: '3', icon: '📈' },
  { page: 'heatmap', label: 'HEATMAP', key: '4', icon: '🌡' },
  { page: 'comparison', label: 'COMPARE', key: '5', icon: '⚖' },
  { page: 'detail', label: 'HOUSEHOLD', key: '6', icon: '🏠' },
  { page: 'efficiency', label: 'EFFICIENCY', key: '7', icon: '✅' },
  { page: 'stress', label: 'GRID STRESS', key: '8', icon: '🚨' },
  { page: 'globe', label: 'GLOBE', key: '9', icon: '🌍' },
  { page: 'leaderboard', label: 'RANK', key: '0', icon: '🏆' },
  { page: 'challenges', label: 'QUESTS', key: '-', icon: '🎯' },
]

export function profileInitials(name) {
  return String(name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join('') || 'GA'
}

function DataSourceBadge() {
  const dataSource = useGridStore(s => s.dataSource)
  const meta = {
    live: { color: '#00ff88', label: 'LIVE', title: 'Connected to the live meter backend' },
    simulated: { color: '#ffaa00', label: 'SIM', title: 'No backend reachable — showing an on-device simulation of the meter feed' },
    connecting: { color: '#8899aa', label: '…', title: 'Connecting to the meter feed' },
  }[dataSource] || { color: '#8899aa', label: '…', title: '' }
  return (
    <div title={meta.title} role="status" aria-label={meta.title} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, fontWeight: 600, letterSpacing: 1, color: meta.color, flexShrink: 0 }}>
      <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: '50%', background: meta.color, boxShadow: `0 0 6px ${meta.color}`, animation: dataSource !== 'connecting' ? 'wsLivePulse 2s ease-in-out infinite' : undefined }} />
      {meta.label}
    </div>
  )
}

function KwhTicker() {
  const kpis = useGridStore(s => s.kpis)
  const total = normalizeKpis(kpis).total_kwh
  const prev = useRef(total)
  const [dir, setDir] = useState('▲')
  useEffect(() => {
    if (total !== prev.current) setDir(total >= prev.current ? '▲' : '▼')
    prev.current = total
  }, [total])
  return (
    <div title="Fleet kWh consumed today" style={{ fontSize: 11, fontFamily: 'Orbitron,monospace', color: dir === '▲' ? '#ff6b6b' : '#00ff88', letterSpacing: 0.5, flexShrink: 0, transition: 'color 0.3s', fontVariantNumeric: 'tabular-nums' }}>
      {total.toFixed(1)} kWh {dir}
    </div>
  )
}

function PageMenu({ currentPage, setPage }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const current = NAV_ITEMS.find(i => i.page === currentPage)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      <button onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open} style={{ background: 'rgba(0,212,255,0.12)', border: '1px solid #00d4ff', color: '#00d4ff', fontSize: 11, fontWeight: 600, padding: '6px 10px', borderRadius: 4, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
        ☰ {current ? current.label : currentPage === 'profile' ? 'PROFILE' : 'PAGES'}
      </button>
      {open && (
        <div role="menu" style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, minWidth: 220, background: 'rgba(4,14,26,0.98)', border: '1px solid rgba(0,212,255,0.25)', borderRadius: 8, padding: 6, boxShadow: '0 16px 40px rgba(2,10,20,0.6)', zIndex: 600, maxHeight: '70vh', overflowY: 'auto' }}>
          {NAV_ITEMS.map(({ page, label, icon, key }) => (
            <button key={page} role="menuitem" aria-current={currentPage === page ? 'page' : undefined} onClick={() => { setPage(page); setOpen(false) }} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 4, border: 'none', background: currentPage === page ? 'rgba(0,212,255,0.12)' : 'transparent', color: currentPage === page ? '#00d4ff' : 'rgba(224,244,255,0.8)', fontSize: 12, cursor: 'pointer', textAlign: 'left' }}>
              <span aria-hidden="true" style={{ width: 18 }}>{icon}</span>
              <span style={{ flex: 1 }}>{label}</span>
              <kbd style={{ fontSize: 10, opacity: 0.45 }}>{key}</kbd>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function AppNav({ currentPage }) {
  const { isTablet, isMobile } = useViewport()
  const setPage = useGridStore(s => s.setPage)
  const demoMode = useGridStore(s => s.demoMode)
  const toggleDemoMode = useGridStore(s => s.toggleDemoMode)
  const setCommandPaletteOpen = useGridStore(s => s.setCommandPaletteOpen)
  const setShortcutsOpen = useGridStore(s => s.setShortcutsOpen)
  const profileName = useGridStore(s => s.settings?.profile?.name)

  const iconBtn = { background: 'transparent', border: '1px solid rgba(0,212,255,0.2)', color: 'rgba(224,244,255,0.7)', fontSize: 11, padding: '5px 9px', minHeight: 30, borderRadius: 4, cursor: 'pointer', flexShrink: 0 }

  return (
    <nav aria-label="Primary" style={{ position: 'sticky', top: 0, zIndex: 200, background: 'rgba(5,10,20,0.96)', backdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(0,212,255,0.2)', padding: '0 12px', display: 'flex', alignItems: 'center', gap: 6, height: 52 }}>
      <button onClick={() => setPage('hero')} aria-label="GridPulse home" style={{ background: 'none', border: 'none', fontFamily: 'Orbitron,monospace', fontSize: 13, fontWeight: 900, color: '#00d4ff', letterSpacing: 2, marginRight: 4, flexShrink: 0, cursor: 'pointer', padding: 0 }}>
        ⚡{isMobile ? '' : ' GRIDPULSE'}
      </button>

      {isTablet ? (
        <PageMenu currentPage={currentPage} setPage={setPage} />
      ) : (
        <div style={{ display: 'flex', gap: 4, overflowX: 'auto', minWidth: 0 }}>
          {NAV_ITEMS.map(({ page, label, key }) => {
            const active = currentPage === page
            return (
              <button key={page} onClick={() => setPage(page)} aria-current={active ? 'page' : undefined} title={`${label} [${key}]`} style={{ background: active ? 'rgba(0,212,255,0.12)' : 'transparent', border: `1px solid ${active ? '#00d4ff' : 'rgba(0,212,255,0.15)'}`, color: active ? '#00d4ff' : 'rgba(224,244,255,0.65)', fontSize: 10, fontWeight: 500, padding: '5px 8px', borderRadius: 4, cursor: 'pointer', transition: 'all 0.2s', whiteSpace: 'nowrap', boxShadow: active ? '0 0 8px rgba(0,212,255,0.2)' : 'none' }}>
                <span aria-hidden="true" style={{ opacity: 0.45, fontSize: 9, marginRight: 3 }}>{key}</span>{label}
              </button>
            )
          })}
        </div>
      )}

      <div style={{ flex: 1 }} />

      {!isMobile && <KwhTicker />}
      <DataSourceBadge />

      <button onClick={toggleDemoMode} title="Guided demo tour [D]" aria-pressed={demoMode} style={{ ...iconBtn, background: demoMode ? 'rgba(255,170,0,0.2)' : 'transparent', borderColor: demoMode ? '#ffaa00' : 'rgba(0,212,255,0.2)', color: demoMode ? '#ffaa00' : 'rgba(224,244,255,0.7)', animation: demoMode ? 'demoGlow 2s ease-in-out infinite' : undefined }}>
        {demoMode ? '⏹' : '▶'}{isMobile ? '' : ' TOUR'}
      </button>

      {!isMobile && (
        <button onClick={() => setCommandPaletteOpen(true)} title="Command palette [Ctrl/Cmd+K]" aria-label="Open command palette" style={{ ...iconBtn, fontFamily: 'Orbitron,monospace' }}>⌘K</button>
      )}
      {!isTablet && (
        <button onClick={() => setShortcutsOpen(true)} title="Keyboard shortcuts [?]" aria-label="Keyboard shortcuts" style={iconBtn}>?</button>
      )}

      <NotificationBell />

      <button onClick={() => setPage('profile')} title="Profile & Settings [=]" aria-label="Profile and settings" aria-current={currentPage === 'profile' ? 'page' : undefined} style={{ width: 30, height: 30, borderRadius: '50%', background: currentPage === 'profile' ? 'rgba(0,212,255,0.25)' : 'rgba(0,212,255,0.1)', border: `1px solid ${currentPage === 'profile' ? '#00d4ff' : 'rgba(0,212,255,0.3)'}`, color: '#00d4ff', fontSize: 10, fontFamily: 'Orbitron,monospace', fontWeight: 700, cursor: 'pointer', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {profileInitials(profileName)}
      </button>
    </nav>
  )
}
