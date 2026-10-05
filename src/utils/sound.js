/** Short Web Audio chime for critical notifications (Profile → Notifications → Sound alerts). */
let ctx = null
let lastPlayed = 0

export function playAlertChime() {
  if (typeof window === 'undefined') return
  const now = Date.now()
  if (now - lastPlayed < 1500) return // don't stack chimes during an anomaly burst
  lastPlayed = now
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    ctx = ctx || new AudioCtx()
    if (ctx.state === 'suspended') ctx.resume()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.2)
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.22)
  } catch {
    // Audio is a nice-to-have; browsers may block it before a user gesture.
  }
}
