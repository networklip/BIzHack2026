/**
 * The single onboarding path: a 60-second guided tour across the eight pages, with a caption
 * bar that sits above the phone bottom bar. D toggles, ← → step, P pauses, Esc exits.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
import { useGridStore } from '../store'
import { IconButton, ProgressBar } from '../components/ui'

const STEP_MS = 7500
export const TOUR_STEPS = [
  { page: 'home', title: 'Your home, live', tip: 'Today’s use against your usual day, the bill so far this month, your rank — and five AI models running on the fleet.' },
  { page: 'city', title: 'The 3D city', tip: 'One building per smart meter; height is the draw right now. Replay the last 24 hours from the clock in the status strip.' },
  { page: 'stress', title: 'Grid stress', tip: 'Feeder load, a load-shedding planner and alert triage. Trigger a scenario and watch the detector raise and resolve alerts.' },
  { page: 'map', title: 'The fleet on the map', tip: 'Seven Indian cities, sized by live load. Pick one to filter the City view to its meters.' },
  { page: 'analytics', title: 'Real models, real metrics', tip: 'Holt-Winters forecast with a “now” line, anomaly detection on observed data, k-means clusters, and a backtested scorecard.' },
  { page: 'households', title: 'Every household', tip: 'One list, two views: a sortable table or efficiency gauges. Select up to three to compare their curves.' },
  { page: 'household', title: 'One household in depth', tip: 'Usage, the bill simulator and scheduler, a monthly target with a savings plan, model insights, and a shareable report.' },
  { page: 'community', title: 'Community', tip: 'A weekly leaderboard and challenges computed from the simulated history — join one and track real progress.' },
]

export function GuidedTour({ phone }) {
  const demoMode = useGridStore((s) => s.demoMode)
  const step = useGridStore((s) => s.demoPage)
  const setStep = useGridStore((s) => s.setDemoPage)
  const toggle = useGridStore((s) => s.toggleDemoMode)
  const setPage = useGridStore((s) => s.setPage)
  const [paused, setPaused] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const elapsedRef = useRef(0) // survives a pause; reset on every step
  const n = TOUR_STEPS.length
  const go = useCallback((d) => setStep((useGridStore.getState().demoPage + d + n) % n), [setStep, n])

  useEffect(() => {
    if (!demoMode) return
    setPage(TOUR_STEPS[step].page)
    elapsedRef.current = 0
    setElapsed(0)
  }, [demoMode, step, setPage])

  useEffect(() => {
    if (!demoMode || paused) return undefined
    const startedAt = Date.now() - elapsedRef.current
    const t = setInterval(() => {
      const e = Date.now() - startedAt
      elapsedRef.current = e
      if (e >= STEP_MS) {
        const next = useGridStore.getState().demoPage + 1
        if (next >= n) toggle()
        else setStep(next)
      } else setElapsed(e)
    }, 120)
    return () => clearInterval(t)
  }, [demoMode, paused, step, n, setStep, toggle])

  useEffect(() => { if (demoMode) setPaused(false) }, [demoMode])

  useEffect(() => {
    if (!demoMode) return undefined
    function onKey(e) {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return
      if (e.key === 'Escape') toggle()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'p' || e.key === 'P') setPaused((p) => !p)
      else return
      e.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [demoMode, go, toggle])

  if (!demoMode) return null
  const s = TOUR_STEPS[step]
  return (
    <section aria-label="Guided tour" className={`fixed z-50 left-2 right-2 sm:left-auto sm:right-4 sm:w-[440px] gp-panel bg-raised p-4 border-line-strong ${phone ? 'bottom-[64px]' : 'bottom-4'}`}>
      <div className="flex items-start justify-between gap-3">
        <div aria-live="polite">
          <div className="gp-label">Tour · {step + 1} of {n}</div>
          <h2 className="text-md font-semibold text-ink mt-1">{s.title}</h2>
        </div>
        <IconButton icon={X} label="End tour" onClick={toggle} />
      </div>
      <p className="gp-body mt-1">{s.tip}</p>
      <ProgressBar className="mt-3" value={elapsed} max={STEP_MS} label="Time on this step" />
      <div className="flex justify-between items-center mt-3">
        <span className="gp-caption">{phone ? '' : '← → step · P pause · Esc exit'}</span>
        <div className="flex gap-1">
          <IconButton icon={ChevronLeft} label="Previous step" onClick={() => go(-1)} />
          <IconButton icon={paused ? Play : Pause} label={paused ? 'Resume tour' : 'Pause tour'} onClick={() => setPaused((p) => !p)} />
          <IconButton icon={ChevronRight} label="Next step" onClick={() => go(1)} />
        </div>
      </div>
    </section>
  )
}
