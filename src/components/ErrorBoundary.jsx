/**
 * GridPulse — Error Boundaries
 * Contains crashes per-page and per-3D-canvas.
 */
import { Component } from 'react'
import { COLORS } from '../constants'

// ── Generic Error Boundary ──────────────────────────────────────────────────
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    // Silent in production — would log to Sentry in real prod
    if (import.meta.env?.DEV) {
      console.error('[GridPulse ErrorBoundary]', error, info)
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return this.props.fallback || (
      <DefaultErrorFallback
        onRetry={() => this.setState({ hasError: false, error: null })}
        label={this.props.label}
        error={this.state.error}
      />
    )
  }
}

// ── Page-level Error Fallback ───────────────────────────────────────────────
function DefaultErrorFallback({ onRetry, label, error }) {
  const errorMessage = typeof error?.message === 'string' && error.message
    ? error.message
    : null

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      minHeight: 400, gap: 16, padding: 32, textAlign: 'center',
    }}>
      <div style={{ fontSize: 48, opacity: 0.6 }}>⚠️</div>
      <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 14, fontWeight: 700, color: COLORS.warning }}>
        {label ? `${label} Unavailable` : "Couldn't load data"}
      </div>
      <div style={{ fontSize: 12, color: COLORS.textMuted, maxWidth: 300 }}>
        Something went wrong rendering this section. Check your connection and try again.
      </div>
      {errorMessage && (
        <div style={{
          maxWidth: 560,
          width: '100%',
          textAlign: 'left',
          fontSize: 11,
          lineHeight: 1.5,
          color: '#ffb3b3',
          background: 'rgba(255,68,68,0.08)',
          border: '1px solid rgba(255,68,68,0.3)',
          borderRadius: 8,
          padding: '10px 12px',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          overflowX: 'auto',
        }}>
          <strong style={{ color: '#ff7070' }}>Error:</strong> {errorMessage}
        </div>
      )}
      <button
        onClick={onRetry}
        style={{
          padding: '8px 20px', background: 'rgba(0,212,255,0.1)', border: `1px solid ${COLORS.primary}`,
          borderRadius: 4, color: COLORS.primary, fontFamily: 'Orbitron, monospace', fontSize: 10,
          fontWeight: 700, letterSpacing: 1, cursor: 'pointer', transition: 'all 0.2s',
        }}
        onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,212,255,0.2)'}
        onMouseLeave={e => e.currentTarget.style.background = 'rgba(0,212,255,0.1)'}
      >
        RETRY
      </button>
    </div>
  )
}

// ── 3D / WebGL Fallback ─────────────────────────────────────────────────────
export function ThreeDFallback({ label = '3D Scene', onRetry }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      height: '100%', minHeight: 200, gap: 10, textAlign: 'center',
      background: 'rgba(0,0,0,0.3)', borderRadius: 8,
      border: '1px solid rgba(255,170,0,0.2)',
    }}>
      <div style={{ fontSize: 32, opacity: 0.5 }}>🖥️</div>
      <div style={{ fontSize: 11, color: COLORS.warning, fontFamily: 'Orbitron, monospace', fontWeight: 700 }}>
        3D UNAVAILABLE
      </div>
      <div style={{ fontSize: 10, color: COLORS.textMuted }}>
        {label} requires WebGL — showing 2D fallback
      </div>
      {onRetry && (
        <button onClick={onRetry} style={{
          marginTop: 6, padding: '5px 12px', background: 'rgba(255,170,0,0.1)',
          border: '1px solid rgba(255,170,0,0.4)', borderRadius: 4,
          color: COLORS.warning, fontSize: 9, cursor: 'pointer',
          fontFamily: 'Orbitron, monospace', fontWeight: 700,
        }}>
          RETRY
        </button>
      )}
    </div>
  )
}

// ── Skeleton Screen ─────────────────────────────────────────────────────────
export function Skeleton({ h = 120, w = '100%', radius = 8 }) {
  return (
    <div style={{
      height: h, width: w, borderRadius: radius,
      background: 'linear-gradient(90deg, rgba(0,212,255,0.05) 0%, rgba(0,212,255,0.12) 50%, rgba(0,212,255,0.05) 100%)',
      backgroundSize: '200% 100%',
      animation: 'skeletonShimmer 1.5s ease-in-out infinite',
    }} />
  )
}

// ── 3D Loading State ────────────────────────────────────────────────────────
export function ThreeDLoading({ label = 'Initializing 3D Engine' }) {
  return (
    <div role="status" aria-live="polite" style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      height: '100%', minHeight: 200, gap: 12,
    }}>
      <div style={{ position: 'relative', width: 48, height: 48 }}>
        <div style={{
          position: 'absolute', inset: 0, borderRadius: '50%',
          border: `2px solid transparent`, borderTopColor: COLORS.primary,
          animation: 'spin 1s linear infinite',
        }} />
        <div style={{
          position: 'absolute', inset: 6, borderRadius: '50%',
          border: `2px solid transparent`, borderTopColor: COLORS.secondary,
          animation: 'spin 0.7s linear infinite reverse',
        }} />
      </div>
      <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, color: COLORS.textMuted, letterSpacing: 1 }}>
        {label}...
      </div>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes skeletonShimmer {
          0%, 100% { background-position: 0% 0; }
          50%       { background-position: 100% 0; }
        }
      `}</style>
    </div>
  )
}

// ── Empty State ─────────────────────────────────────────────────────────────
export function EmptyState({ icon = '📭', title = 'No data found', message = 'Try adjusting your filters', onClear, clearLabel = 'Clear Filters' }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: 48, gap: 10, textAlign: 'center',
    }}>
      <div style={{ fontSize: 48, opacity: 0.4 }}>{icon}</div>
      <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 12, fontWeight: 700, color: COLORS.textMuted }}>
        {title}
      </div>
      <div style={{ fontSize: 11, color: COLORS.textDim, maxWidth: 260 }}>{message}</div>
      {onClear && (
        <button onClick={onClear} style={{
          marginTop: 8, padding: '6px 14px', background: 'rgba(0,212,255,0.08)',
          border: `1px solid ${COLORS.borderDim}`, borderRadius: 4,
          color: COLORS.primary, fontSize: 9, cursor: 'pointer',
          fontFamily: 'Orbitron, monospace', fontWeight: 700,
        }}>
          {clearLabel}
        </button>
      )}
    </div>
  )
}
