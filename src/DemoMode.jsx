/**
 * GridPulse — Demo Mode Tour
 * Auto-cycles every page with a caption bar. D toggles, Esc exits, ← → step, P pauses.
 */
import { useEffect, useRef, useState } from 'react'
import { useGridStore } from './store'
import { useViewport } from './hooks/useViewport'

const STEP_MS = 9000
const DEMO_STEPS = [
  { page: 'hero', tip: 'Five AI models, each shown as a live readout — click any to drill in.' },
  { page: 'city', tip: 'One building per smart meter. Height is consumption this hour — scrub the timeline to replay the day.' },
  { page: 'analytics', tip: 'Day-ahead forecast with a 2σ band. Red bars are readings the anomaly model flagged.' },
  { page: 'heatmap', tip: '168 hours of consumption as one 3D terrain — hover any cell to read it.' },
  { page: 'comparison', tip: 'Whole-fleet comparison. Tick households to overlay their 24h load curves.' },
  { page: 'detail', tip: 'Every model for one household — plus a what-if simulator for tariffs, solar and peak shifting.' },
  { page: 'efficiency', tip: 'Fleet efficiency at a glance. Filter by band, sort by 7-day trend.' },
  { page: 'stress', tip: 'Grid stress gauge, load-shedding planner and the live alert triage feed.' },
  { page: 'globe', tip: 'The same intelligence at planetary scale — city hotspots and power corridors.' },
  { page: 'leaderboard', tip: 'Gamified efficiency — households compete for rank and badges.' },
  { page: 'challenges', tip: 'Energy-saving challenges with live countdowns. Households can join in one click.' },
]

export function DemoModeTour() {
  const demoMode = useGridStore(s => s.demoMode)
  const demoPage = useGridStore(s => s.demoPage)
  const setPage = useGridStore(s => s.setPage)
  const setDemoPage = useGridStore(s => s.setDemoPage)
  const toggleDemoMode = useGridStore(s => s.toggleDemoMode)
  const addMessage = useGridStore(s => s.addMessage)
  const setChatOpen = useGridStore(s => s.setChatOpen)
  const { isTablet } = useViewport()
  const [paused, setPaused] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const startRef = useRef(0)

  const go = (delta) => setDemoPage((demoPage + delta + DEMO_STEPS.length) % DEMO_STEPS.length)

  // Navigate when the step changes
  useEffect(() => {
    if (!demoMode) return
    const page = DEMO_STEPS[demoPage]?.page
    if (page && useGridStore.getState().currentPage !== page) setPage(page)
    startRef.current = Date.now()
    setElapsed(0)
  }, [demoMode, demoPage, setPage])

  // Progress + auto-advance (paused freezes the clock)
  useEffect(() => {
    if (!demoMode || paused) return
    startRef.current = Date.now() - elapsed
    const t = setInterval(() => {
      const e = Date.now() - startRef.current
      if (e >= STEP_MS) {
        setDemoPage((useGridStore.getState().demoPage + 1) % DEMO_STEPS.length)
      } else {
        setElapsed(e)
      }
    }, 100)
    return () => clearInterval(t)
  }, [demoMode, paused, demoPage]) // eslint-disable-line react-hooks/exhaustive-deps

  // Greeting on start
  useEffect(() => {
    if (!demoMode) return
    setPaused(false)
    if (!isTablet) setChatOpen(true)
    addMessage({
      role: 'assistant',
      content: '👋 Welcome to the GridPulse tour! I\'m the AI energy copilot — ask me anything about the grid as we go, e.g. "which household is least efficient?"',
      timestamp: new Date().toISOString(),
      page: 'hero',
    })
  }, [demoMode]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard: Esc exits, arrows step, P pauses
  useEffect(() => {
    if (!demoMode) return
    function onKey(e) {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'Escape') toggleDemoMode()
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
      else if (e.key === 'p' || e.key === 'P') setPaused(p => !p)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [demoMode, demoPage]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!demoMode) return null

  const step = DEMO_STEPS[demoPage] || DEMO_STEPS[0]
  const ctrl = { background: 'transparent', border: '1px solid rgba(255,170,0,0.45)', color: '#ffaa00', fontFamily: 'Orbitron, monospace', fontSize: 10, fontWeight: 700, padding: '3px 9px', minHeight: 26, borderRadius: 3, cursor: 'pointer' }

  return (
    <>
      <div role="region" aria-label="Demo tour controls" style={{ position: 'fixed', top: 52, left: 0, right: 0, minHeight: 32, background: 'rgba(28,20,4,0.92)', borderBottom: '1px solid rgba(255,170,0,0.4)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '4px 12px', zIndex: 490, fontFamily: 'Orbitron, monospace', fontSize: 10, color: '#ffaa00', letterSpacing: 1.2 }}>
        <span aria-hidden="true" style={{ animation: paused ? 'none' : 'pulse 2s ease-in-out infinite' }}>◉</span>
        <span>GUIDED TOUR {demoPage + 1}/{DEMO_STEPS.length}{paused ? ' · PAUSED' : ''}</span>
        <div style={{ display: 'flex', gap: 3 }} aria-hidden="true">
          {DEMO_STEPS.map((_, i) => (
            <div key={i} style={{ width: i === demoPage ? 16 : 5, height: 5, borderRadius: 3, background: i < demoPage ? '#ffaa00' : 'rgba(255,170,0,0.3)', overflow: 'hidden', transition: 'width 0.3s ease' }}>
              {i === demoPage && <div style={{ height: '100%', width: `${(elapsed / STEP_MS) * 100}%`, background: '#ffaa00' }} />}
            </div>
          ))}
        </div>
        <button onClick={() => go(-1)} aria-label="Previous stop" style={ctrl}>◀</button>
        <button onClick={() => setPaused(p => !p)} aria-label={paused ? 'Resume tour' : 'Pause tour'} style={ctrl}>{paused ? '▶' : '❚❚'}</button>
        <button onClick={() => go(1)} aria-label="Next stop" style={ctrl}>▶</button>
        <button onClick={toggleDemoMode} style={ctrl}>✕ EXIT</button>
      </div>

      <div aria-live="polite" style={{ position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', width: 'min(640px, calc(100vw - 112px))', background: 'rgba(5,10,20,0.94)', border: '1px solid #ffaa00', borderRadius: 8, padding: '10px 16px', fontSize: 13, lineHeight: 1.5, color: '#ffe2a8', zIndex: 491, boxShadow: '0 0 24px rgba(255,170,0,0.25)', animation: 'fadeIn 0.4s ease', pointerEvents: 'none' }} key={demoPage}>
        <span style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, color: '#ffaa00', letterSpacing: 1, marginRight: 8 }}>⚡ {step.page.toUpperCase()}</span>
        {step.tip}
      </div>
    </>
  )
}
