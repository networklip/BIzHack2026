/**
 * Wrapper for the three WebGL scenes: detects WebGL support, and reports whether the canvas
 * is on screen and the tab is visible so scenes can stop their render loop (frameloop
 * "never") when nobody can see them.
 */
import { useEffect, useRef, useState } from 'react'

let webglSupport = null
export function hasWebGL() {
  if (webglSupport !== null) return webglSupport
  try {
    const c = document.createElement('canvas')
    webglSupport = Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    webglSupport = false
  }
  return webglSupport
}

export function useSceneActive() {
  const ref = useRef(null)
  const [onScreen, setOnScreen] = useState(true)
  const [visible, setVisible] = useState(typeof document === 'undefined' ? true : !document.hidden)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.01 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    const onVis = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])
  return [ref, onScreen && visible]
}
