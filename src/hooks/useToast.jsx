/**
 * GridPulse — the one toast implementation.
 * `toast.success('Saved')`, or with an action: `toast.info('Alert resolved', { action: { label: 'Undo', onClick } })`.
 * Rendered once by <ToastContainer /> in the shell, in a polite live region.
 */
import { useState, useCallback, useEffect, useRef } from 'react'
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react'
import { TOAST_DURATION } from '../constants'

let listeners = []
let seq = 0

export function toast(type, message, options = {}) {
  const ev = { id: ++seq, type, message, action: options.action, duration: options.duration }
  listeners.forEach((fn) => fn(ev))
  return ev.id
}
toast.success = (msg, o) => toast('success', msg, o)
toast.info = (msg, o) => toast('info', msg, o)
toast.warning = (msg, o) => toast('warning', msg, o)
toast.error = (msg, o) => toast('error', msg, o)

const STYLE = {
  success: { tone: 'good', Icon: CheckCircle2 },
  info: { tone: 'cyan', Icon: Info },
  warning: { tone: 'warn', Icon: AlertTriangle },
  error: { tone: 'critical', Icon: XCircle },
}

export function useToasts() {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())
  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])
  const resume = useCallback((ev) => {
    clearTimeout(timers.current.get(ev.id))
    const dur = ev.duration || (ev.action ? 6000 : TOAST_DURATION[ev.type] || TOAST_DURATION.info)
    timers.current.set(ev.id, setTimeout(() => dismiss(ev.id), dur))
  }, [dismiss])
  const hold = useCallback((id) => clearTimeout(timers.current.get(id)), [])
  const add = useCallback((ev) => {
    setToasts((prev) => [...prev.slice(-3), ev])
    resume(ev)
  }, [resume])
  useEffect(() => {
    listeners.push(add)
    const pending = timers.current
    return () => {
      listeners = listeners.filter((fn) => fn !== add)
      pending.forEach(clearTimeout)
      pending.clear()
    }
  }, [add])
  return { toasts, dismiss, hold, resume }
}

export function ToastContainer() {
  const { toasts, dismiss, hold, resume } = useToasts()
  return (
    <div role="status" aria-live="polite" className="fixed z-[80] bottom-20 right-4 left-4 sm:left-auto flex flex-col items-end gap-2 pointer-events-none">
      {toasts.map((t) => {
        const { tone, Icon } = STYLE[t.type] || STYLE.info
        return (
          <div key={t.id} className={`gp-toast tone-${tone} pointer-events-auto`} onMouseEnter={() => hold(t.id)} onMouseLeave={() => resume(t)} onFocus={() => hold(t.id)} onBlur={() => resume(t)}>
            <Icon size={18} aria-hidden="true" className="text-tone flex-shrink-0 mt-px" />
            <span className="flex-1">{t.message}</span>
            {t.action && (
              <button type="button" className="gp-btn gp-btn-sm tone-cyan" onClick={() => { t.action.onClick(); dismiss(t.id) }}>
                {t.action.label}
              </button>
            )}
            <button type="button" aria-label="Dismiss notification" className="text-dim hover:text-ink p-2 -m-2" onClick={() => dismiss(t.id)}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
