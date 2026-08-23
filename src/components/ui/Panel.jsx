export function Panel({ children, className = '', style }) {
  return (
    <div className={`bg-grid-panel border border-grid-border rounded-lg backdrop-blur-md ${className}`} style={style}>
      {children}
    </div>
  )
}
