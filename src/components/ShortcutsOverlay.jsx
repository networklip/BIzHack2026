/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions, jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/interactive-supports-focus -- legacy overlay, replaced by the Dialog primitive in Phase 2 */
import { useEffect, useRef } from 'react'
import { useGridStore } from '../store'
import { NAV_ITEMS } from './AppNav'

const GENERAL = [
  ['Ctrl/⌘ + K', 'Command palette — pages, households, cities, actions'],
  ['/', 'Open command palette'],
  ['?', 'Show this help'],
  ['D', 'Start / stop the guided demo tour'],
  ['L', 'Return the timeline to live'],
  ['Space', 'Play / pause the timeline replay'],
  ['← / →', 'Step the replay hour'],
  ['=', 'Profile & settings'],
  ['Esc', 'Close any open panel'],
]

export function ShortcutsOverlay() {
  const open = useGridStore(s => s.shortcutsOpen)
  const setOpen = useGridStore(s => s.setShortcutsOpen)
  const closeRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const prevFocus = document.activeElement
    closeRef.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      prevFocus?.focus?.()
    }
  }, [open, setOpen])

  if (!open) return null

  const kbd = { fontFamily: 'Orbitron,monospace', fontSize: 10, padding: '2px 7px', borderRadius: 4, border: '1px solid rgba(0,212,255,0.35)', background: 'rgba(0,212,255,0.08)', color: '#00d4ff', whiteSpace: 'nowrap' }

  return (
    <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(2,12,24,0.72)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="shortcuts-title" onClick={e => e.stopPropagation()} style={{ width: 'min(720px, 100%)', maxHeight: '85vh', overflowY: 'auto', borderRadius: 8, background: 'rgba(4,17,27,0.97)', border: '1px solid rgba(0,212,255,0.25)', boxShadow: '0 20px 60px rgba(2,10,20,0.55)', padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 id="shortcuts-title" style={{ fontFamily: 'Orbitron,monospace', fontSize: 12, letterSpacing: 2, color: '#00ffcc', margin: 0 }}>KEYBOARD SHORTCUTS</h2>
          <button ref={closeRef} onClick={() => setOpen(false)} aria-label="Close" style={{ background: 'none', border: '1px solid rgba(0,212,255,0.25)', color: 'rgba(224,244,255,0.7)', borderRadius: 4, padding: '3px 9px', cursor: 'pointer' }}>Esc</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
          <div>
            <div style={{ fontSize: 10, letterSpacing: 1.5, color: 'rgba(224,244,255,0.5)', marginBottom: 8 }}>GENERAL</div>
            {GENERAL.map(([k, d]) => (
              <div key={k} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '5px 0', fontSize: 12, color: 'rgba(224,244,255,0.8)' }}>
                <kbd style={kbd}>{k}</kbd><span>{d}</span>
              </div>
            ))}
          </div>
          <div>
            <div style={{ fontSize: 10, letterSpacing: 1.5, color: 'rgba(224,244,255,0.5)', marginBottom: 8 }}>JUMP TO PAGE</div>
            {NAV_ITEMS.map(({ key, label, icon }) => (
              <div key={key} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '4px 0', fontSize: 12, color: 'rgba(224,244,255,0.8)' }}>
                <kbd style={{ ...kbd, minWidth: 26, textAlign: 'center' }}>{key}</kbd><span aria-hidden="true">{icon}</span><span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
