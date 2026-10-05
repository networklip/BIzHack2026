import { useSyncExternalStore } from 'react'

// One shared, rAF-throttled resize listener for the whole app instead of one per component.
const listeners = new Set()
let width = typeof window !== 'undefined' ? window.innerWidth : 1280
let frame = 0

function onResize() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    if (window.innerWidth === width) return
    width = window.innerWidth
    listeners.forEach((fn) => fn())
  })
}

function subscribe(fn) {
  if (listeners.size === 0) window.addEventListener('resize', onResize)
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
    if (listeners.size === 0) window.removeEventListener('resize', onResize)
  }
}

const getSnapshot = () => width
const getServerSnapshot = () => 1280

export function useViewport() {
  const w = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  return {
    width: w,
    isMobile: w < 720,
    isTablet: w < 1120,
    isDesktop: w >= 1120,
  }
}
