import { useEffect, useRef } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

let lockCount = 0

/**
 * Modal behaviour for Dialog, Drawer, the command palette and the chat sheet:
 * traps Tab inside `ref`, closes on Escape, locks page scroll, and restores focus to
 * whatever had it before opening. Returns the ref to attach to the container.
 */
export function useFocusTrap(open, onClose, { initialFocus, lockScroll = true } = {}) {
  const ref = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return undefined
    const previous = document.activeElement
    const node = ref.current
    const focusables = () => [...(node?.querySelectorAll(FOCUSABLE) || [])].filter((el) => el.offsetParent !== null || el === document.activeElement)

    const first = (initialFocus && node?.querySelector(initialFocus)) || focusables()[0] || node
    first?.focus?.() // at once: waiting a frame drops the first letters of a fast typist

    if (lockScroll) {
      lockCount++
      document.body.style.overflow = 'hidden'
    }

    function onKey(e) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current?.()
        return
      }
      if (e.key !== 'Tab' || !node) return
      const items = focusables()
      if (!items.length) { e.preventDefault(); node.focus(); return }
      const firstEl = items[0]
      const lastEl = items[items.length - 1]
      if (e.shiftKey && (document.activeElement === firstEl || !node.contains(document.activeElement))) {
        e.preventDefault(); lastEl.focus()
      } else if (!e.shiftKey && (document.activeElement === lastEl || !node.contains(document.activeElement))) {
        e.preventDefault(); firstEl.focus()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      if (lockScroll && --lockCount <= 0) { lockCount = 0; document.body.style.overflow = '' }
      if (previous && typeof previous.focus === 'function' && document.contains(previous)) previous.focus()
    }
  }, [open, initialFocus, lockScroll])

  return ref
}
