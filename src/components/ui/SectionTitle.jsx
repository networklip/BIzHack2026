export function SectionTitle({ children, action, as: Tag = 'h2' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
      <Tag style={{ fontFamily: 'Orbitron,monospace', fontSize: 11, fontWeight: 700, letterSpacing: '2px', color: '#00ffcc', textTransform: 'uppercase', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
        <span aria-hidden="true" style={{ width: 3, height: 14, background: '#00ffcc', borderRadius: 2, boxShadow: '0 0 6px #00ffcc', display: 'inline-block' }} />
        {children}
      </Tag>
      {action}
    </div>
  )
}
