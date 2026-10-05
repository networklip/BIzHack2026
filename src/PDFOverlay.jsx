/**
 * GridPulse — PDF Generation Overlay + trigger hook
 */
import { useState, useCallback, useRef } from 'react'
import { useGridStore } from './store'
import { toast } from './hooks/useToast'

export function usePDFReport() {
  const [generating, setGenerating] = useState(false)
  const [progress, setProgress] = useState(0)
  const [step, setStep] = useState('')
  const [error, setError] = useState(null)
  const lastIdx = useRef(null)

  const reset = useCallback(() => {
    setGenerating(false)
    setProgress(0)
    setStep('')
    setError(null)
  }, [])

  const generate = useCallback(async (hhIdx) => {
    lastIdx.current = hhIdx
    setGenerating(true)
    setProgress(0)
    setError(null)
    try {
      const { generatePDFReport } = await import('./pdfReport')
      await generatePDFReport(hhIdx, (stepMsg, pct) => {
        setStep(stepMsg)
        setProgress(pct)
      })
      useGridStore.getState().recordReportGenerated()
      toast.success('PDF report downloaded')
      setTimeout(reset, 700)
    } catch (e) {
      // Keep the overlay up so the error is readable; the user retries or closes it.
      setError(e?.message || 'Unknown error')
    }
  }, [reset])

  const retry = useCallback(() => {
    if (lastIdx.current !== null) generate(lastIdx.current)
  }, [generate])

  return { generating, progress, step, error, generate, retry, dismiss: reset }
}

export function PDFProgressOverlay({ generating, progress, step, error, onRetry, onDismiss }) {
  if (!generating) return null

  return (
    <div role="status" aria-live="polite" style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(5,10,20,0.85)',
      backdropFilter: 'blur(8px)',
      zIndex: 10000,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}>
      <div style={{
        background: 'rgba(10,20,40,0.98)',
        border: `1px solid ${error ? 'rgba(255,68,68,0.4)' : 'rgba(0,212,255,0.3)'}`,
        borderRadius: 8,
        padding: '32px 40px',
        textAlign: 'center',
        width: 'min(360px, calc(100vw - 32px))',
      }}>
        {/* Animated icon */}
        <div style={{
          fontSize: 36,
          marginBottom: 16,
          animation: error ? 'none' : 'pdfSpin 2s linear infinite',
          display: 'inline-block',
        }}>{error ? '⚠️' : '📄'}</div>

        <div style={{
          fontFamily: 'Orbitron, monospace',
          fontSize: 12,
          fontWeight: 700,
          color: error ? '#ff4444' : '#00d4ff',
          letterSpacing: 2,
          marginBottom: 8,
        }}>{error ? 'PDF REPORT FAILED' : 'GENERATING PDF REPORT'}</div>

        <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.6)', marginBottom: 20, minHeight: 18 }}>
          {error || step}
        </div>

        {/* Progress bar */}
        <div style={{
          height: 6,
          background: 'rgba(255,255,255,0.08)',
          borderRadius: 3,
          overflow: 'hidden',
          marginBottom: 8,
        }}>
          <div style={{
            height: '100%',
            width: `${progress}%`,
            background: 'linear-gradient(90deg, #00d4ff, #00ffcc)',
            borderRadius: 3,
            transition: 'width 0.4s ease',
            boxShadow: '0 0 8px rgba(0,212,255,0.6)',
          }} />
        </div>
        <div style={{
          fontFamily: 'Orbitron, monospace',
          fontSize: 11,
          color: '#00ffcc',
        }}>{progress}%</div>

        {error && (
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 8 }}>
            {onRetry && <button onClick={onRetry} style={{ background: 'rgba(0,212,255,0.15)', border: '1px solid #00d4ff', color: '#00d4ff', borderRadius: 4, padding: '7px 14px', cursor: 'pointer', fontSize: 11, fontWeight: 700 }}>Retry</button>}
            {onDismiss && <button autoFocus onClick={onDismiss} style={{ background: 'transparent', border: '1px solid rgba(224,244,255,0.3)', color: 'rgba(224,244,255,0.8)', borderRadius: 4, padding: '7px 14px', cursor: 'pointer', fontSize: 11, fontWeight: 700 }}>Close</button>}
          </div>
        )}

        {/* Steps */}
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {['Fetching data…', 'Generating AI insights…', 'Rendering charts…', 'Building PDF pages…', 'Finalising report…'].map((s, i) => {
            const stepPct = (i + 1) * 20
            const done = progress >= stepPct
            const active = progress >= stepPct - 20 && progress < stepPct
            return (
              <div key={s} style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 10,
                color: done ? '#00ff88' : active ? '#00d4ff' : 'rgba(224,244,255,0.3)',
                transition: 'color 0.3s',
              }}>
                <span>{done ? '✓' : active ? '◉' : '○'}</span>
                {s}
              </div>
            )
          })}
        </div>
      </div>

      <style>{`
        @keyframes pdfSpin {
          0% { transform: rotate(-5deg); }
          25% { transform: rotate(5deg); }
          50% { transform: rotate(-5deg); }
          75% { transform: rotate(5deg); }
          100% { transform: rotate(-5deg); }
        }
      `}</style>
    </div>
  )
}
