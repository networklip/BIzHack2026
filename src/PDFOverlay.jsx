/**
 * PDF report trigger + progress dialog. Progress reflects real work (each step reports when
 * it finishes) rather than timed delays.
 */
import { useState, useCallback, useEffect, useRef } from 'react'
import { CheckCircle2, Circle, Loader2, RotateCcw } from 'lucide-react'
import { useGridStore } from './store'
import { toast } from './hooks/useToast'
import { Dialog, Button, ProgressBar, cx } from './components/ui'

export const PDF_STEPS = ['Computing the report', 'Writing the summary', 'Drawing pages', 'Saving the file']

export function usePDFReport() {
  const [generating, setGenerating] = useState(false)
  const [progress, setProgress] = useState(0)
  const [step, setStep] = useState(0)
  const [error, setError] = useState(null)
  const lastIdx = useRef(null)
  const closeTimer = useRef(null)
  useEffect(() => () => clearTimeout(closeTimer.current), [])

  const reset = useCallback(() => { setGenerating(false); setProgress(0); setStep(0); setError(null) }, [])

  const generate = useCallback(async (hhIdx) => {
    lastIdx.current = hhIdx
    setGenerating(true)
    setProgress(0)
    setStep(0)
    setError(null)
    try {
      const { generatePDFReport } = await import('./pdfReport')
      const s = useGridStore.getState()
      await generatePDFReport(hhIdx, { scenarios: s.scenarios, brand: s.settings?.export?.brandingName }, (k) => { setStep(k); setProgress(Math.round(((k + 1) / PDF_STEPS.length) * 100)) })
      useGridStore.getState().recordReportGenerated()
      toast.success('PDF report downloaded')
      closeTimer.current = setTimeout(reset, 600)
    } catch (e) {
      setError(e?.message || 'Unknown error')
    }
  }, [reset])

  const retry = useCallback(() => { if (lastIdx.current !== null) generate(lastIdx.current) }, [generate])
  return { generating, progress, step, error, generate, retry, dismiss: reset }
}

export function PDFProgressOverlay({ generating, progress, step, error, onRetry, onDismiss }) {
  return (
    <Dialog
      open={generating}
      onClose={onDismiss}
      title={error ? 'The PDF report failed' : 'Generating PDF report'}
      footer={error ? <><Button variant="ghost" onClick={onDismiss}>Close</Button><Button icon={RotateCcw} onClick={onRetry}>Retry</Button></> : null}
    >
      <div aria-live="polite">
        {error ? <p className="text-sm text-critical">{error}</p> : (
          <>
            <ProgressBar value={progress} label="Report progress" />
            <ul className="grid gap-2 mt-4">
              {PDF_STEPS.map((s, k) => {
                const done = k < step || progress >= 100
                const active = k === step && progress < 100
                const Icon = done ? CheckCircle2 : active ? Loader2 : Circle
                return (
                  <li key={s} className={cx('flex items-center gap-2 text-sm', done ? 'text-good' : active ? 'text-cyan' : 'text-dim')}>
                    <Icon size={16} aria-hidden="true" className={active ? 'animate-spin' : undefined} />{s}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
    </Dialog>
  )
}
