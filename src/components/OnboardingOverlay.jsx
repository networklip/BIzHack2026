import { useEffect, useRef, useState } from 'react'
import { useGridStore } from '../store'

const STEPS = [
  {
    title: 'AI Made Visible',
    body: 'GridPulse runs five models over a smart-meter network of Indian households: demand forecasting, anomaly detection, behaviour clustering, peak-load prediction and bill estimation. The home page shows each one live.',
    action: ['SEE THE MODELS', (s) => s.setPage('hero')],
  },
  {
    title: 'An Ops Story You Can Replay',
    body: 'The operator briefing tells you what matters right now. Scrub the timeline (or press ← →) to replay any hour — buildings, stress and charts follow. Press L to snap back to live.',
    action: ['OPEN CITY VIEW', (s) => s.setPage('city')],
  },
  {
    title: 'Ask “What If?”',
    body: 'On any household, the bill simulator shows what a tariff switch, shifting evening load, rooftop solar or an efficiency retrofit would save. On Grid Stress, plan load shedding and watch the gauge respond.',
    action: ['TRY THE SIMULATOR', (s) => s.openHousehold(5)],
  },
  {
    title: 'Command Everything',
    body: 'Press Ctrl/⌘ + K to jump to any page, household or city. Press ? for every shortcut, or D for a hands-free guided tour. Filtered views are in the URL, so you can share them.',
    action: ['OPEN COMMAND PALETTE', (s) => s.setCommandPaletteOpen(true)],
  },
]

export function OnboardingOverlay() {
  const onboardingSeen = useGridStore(s => s.onboardingSeen)
  const dismissOnboarding = useGridStore(s => s.dismissOnboarding)
  const dataSource = useGridStore(s => s.dataSource)
  const [step, setStep] = useState(0)
  const primaryRef = useRef(null)

  useEffect(() => {
    if (onboardingSeen) return
    setStep(0)
    function handleKey(e) {
      if (e.key === 'Escape') dismissOnboarding()
      if (e.key === 'ArrowRight') setStep(v => Math.min(v + 1, STEPS.length - 1))
      if (e.key === 'ArrowLeft') setStep(v => Math.max(v - 1, 0))
    }
    document.addEventListener('keydown', handleKey, true)
    return () => document.removeEventListener('keydown', handleKey, true)
  }, [onboardingSeen, dismissOnboarding])

  useEffect(() => {
    if (!onboardingSeen) primaryRef.current?.focus()
  }, [onboardingSeen, step])

  if (onboardingSeen) return null

  const isLast = step === STEPS.length - 1
  const current = STEPS[step]
  const btn = (color) => ({ padding: '9px 14px', minHeight: 34, borderRadius: 4, border: `1px solid ${color}55`, background: `${color}22`, color, cursor: 'pointer', fontSize: 10, fontWeight: 700, letterSpacing: 0.5 })

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9997, background: 'rgba(2, 12, 24, 0.78)', backdropFilter: 'blur(14px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="onboarding-title" aria-describedby="onboarding-body" style={{ width: 'min(640px, 100%)', borderRadius: 8, background: 'linear-gradient(135deg, rgba(0,212,255,0.12), rgba(0,0,0,0.72))', border: '1px solid rgba(0,212,255,0.24)', boxShadow: '0 24px 80px rgba(2,10,20,0.55), 0 0 50px rgba(0,212,255,0.08)', overflow: 'hidden' }}>
        <div style={{ padding: '18px 20px', borderBottom: '1px solid rgba(0,212,255,0.12)' }}>
          <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, letterSpacing: 1.6, color: '#00ffcc', marginBottom: 8 }}>
            GRIDPULSE QUICK START · {step + 1}/{STEPS.length}
          </div>
          <h2 id="onboarding-title" style={{ fontFamily: 'Orbitron, monospace', fontSize: 22, fontWeight: 900, color: '#eafcff', margin: 0 }}>{current.title}</h2>
        </div>

        <div style={{ padding: '22px 20px' }}>
          <p id="onboarding-body" style={{ fontSize: 14, lineHeight: 1.7, color: 'rgba(224,244,255,0.85)', margin: 0 }}>{current.body}</p>
          {step === 0 && dataSource !== 'live' && (
            <p style={{ fontSize: 12, lineHeight: 1.6, color: '#ffaa00', margin: '12px 0 0' }}>
              ◌ No live meter backend is connected, so the feed you'll see is an on-device simulation — it's labelled SIM in the top bar.
            </p>
          )}
          <button onClick={() => { const run = current.action[1]; dismissOnboarding(); run(useGridStore.getState()) }} style={{ ...btn('#00ff99'), marginTop: 18 }}>
            {current.action[0]} →
          </button>
        </div>

        <div style={{ padding: '14px 20px', borderTop: '1px solid rgba(0,212,255,0.12)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {STEPS.map((s, index) => (
              <button key={s.title} onClick={() => setStep(index)} aria-label={`Step ${index + 1}: ${s.title}`} aria-current={index === step ? 'step' : undefined} style={{ width: index === step ? 22 : 10, height: 10, borderRadius: 5, border: 'none', padding: 0, cursor: 'pointer', background: index === step ? '#00d4ff' : 'rgba(255,255,255,0.22)', transition: 'all 0.2s' }} />
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => dismissOnboarding()} style={btn('#a0b4c4')}>SKIP</button>
            {step > 0 && <button onClick={() => setStep(v => v - 1)} style={btn('#a0b4c4')}>BACK</button>}
            <button ref={primaryRef} onClick={() => (isLast ? dismissOnboarding() : setStep(v => v + 1))} style={btn('#00d4ff')}>
              {isLast ? 'START EXPLORING' : 'NEXT'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
