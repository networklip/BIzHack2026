import { HOUSEHOLDS as HH } from '../data/households'

export function sr(s, i) {
  return Math.abs(Math.sin(s * 9301 + i * 49297 + 233995)) * 0.5 + 0.5
}

export function getHourly(idx, h) {
  const hh = HH[idx]
  let b
  if (hh.type === 'Industrial') b = 9 + Math.sin(h * 0.5) * 2 + (h === 6 || h === 14 || h === 22 ? 3 : 0)
  else if (hh.type === 'Commercial') b = h < 8 || h > 20 ? 0.5 : h < 10 ? (h - 8) * 2.5 : h <= 16 ? 5 + sr(idx, h) * 3 : Math.max(0.5, (20 - h) * 0.9)
  else b = 1 <= h && h <= 5 ? 0.3 + sr(idx, h) * 0.5 : 7 <= h && h <= 9 ? 2.5 + sr(idx, h) * 1.5 : 12 <= h && h <= 14 ? 1.5 + sr(idx, h) : 18 <= h && h <= 22 ? 3 + sr(idx, h) * 2.5 : 1 + sr(idx, h)
  if (hh.solar && 9 <= h && h <= 17) b *= 0.8
  return Math.max(0.1, parseFloat((b * (0.9 + sr(idx * 100 + h, 0) * 0.2)).toFixed(2)))
}

export function getIstHour() {
  return parseInt(
    new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }),
    10
  )
}

export function polarToCartesian(cx, cy, radius, angleDeg) {
  const angle = (angleDeg - 90) * Math.PI / 180
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  }
}

export function describeArc(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, endAngle)
  const end = polarToCartesian(cx, cy, radius, startAngle)
  const largeArcFlag = endAngle - startAngle <= 180 ? 0 : 1
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`
}
