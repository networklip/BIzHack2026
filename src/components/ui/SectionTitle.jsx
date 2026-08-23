export function SectionTitle({ children }) {
  return (
    <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 11, fontWeight: 700, letterSpacing: '2px', color: '#00ffcc', textTransform: 'uppercase', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ width: 3, height: 14, background: '#00ffcc', borderRadius: 2, boxShadow: '0 0 6px #00ffcc', display: 'inline-block' }} />
      {children}
    </div>
  )
}
