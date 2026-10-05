export function Panel({ children, className = '', style, ...rest }) {
  return (
    <div className={`bg-grid-panel border border-grid-border rounded-lg backdrop-blur-md ${className}`} style={style} {...rest}>
      {children}
    </div>
  )
}
