import { useRef, useState, useEffect } from 'react'

export function Stat({ label, value, unit, color = '#00d4ff', live = false, hint }) {
  const prev = useRef(value)
  const [flash, setFlash] = useState(false)
  useEffect(() => {
    if (!live || prev.current === value) return
    prev.current = value
    setFlash(true)
    const t = setTimeout(() => setFlash(false), 600)
    return () => clearTimeout(t)
  }, [value, live])
  return (
    <div title={hint} style={{ background: 'rgba(255,255,255,0.07)', border: `1px solid ${flash ? color : 'rgba(0,212,255,0.2)'}`, borderRadius: 8, padding: '14px', textAlign: 'center', transition: 'border-color 600ms ease-out, box-shadow 600ms ease-out', boxShadow: flash ? `0 0 12px ${color}44` : 'none', height: '100%' }}>
      <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'rgba(224,244,255,0.5)', marginBottom: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        {live && <span aria-hidden="true" style={{ width: 5, height: 5, borderRadius: '50%', background: color, boxShadow: `0 0 6px ${color}` }} />}
        {label}
      </div>
      <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 22, fontWeight: 700, color, textShadow: `0 0 12px ${color}66`, transition: 'color 0.3s', fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      {unit && <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.55)', marginTop: 2 }}>{unit}</div>}
    </div>
  )
}
