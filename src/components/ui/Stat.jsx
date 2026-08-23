import { useRef, useState, useEffect } from 'react'

export function Stat({ label, value, unit, color = '#00d4ff', live = false }) {
  const prev = useRef(value)
  const [flash, setFlash] = useState(false)
  useEffect(() => {
    if (live && prev.current !== value) { setFlash(true); setTimeout(() => setFlash(false), 600) }
    prev.current = value
  }, [value, live])
  return (
    <div style={{ background: 'rgba(255,255,255,0.07)', border: `1px solid ${flash ? color : 'rgba(0,212,255,0.2)'}`, borderRadius: 8, padding: '14px', textAlign: 'center', transition: 'all 600ms cubic-bezier(0.34,1.56,0.64,1)', boxShadow: flash ? `0 0 12px ${color}44` : 'none' }}>
      <div style={{ fontSize: 9, fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'rgba(224,244,255,0.4)', marginBottom: 6 }}>{label}</div>
      <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 22, fontWeight: 700, color, textShadow: `0 0 12px ${color}66`, transition: 'color 0.3s' }}>{value}</div>
      {unit && <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.5)', marginTop: 2 }}>{unit}</div>}
    </div>
  )
}
