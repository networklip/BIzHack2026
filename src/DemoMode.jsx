/**
 * GridPulse — Demo Mode Tour
 * Auto-cycles all 11 pages with tooltip captions. Press D to toggle.
 */
import { useEffect, useRef } from 'react'
import { useGridStore } from './store'

const DEMO_PAGES = ['hero','city','analytics','heatmap','comparison','detail','efficiency','stress','globe','leaderboard','challenges']
const DEMO_CAPTIONS = [
  { page: 'hero',        tip: 'Live grid stats updating in real-time', x: '50%', y: '85%' },
  { page: 'city',        tip: '15 households. Every building is live data.', x: '60%', y: '20%' },
  { page: 'analytics',   tip: 'LSTM neural network. 24hr demand forecast.', x: '30%', y: '60%' },
  { page: 'heatmap',     tip: '168 hours of consumption. One 3D terrain.', x: '70%', y: '25%' },
  { page: 'comparison',  tip: 'Full fleet comparison. Click any bar.', x: '50%', y: '55%' },
  { page: 'detail',      tip: '5 AI models. One household. Complete picture.', x: '40%', y: '70%' },
  { page: 'efficiency',  tip: 'Fleet efficiency at a glance. All 15 households.', x: '50%', y: '30%' },
  { page: 'stress',      tip: 'Live grid stress. Real-time anomaly feed.', x: '30%', y: '50%' },
  { page: 'globe',       tip: 'Global grid globe — full world view with city hotspots.', x: '65%', y: '30%' },
  { page: 'leaderboard', tip: 'Gamified efficiency — top households compete.', x: '50%', y: '40%' },
  { page: 'challenges',  tip: '5 live energy challenges. Real countdown timers.', x: '50%', y: '60%' },
]

export function DemoModeTour() {
  const demoMode = useGridStore(s => s.demoMode)
  const demoPage = useGridStore(s => s.demoPage)
  const currentPage = useGridStore(s => s.currentPage)
  const setPage = useGridStore(s => s.setPage)
  const advanceDemoPage = useGridStore(s => s.advanceDemoPage)
  const addMessage = useGridStore(s => s.addMessage)
  const setChatOpen = useGridStore(s => s.setChatOpen)
  const timerRef = useRef(null)
  const idleRef = useRef(null)
  const pausedRef = useRef(false)

  // Auto-advance every 8 seconds
  useEffect(() => {
    if (!demoMode) return
    clearTimeout(timerRef.current)

    timerRef.current = setTimeout(() => {
      if (!pausedRef.current) {
        advanceDemoPage()
      }
    }, 8000)

    return () => clearTimeout(timerRef.current)
  }, [demoMode, demoPage, advanceDemoPage])

  // Sync page with demo page
  useEffect(() => {
    if (!demoMode) return
    const page = DEMO_PAGES[demoPage]
    if (page !== currentPage) setPage(page)
  }, [demoMode, demoPage, setPage]) // eslint-disable-line

  // On demo mode start: send AI greeting
  useEffect(() => {
    if (!demoMode) return
    setChatOpen(true)
    addMessage({
      role: 'assistant',
      content: '👋 Welcome to GridPulse! I\'m your AI energy copilot. Ask me anything about your grid data — I\'m watching 15 households in real-time.',
      timestamp: new Date().toISOString(),
      page: 'hero',
    })
  }, [demoMode]) // eslint-disable-line

  // Pause on user interaction, resume after 15s
  useEffect(() => {
    if (!demoMode) return
    function handleInteract() {
      pausedRef.current = true
      clearTimeout(idleRef.current)
      idleRef.current = setTimeout(() => { pausedRef.current = false }, 15000)
    }
    window.addEventListener('mousemove', handleInteract)
    window.addEventListener('keydown', handleInteract)
    window.addEventListener('click', handleInteract)
    return () => {
      window.removeEventListener('mousemove', handleInteract)
      window.removeEventListener('keydown', handleInteract)
      window.removeEventListener('click', handleInteract)
    }
  }, [demoMode])

  if (!demoMode) return null

  const caption = DEMO_CAPTIONS[demoPage]

  return (
    <>
      {/* Amber demo banner */}
      <div style={{
        position: 'fixed',
        top: 52,
        left: 0,
        right: 0,
        height: 28,
        background: 'rgba(255,170,0,0.15)',
        borderBottom: '1px solid rgba(255,170,0,0.4)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        zIndex: 490,
        fontFamily: 'Orbitron, monospace',
        fontSize: 9,
        color: '#ffaa00',
        letterSpacing: 1.5,
      }}>
        <span style={{ animation: 'pulse 2s ease-in-out infinite', display: 'inline-block' }}>◉</span>
        DEMO MODE ACTIVE — AUTO-TOUR IN PROGRESS
        <span style={{ color: 'rgba(255,170,0,0.5)', fontSize: 8 }}>Press D to exit · Click anywhere to pause</span>
        {/* Progress dots */}
        <div style={{ display: 'flex', gap: 3 }}>
          {DEMO_PAGES.map((_, i) => (
            <div key={i} style={{
              width: i === demoPage ? 14 : 5,
              height: 5,
              borderRadius: 3,
              background: i === demoPage ? '#ffaa00' : 'rgba(255,170,0,0.3)',
              transition: 'all 0.3s ease',
            }} />
          ))}
        </div>
      </div>

      {/* Tooltip caption bubble */}
      <div style={{
        position: 'fixed',
        left: caption.x,
        top: caption.y,
        transform: 'translate(-50%, -50%)',
        background: 'rgba(5,10,20,0.92)',
        border: '1px solid #ffaa00',
        borderRadius: 8,
        padding: '10px 16px',
        fontFamily: 'Orbitron, monospace',
        fontSize: 11,
        fontWeight: 700,
        color: '#ffaa00',
        letterSpacing: 0.5,
        zIndex: 491,
        whiteSpace: 'nowrap',
        boxShadow: '0 0 20px rgba(255,170,0,0.3)',
        animation: 'fadeInUp 0.5s ease',
        pointerEvents: 'none',
      }}>
        ⚡ {caption.tip}
      </div>

      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
        @keyframes fadeInUp { from{opacity:0;transform:translate(-50%,calc(-50%+12px))} to{opacity:1;transform:translate(-50%,-50%)} }
      `}</style>
    </>
  )
}
