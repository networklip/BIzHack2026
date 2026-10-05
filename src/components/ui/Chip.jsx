/** Toggle/filter chip used for zone, type, metric and tab selectors. */
export function Chip({ active = false, color = '#00d4ff', onClick, children, size = 'sm', title, ...rest }) {
  const pad = size === 'md' ? '6px 14px' : '5px 10px'
  return (
    <button
      type="button"
      aria-pressed={active}
      title={title}
      onClick={onClick}
      style={{
        background: active ? `${color}22` : 'rgba(0,0,0,0.2)',
        border: `1px solid ${active ? color : 'rgba(0,212,255,0.18)'}`,
        color: active ? color : 'rgba(224,244,255,0.62)',
        fontSize: 10,
        fontWeight: 600,
        letterSpacing: 0.5,
        padding: pad,
        minHeight: 28,
        borderRadius: 4,
        cursor: 'pointer',
        transition: 'background 0.2s, border-color 0.2s, color 0.2s',
        whiteSpace: 'nowrap',
        boxShadow: active ? `0 0 8px ${color}33` : 'none',
      }}
      {...rest}
    >
      {children}
    </button>
  )
}

export const ghostButtonStyle = (color = '#00d4ff') => ({
  background: `${color}14`,
  border: `1px solid ${color}55`,
  color,
  fontSize: 10,
  fontWeight: 600,
  padding: '6px 12px',
  minHeight: 28,
  borderRadius: 4,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  whiteSpace: 'nowrap',
})
