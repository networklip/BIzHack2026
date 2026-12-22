/**
 * Small SVG visualisations that need no chart library: sparkline, two-series day curve,
 * stress gauge and the mini skyline. Colours come from tone classes via currentColor.
 */
import { stressBand, STRESS_STOPS } from '../sim/status'
import { cx } from './ui'

/** Polyline path for values (nulls break the line) scaled into w×h. */
function path(values, w, h, max, min = 0) {
  const n = values.length
  let d = ''
  let pen = false
  values.forEach((v, i) => {
    if (v == null) { pen = false; return }
    const x = n === 1 ? w / 2 : (i / (n - 1)) * w
    const y = h - ((v - min) / (max - min || 1)) * h
    d += `${pen ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`
    pen = true
  })
  return d
}

export function Sparkline({ values, tone = 'cyan', height = 32, className, label }) {
  const nums = values.filter((v) => v != null)
  const max = Math.max(...nums, 0.001)
  const min = Math.min(...nums, 0)
  return (
    <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className={cx('w-full', `tone-${tone}`, className)} style={{ height }} role="img" aria-label={label}>
      <path d={path(values, 100, height - 2, max, min)} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="text-tone" />
    </svg>
  )
}

/**
 * Today (solid, up to now) against the usual day (dashed, all 24h). `nowHour` marks the
 * divider; nothing after it is drawn for today.
 */
export function DayCurve({ today, usual, nowHour, height = 96, label }) {
  const max = Math.max(...usual, ...today.filter((v) => v != null), 0.001) * 1.1
  const x = (h) => (Math.min(h, 23) / 23) * 100
  return (
    <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="w-full" style={{ height }} role="img" aria-label={label}>
      <rect x={x(17)} width={x(22) - x(17)} y="0" height={height} className="fill-warn/10" />
      <path d={path(usual, 100, height, max)} fill="none" strokeDasharray="3 3" strokeWidth="1.25" vectorEffect="non-scaling-stroke" className="stroke-dim" />
      <path d={path(today, 100, height, max)} fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" className="stroke-cyan" />
      <line x1={x(nowHour)} x2={x(nowHour)} y1="0" y2={height} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" className="stroke-ink/60" />
    </svg>
  )
}

/**
 * Hour labels placed at their true position under a 24-hour strip. Curves run from 00 at the left
 * edge to 23 at the right; `cells` is for a row of 24 blocks, where a label sits under its block.
 */
export function HourAxis({ cells = false }) {
  return (
    <div className="relative h-5 gp-caption mt-1" aria-hidden="true">
      {[0, 6, 12, 18, 23].map((h) => (
        <span key={h} className="absolute" style={{ left: `${cells ? ((h + 0.5) / 24) * 100 : (h / 23) * 100}%`, transform: `translateX(${cells ? -50 : h === 0 ? 0 : h === 23 ? -100 : -50}%)` }}>{String(h).padStart(2, '0')}{cells ? '' : ':00'}</span>
      ))}
    </div>
  )
}

const polar = (cx0, cy0, r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180
  return { x: cx0 + r * Math.cos(a), y: cy0 + r * Math.sin(a) }
}
const arc = (cx0, cy0, r, a0, a1) => {
  const s = polar(cx0, cy0, r, a1)
  const e = polar(cx0, cy0, r, a0)
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${a1 - a0 <= 180 ? 0 : 1} 0 ${e.x} ${e.y}`
}

/** 270° stress gauge, banded by stressBand(). */
export function StressGauge({ value, size = 260 }) {
  const v = Math.max(0, Math.min(100, value))
  const band = stressBand(v)
  const start = -135
  const range = 270
  const tip = polar(130, 130, 84, start + (v / 100) * range)
  return (
    <svg viewBox="0 0 260 210" style={{ width: '100%', maxWidth: size }} role="img" aria-label={`Grid stress ${Math.round(value)}%, ${band.label}`}>
      <path d={arc(130, 130, 100, start, start + range)} fill="none" strokeWidth="18" strokeLinecap="round" className="stroke-ink/10" />
      {STRESS_STOPS.map(([a, b, tone]) => (a < v ? (
        <path key={a} d={arc(130, 130, 100, start + (a / 100) * range, start + (Math.min(b, v) / 100) * range)} fill="none" strokeWidth="18" className={`tone-${tone}`} stroke="rgb(var(--c))" />
      ) : null))}
      {[0, 25, 50, 75, 100].map((p) => {
        const pt = polar(130, 130, 122, start + (p / 100) * range)
        return <text key={p} x={pt.x} y={pt.y + 4} textAnchor="middle" className="fill-dim" style={{ fontSize: 12 }}>{p}</text>
      })}
      <line x1="130" y1="130" x2={tip.x} y2={tip.y} strokeWidth="3" strokeLinecap="round" className={`tone-${band.tone}`} stroke="rgb(var(--c))" style={{ transition: 'x2 0.6s ease, y2 0.6s ease' }} />
      <circle cx="130" cy="130" r="7" className={`tone-${band.tone}`} fill="rgb(var(--c))" />
    </svg>
  )
}

/**
 * Lightweight 2D skyline: one bar per meter, height = draw, coloured by meter type. Used on
 * Home instead of a second WebGL canvas, so three.js only loads on the scene routes.
 */
export function Skyline({ meters, height = 120, onSelect, selected, interactive = true }) {
  const max = Math.max(...meters.map((m) => m.kw), 0.001)
  return (
    <ul className="flex items-stretch gap-1 w-full" style={{ height }} aria-label="Live draw per meter">
      {meters.map((m) => {
        const bar = (
          <span
            aria-hidden="true"
            className={cx('block w-full rounded-t-sm bg-tone-soft border border-tone border-b-0', `tone-${m.tone}`, m.flagged && 'tone-critical', selected === m.id && 'ring-1 ring-ink')}
            style={{ height: `${Math.max(6, (m.kw / max) * 100)}%` }}
          />
        )
        const label = `${m.id} ${m.name}: ${m.kw.toFixed(1)} kW${m.flagged ? ', anomaly' : ''}`
        // On narrow screens the bars are too thin to be reliable tap targets, so they become
        // labelled images and the City page is the way in.
        return (
          <li key={m.id} className="flex-1 min-w-0">
            {interactive ? (
              <button type="button" onClick={() => onSelect?.(m)} aria-label={`${label}. Open`} title={label} className="w-full h-full flex flex-col justify-end">{bar}</button>
            ) : (
              <span role="img" aria-label={label} className="w-full h-full flex flex-col justify-end">{bar}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
