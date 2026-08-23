/**
 * GridPulse — PDF Generation Overlay + trigger hook
 */
import { useState, useCallback } from 'react'
import { toast } from './hooks/useToast'

export function usePDFReport() {
  const [generating, setGenerating] = useState(false)
  const [progress, setProgress] = useState(0)
  const [step, setStep] = useState('')
  const [error, setError] = useState(null)

  const generate = useCallback(async (hhIdx) => {
    setGenerating(true)
    setProgress(0)
    setError(null)
    try {
      const { generatePDFReport } = await import('./pdfReport')
      await generatePDFReport(hhIdx, (stepMsg, pct) => {
        setStep(stepMsg)
        setProgress(pct)
      })
      toast.success('PDF generated successfully')
    } catch (e) {
      setError(e.message)
      toast.error('PDF generation failed — please retry')
    } finally {
      setTimeout(() => {
        setGenerating(false)
        setProgress(0)
        setStep('')
      }, 1000)
    }
  }, [])

  return { generating, progress, step, error, generate }
}

export function PDFProgressOverlay({ generating, progress, step }) {
  if (!generating) return null

  return (
    <div style={{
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
        border: '1px solid rgba(0,212,255,0.3)',
        borderRadius: 12,
        padding: '32px 40px',
        textAlign: 'center',
        width: 360,
      }}>
        {/* Animated icon */}
        <div style={{
          fontSize: 36,
          marginBottom: 16,
          animation: 'pdfSpin 2s linear infinite',
          display: 'inline-block',
        }}>📄</div>

        <div style={{
          fontFamily: 'Orbitron, monospace',
          fontSize: 12,
          fontWeight: 700,
          color: '#00d4ff',
          letterSpacing: 2,
          marginBottom: 8,
        }}>GENERATING PDF REPORT</div>

        <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.6)', marginBottom: 20, minHeight: 18 }}>
          {step}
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
