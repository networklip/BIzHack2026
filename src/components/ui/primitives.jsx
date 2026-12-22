/**
 * GridPulse UI primitives. Styling lives in src/index.css (@layer components) and resolves
 * to the token layer; components take a `tone` (cyan | teal | violet | good | warn | high |
 * critical | gold | muted) rather than colours.
 */
import { forwardRef, useEffect, useId, useRef, useState, cloneElement, isValidElement } from 'react'
import { createPortal } from 'react-dom'
import { Inbox } from 'lucide-react'
import { useFocusTrap } from './useFocusTrap'

const cx = (...c) => c.filter(Boolean).join(' ')
export const toneClass = (tone = 'cyan') => `tone-${tone}`

// ─── Buttons ───────────────────────────────────────────────────────────────────

export const Button = forwardRef(function Button(
  { tone = 'cyan', variant = 'primary', size, icon: Icon, iconRight: IconRight, block, className, children, type = 'button', ...rest },
  ref,
) {
  const t = variant === 'danger' ? 'critical' : tone
  return (
    <button ref={ref} type={type} className={cx('gp-btn', toneClass(t), variant === 'ghost' && 'gp-btn-ghost', size === 'sm' && 'gp-btn-sm', block && 'gp-btn-block', className)} {...rest}>
      {Icon && <Icon size={16} aria-hidden="true" />}
      {children}
      {IconRight && <IconRight size={16} aria-hidden="true" />}
    </button>
  )
})

/** Square icon-only button. `label` is required: it becomes the accessible name and tooltip. */
export const IconButton = forwardRef(function IconButton({ icon: Icon, label, tone = 'cyan', variant = 'ghost', badge, className, ...rest }, ref) {
  return (
    <button ref={ref} type="button" aria-label={label} title={label} className={cx('gp-btn gp-icon-btn relative', toneClass(tone), variant === 'ghost' && 'gp-btn-ghost', className)} {...rest}>
      <Icon size={18} aria-hidden="true" />
      {badge ? <span aria-hidden="true" className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-critical text-void text-label flex items-center justify-center font-bold tracking-normal">{badge > 99 ? '99+' : badge}</span> : null}
    </button>
  )
})

/** Toggle chip (filters, segmented choices). */
export function Chip({ active = false, tone = 'cyan', icon: Icon, className, children, ...rest }) {
  return (
    <button type="button" aria-pressed={active} className={cx('gp-chip', toneClass(tone), className)} {...rest}>
      {Icon && <Icon size={14} aria-hidden="true" />}
      {children}
    </button>
  )
}

/** Group of mutually exclusive chips. */
export function ChipGroup({ label, options, value, onChange, tone = 'cyan', className }) {
  return (
    <div role="group" aria-label={label} className={cx('flex flex-wrap gap-2', className)}>
      {options.map((o) => {
        const opt = typeof o === 'string' ? { value: o, label: o } : o
        return <Chip key={opt.value} active={value === opt.value} tone={opt.tone || tone} icon={opt.icon} onClick={() => onChange(opt.value)}>{opt.label}</Chip>
      })}
    </div>
  )
}

export function Badge({ tone = 'cyan', dot, live, icon: Icon, className, children, ...rest }) {
  return (
    <span className={cx('gp-badge', toneClass(tone), className)} {...rest}>
      {dot && <span aria-hidden="true" className={cx('gp-dot', live && 'gp-dot-live')} />}
      {Icon && <Icon size={12} aria-hidden="true" />}
      {children}
    </span>
  )
}

// ─── Layout ────────────────────────────────────────────────────────────────────

export function Panel({ as: Tag = 'section', padded = true, tone, className, children, ...rest }) {
  return (
    <Tag className={cx('gp-panel', padded && 'gp-panel-pad', tone && `${toneClass(tone)} border-tone`, className)} {...rest}>
      {children}
    </Tag>
  )
}

/** Panel heading: ticked title (h2 by default) with an optional action slot. */
export function PanelHeader({ title, as: Tag = 'h2', action, description, className, id }) {
  return (
    <div className={cx('mb-3', className)}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Tag id={id} className="gp-h2 gp-section-title">{title}</Tag>
        {action}
      </div>
      {description && <p className="gp-caption mt-1">{description}</p>}
    </div>
  )
}

/** Every page opens with this: a real h1, a one-line description and an actions slot. */
export function PageHeader({ title, description, meta, actions }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 mb-4">
      <div className="min-w-0 flex-1 basis-[320px]">
        <h1 className="gp-h1">{title}</h1>
        {meta && <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-sm text-muted">{meta}</div>}
        {description && <p className="gp-body mt-1 max-w-[88ch] text-pretty">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

// ─── Readouts ──────────────────────────────────────────────────────────────────

const STATUS_TONES = new Set(['good', 'warn', 'high', 'critical', 'gold'])

/**
 * Numeric readout. The figure takes the tone's colour only when the tone is a status, so a
 * coloured number always means something. The border flashes when `live` and the value changes.
 */
export function Stat({ label, value, unit, tone = 'cyan', live = false, hint, icon: Icon, className, children }) {
  const prev = useRef(value)
  const [flash, setFlash] = useState(false)
  useEffect(() => {
    if (!live || prev.current === value) return undefined
    prev.current = value
    setFlash(true)
    const t = setTimeout(() => setFlash(false), 600)
    return () => clearTimeout(t)
  }, [value, live])
  return (
    <div className={cx('gp-panel gp-stat', toneClass(tone), flash && 'gp-stat-flash', className)} title={hint}>
      <div className="gp-label flex items-center gap-2">
        {live && <span aria-hidden="true" className="gp-dot text-tone" />}
        {Icon && <Icon size={14} aria-hidden="true" className="text-tone" />}
        <span>{label}</span>
      </div>
      <div className={cx('gp-stat-value', STATUS_TONES.has(tone) ? 'text-tone' : 'text-ink')}>{value}</div>
      {unit && <div className="gp-caption mt-1">{unit}</div>}
      {children}
    </div>
  )
}

export function ProgressBar({ value, max = 100, tone = 'cyan', label, className }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div className={cx('gp-bar', toneClass(tone), className)} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(value)}>
      <span style={{ width: `${pct}%` }} />
    </div>
  )
}

// ─── Tabs (roving focus, arrow keys, Home/End) ─────────────────────────────────

export function Tabs({ tabs, value, onChange, label, idPrefix, className }) {
  const autoId = useId()
  const prefix = idPrefix || autoId
  const refs = useRef([])
  function onKeyDown(e, i) {
    const n = tabs.length
    const next = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null
    if (next === null) return
    e.preventDefault()
    onChange(tabs[next].id)
    refs.current[next]?.focus()
  }
  return (
    <div role="tablist" aria-label={label} className={cx('gp-tabs', className)}>
      {tabs.map((t, i) => {
        const Icon = t.icon
        const selected = t.id === value
        return (
          <button
            key={t.id}
            ref={(el) => { refs.current[i] = el }}
            role="tab"
            type="button"
            id={`${prefix}-tab-${t.id}`}
            aria-selected={selected}
            aria-controls={`${prefix}-panel-${t.id}`}
            tabIndex={selected ? 0 : -1}
            className="gp-tab"
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {Icon && <Icon size={14} aria-hidden="true" />}
            {t.label}
            {t.count != null && <span className="text-dim">{t.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function TabPanel({ id, value, idPrefix, children, className }) {
  if (id !== value) return null
  return (
    <div role="tabpanel" id={`${idPrefix}-panel-${id}`} aria-labelledby={`${idPrefix}-tab-${id}`} tabIndex={0} className={cx('outline-none', className)}>
      {children}
    </div>
  )
}

// ─── Overlays ──────────────────────────────────────────────────────────────────

/** Modal dialog: focus trap, Esc, focus restore, scroll lock, labelled by its title. */
export function Dialog({ open, onClose, title, description, children, footer, initialFocus, className, labelledBy }) {
  const ref = useFocusTrap(open, onClose, { initialFocus })
  const id = useId()
  if (!open) return null
  return createPortal(
    <>
      <div className="gp-overlay" aria-hidden="true" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={labelledBy || `${id}-t`} aria-describedby={description ? `${id}-d` : undefined} tabIndex={-1} className={cx('gp-dialog', className)}>
        {title && (
          <div className="flex items-start justify-between gap-3 px-5 pt-4">
            <h2 id={`${id}-t`} className="gp-h2 gp-section-title">{title}</h2>
          </div>
        )}
        {description && <p id={`${id}-d`} className="gp-body px-5 mt-1">{description}</p>}
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 px-5 pb-4">{footer}</div>}
      </div>
    </>,
    document.body,
  )
}

/** Side drawer (right on desktop, bottom sheet when `side="bottom"`). */
export function Drawer({ open, onClose, title, children, footer, side = 'right', className, closeLabel = 'Close', closeIcon: CloseIcon }) {
  const ref = useFocusTrap(open, onClose)
  const id = useId()
  if (!open) return null
  return createPortal(
    <>
      <div className="gp-overlay" aria-hidden="true" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} tabIndex={-1} className={cx('gp-drawer', side === 'bottom' && 'gp-drawer-bottom', className)}>
        <div className="flex items-center justify-between gap-3 px-4 h-13 border-b border-line flex-shrink-0">
          <h2 id={`${id}-t`} className="gp-h2 gp-section-title">{title}</h2>
          {CloseIcon && <IconButton icon={CloseIcon} label={closeLabel} onClick={onClose} />}
        </div>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 p-4 border-t border-line">{footer}</div>}
      </div>
    </>,
    document.body,
  )
}

/** Tooltip on hover and keyboard focus; the trigger is described by it. */
export function Tooltip({ content, children, placement = 'top' }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  if (!isValidElement(children)) return children
  const trigger = cloneElement(children, {
    'aria-describedby': open ? id : undefined,
    onMouseEnter: (e) => { setOpen(true); children.props.onMouseEnter?.(e) },
    onMouseLeave: (e) => { setOpen(false); children.props.onMouseLeave?.(e) },
    onFocus: (e) => { setOpen(true); children.props.onFocus?.(e) },
    onBlur: (e) => { setOpen(false); children.props.onBlur?.(e) },
    onKeyDown: (e) => { if (e.key === 'Escape') setOpen(false); children.props.onKeyDown?.(e) },
  })
  return (
    <span className="relative inline-flex">
      {trigger}
      {open && (
        <span role="tooltip" id={id} className={cx('gp-tooltip left-1/2 -translate-x-1/2 w-max', placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2')}>
          {content}
        </span>
      )}
    </span>
  )
}

// ─── States ────────────────────────────────────────────────────────────────────

export function EmptyState({ icon: Icon = Inbox, title, message, action, tone = 'cyan', className }) {
  return (
    <div role="status" className={cx('flex flex-col items-center justify-center text-center gap-2 py-8 px-4', toneClass(tone), className)}>
      <Icon size={28} aria-hidden="true" className="text-tone opacity-80" />
      <div className="text-md font-semibold text-ink">{title}</div>
      {message && <p className="gp-body max-w-[48ch]">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function Skeleton({ height = 120, width = '100%', className, label = 'Loading' }) {
  return <div role="status" aria-label={label} className={cx('gp-skeleton', className)} style={{ height, width }} />
}

// ─── Form controls ─────────────────────────────────────────────────────────────

export function Switch({ checked, onChange, label, disabled, id }) {
  return (
    <button type="button" role="switch" id={id} aria-checked={checked} aria-label={label} disabled={disabled} className="gp-switch" onClick={() => onChange(!checked)} />
  )
}

/** Label + control row. `children` is the control; `htmlFor` links a native input. */
export function Field({ label, description, htmlFor, children, inline = true, className }) {
  return (
    <div className={cx(inline ? 'flex items-center justify-between gap-4' : 'grid gap-1.5', 'py-2', className)}>
      <div className="min-w-0">
        {htmlFor ? <label htmlFor={htmlFor} className="text-sm text-ink">{label}</label> : <span className="text-sm text-ink">{label}</span>}
        {description && <div className="gp-caption">{description}</div>}
      </div>
      {children}
    </div>
  )
}

export function Select({ value, onChange, options, label, id, className }) {
  return (
    <select id={id} aria-label={id ? undefined : label} value={value} onChange={(e) => onChange(e.target.value)} className={cx('gp-select', className)}>
      {options.map((o) => {
        const opt = typeof o === 'string' ? { value: o, label: o } : o
        return <option key={opt.value} value={opt.value}>{opt.label}</option>
      })}
    </select>
  )
}

export { cx }
