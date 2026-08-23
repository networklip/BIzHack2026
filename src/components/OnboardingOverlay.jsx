import { useState } from 'react'
import { useGridStore } from '../store'

const STEPS = [
  {
    title: 'A Real Ops Story',
    body: 'Use the dashboard like a control room: watch the operator briefing, then replay the grid hour by hour for walkthroughs or demos.',
  },
  {
    title: 'Command Everything',
    body: 'Press Ctrl/Cmd + K to jump between pages, filter zones, switch replay mode, or focus a city without hunting through the nav.',
  },
  {
    title: 'Replay + Share',
    body: 'The timeline scrubber and URL state now work together, so filtered views and drilldowns can be sent as shareable links.',
  },
  {
    title: 'Drill Down Faster',
    body: 'Use the globe as your global signal board, then hop straight into analytics, comparison, or stress monitoring with city context preserved.',
  },
]

export function OnboardingOverlay() {
  const onboardingSeen = useGridStore(s => s.onboardingSeen)
  const dismissOnboarding = useGridStore(s => s.dismissOnboarding)
  const setCommandPaletteOpen = useGridStore(s => s.setCommandPaletteOpen)
  const setPage = useGridStore(s => s.setPage)
  const setTimelineMode = useGridStore(s => s.setTimelineMode)
  const [step, setStep] = useState(0)

  if (onboardingSeen) return null

  const isLast = step === STEPS.length - 1
  const current = STEPS[step]

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9997,
        background: 'rgba(2, 12, 24, 0.78)',
        backdropFilter: 'blur(14px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          width: 'min(640px, 100%)',
          borderRadius: 20,
          background: 'linear-gradient(135deg, rgba(0,212,255,0.12), rgba(0,0,0,0.72))',
          border: '1px solid rgba(0,212,255,0.24)',
          boxShadow: '0 24px 80px rgba(0,0,0,0.48)',
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '18px 20px', borderBottom: '1px solid rgba(0,212,255,0.12)' }}>
          <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, letterSpacing: 1.6, color: '#00ffcc', marginBottom: 8 }}>
            GRIDPULSE QUICK START
          </div>
          <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 22, fontWeight: 900, color: '#eafcff' }}>
            {current.title}
          </div>
        </div>

        <div style={{ padding: '22px 20px' }}>
          <div style={{ fontSize: 13, lineHeight: 1.7, color: 'rgba(224,244,255,0.82)' }}>
            {current.body}
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 20, flexWrap: 'wrap' }}>
            <button
              onClick={() => setCommandPaletteOpen(true)}
              style={{ padding: '8px 12px', borderRadius: 999, border: '1px solid rgba(0,212,255,0.32)', background: 'rgba(0,212,255,0.14)', color: '#00d4ff', cursor: 'pointer', fontSize: 10, fontWeight: 700 }}
            >
              OPEN COMMAND PALETTE
            </button>
            <button
              onClick={() => {
                setTimelineMode('replay')
                setPage('globe')
              }}
              style={{ padding: '8px 12px', borderRadius: 999, border: '1px solid rgba(0,255,153,0.32)', background: 'rgba(0,255,153,0.14)', color: '#00ff99', cursor: 'pointer', fontSize: 10, fontWeight: 700 }}
            >
              OPEN REPLAY GLOBE
            </button>
          </div>
        </div>

        <div style={{ padding: '16px 20px', borderTop: '1px solid rgba(0,212,255,0.12)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {STEPS.map((_, index) => (
              <div key={index} style={{ width: index === step ? 20 : 8, height: 8, borderRadius: 999, background: index === step ? '#00d4ff' : 'rgba(255,255,255,0.2)', transition: 'all 0.2s' }} />
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => dismissOnboarding()}
              style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(0,0,0,0.2)', color: 'rgba(224,244,255,0.72)', cursor: 'pointer', fontSize: 10, fontWeight: 700 }}
            >
              SKIP
            </button>
            <button
              onClick={() => {
                if (isLast) dismissOnboarding()
                else setStep((value) => value + 1)
              }}
              style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid rgba(0,212,255,0.32)', background: 'rgba(0,212,255,0.14)', color: '#00d4ff', cursor: 'pointer', fontSize: 10, fontWeight: 700 }}
            >
              {isLast ? 'START EXPLORING' : 'NEXT'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
