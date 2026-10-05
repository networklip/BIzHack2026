/**
 * GridPulse — Toast Notification System
 * Lightweight internal toast — no external dependency needed.
 */
import { useState, useCallback, useEffect, useRef } from 'react'
import { TOAST_DURATION, COLORS } from '../constants'

let _toastListeners = []
let _toastId = 0

/** Dispatch a toast from anywhere (without hook) */
export function toast(type, message) {
  const ev = { id: ++_toastId, type, message, ts: Date.now() }
  _toastListeners.forEach(fn => fn(ev))
}
toast.success = (msg) => toast('success', msg)
toast.info    = (msg) => toast('info', msg)
toast.warning = (msg) => toast('warning', msg)
toast.error   = (msg) => toast('error', msg)

/** Hook — place <ToastContainer /> once in App root */
export function useToasts() {
  const [toasts, setToasts] = useState([])

  const add = useCallback((ev) => {
    setToasts(prev => [...prev.slice(-4), ev])
    const dur = TOAST_DURATION[ev.type] || TOAST_DURATION.info
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== ev.id)), dur)
  }, [])

  useEffect(() => {
    _toastListeners.push(add)
    return () => { _toastListeners = _toastListeners.filter(fn => fn !== add) }
  }, [add])

  return toasts
}

const TOAST_STYLES = {
  success: { border: COLORS.success,  icon: '✅', bg: 'rgba(0,255,136,0.12)' },
  info:    { border: COLORS.primary,  icon: 'ℹ️', bg: 'rgba(0,212,255,0.12)' },
  warning: { border: COLORS.warning,  icon: '⚠️', bg: 'rgba(255,170,0,0.12)' },
  error:   { border: COLORS.critical, icon: '❌', bg: 'rgba(255,68,68,0.14)'  },
}

export function ToastContainer() {
  const toasts = useToasts()

  return (
    <div style={{
      position: 'fixed', top: 64, right: 16, zIndex: 10000,
      display: 'flex', flexDirection: 'column', gap: 8,
      pointerEvents: 'none',
    }}>
      {toasts.map(t => {
        const s = TOAST_STYLES[t.type] || TOAST_STYLES.info
        return (
          <div key={t.id} style={{
            background: s.bg,
            border: `1px solid ${s.border}66`,
            borderLeft: `3px solid ${s.border}`,
            borderRadius: 8,
            padding: '10px 14px',
            color: '#e0f4ff',
            fontSize: 12,
            fontFamily: 'Inter, sans-serif',
            fontWeight: 500,
            backdropFilter: 'blur(12px)',
            boxShadow: `0 4px 20px rgba(2,10,20,0.4), 0 0 16px ${s.border}22`,
            maxWidth: 320,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            animation: 'toastIn 0.3s ease',
            pointerEvents: 'auto',
          }}>
            <span>{s.icon}</span>
            <span>{t.message}</span>
          </div>
        )
      })}
      <style>{`
        @keyframes toastIn {
          from { opacity: 0; transform: translateX(20px); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  )
}
