/**
 * chart.js setup with the token palette and the 12px type floor. Every chart imports its
 * options from here, so no page carries chart colours of its own.
 */
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement,
  ScatterController, LineController, BarController, Tooltip, Legend, Filler,
} from 'chart.js'
import { TOKENS, alpha, SERIES, SERIES_SHAPES } from '../theme/tokens'

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, ScatterController, LineController, BarController, Tooltip, Legend, Filler)

ChartJS.defaults.font.family = "Inter, 'Inter Fallback', sans-serif"
ChartJS.defaults.font.size = 12
ChartJS.defaults.color = TOKENS.textMuted

/** Draws a vertical "now" divider at a category index (options.plugins.nowLine = { index, label }). */
export const nowLinePlugin = {
  id: 'nowLine',
  afterDatasetsDraw(chart, _args, opts) {
    if (opts?.index == null) return
    const x = chart.scales.x.getPixelForValue(opts.index)
    const { top, bottom } = chart.chartArea
    const ctx = chart.ctx
    ctx.save()
    ctx.strokeStyle = TOKENS.text
    ctx.setLineDash([4, 4])
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, top)
    ctx.lineTo(x, bottom)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = TOKENS.text
    ctx.font = '600 12px Inter, sans-serif'
    ctx.textAlign = x > chart.chartArea.right - 60 ? 'right' : 'left'
    ctx.fillText(opts.label || 'Now', x + (ctx.textAlign === 'left' ? 6 : -6), top + 12)
    ctx.restore()
  },
}

/** Shades a band of category indexes (options.plugins.band = { from, to, color, label }). */
export const bandPlugin = {
  id: 'band',
  beforeDatasetsDraw(chart, _args, opts) {
    if (opts?.from == null) return
    const xs = chart.scales.x
    const half = (xs.getPixelForValue(1) - xs.getPixelForValue(0)) / 2
    const x0 = xs.getPixelForValue(opts.from) - half
    const x1 = xs.getPixelForValue(opts.to) + half
    const { top, bottom } = chart.chartArea
    chart.ctx.save()
    chart.ctx.fillStyle = opts.color || alpha(TOKENS.warn, 0.07)
    chart.ctx.fillRect(x0, top, x1 - x0, bottom - top)
    chart.ctx.restore()
  },
}

ChartJS.register(nowLinePlugin, bandPlugin)

const axis = ({ title, format, min, max, stacked, beginAtZero = true, type } = {}) => {
  const ticks = { color: TOKENS.textDim, font: { size: 12 }, maxRotation: 0, autoSkipPadding: 8 }
  // Only override the label formatter when asked: an undefined callback would replace
  // chart.js's default (category labels, rounded numbers) with raw values.
  if (format) ticks.callback = function tick(v) { return format(this.type === 'category' ? this.getLabelForValue(v) : v) }
  else if (type !== 'category') ticks.precision = 2
  return {
    ...(type && type !== 'category' ? { type } : {}),
    min, max, stacked, beginAtZero, ticks,
    grid: { color: TOKENS.gridLine },
    border: { color: TOKENS.border },
    title: title ? { display: true, text: title, color: TOKENS.textMuted, font: { size: 12 } } : undefined,
  }
}

/** Legend keys that match the marks: a short line (dashed if the line is) or a filled swatch. */
function legendLabels(chart) {
  return ChartJS.defaults.plugins.legend.labels.generateLabels(chart).map((item) => {
    const ds = chart.data.datasets[item.datasetIndex]
    if (chart.config.type === 'scatter') return item
    if ((ds.type || chart.config.type) === 'bar') return { ...item, pointStyle: 'rectRounded', lineWidth: 0 }
    return { ...item, pointStyle: 'line', strokeStyle: ds.borderColor, lineWidth: 2, lineDash: ds.borderDash }
  })
}

/** Base options for line/bar/scatter charts. */
export function chartOptions({ x, y, legend = false, tooltip = {}, plugins = {}, onClick, onHover, ...rest } = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false, // these redraw as the clock moves; animating each redraw is just noise
    interaction: { mode: 'index', intersect: false },
    scales: { x: axis({ beginAtZero: false, type: 'category', ...x }), y: axis(y) },
    plugins: {
      legend: legend ? { display: true, position: 'bottom', labels: { color: TOKENS.textMuted, font: { size: 12 }, boxWidth: 10, boxHeight: 10, padding: 12, usePointStyle: true, generateLabels: legendLabels, ...(legend.filter ? { filter: legend.filter } : {}) } } : { display: false },
      tooltip: { backgroundColor: TOKENS.surfaceRaised, borderColor: TOKENS.borderStrong, borderWidth: 1, titleColor: TOKENS.text, bodyColor: TOKENS.textMuted, titleFont: { size: 12, weight: '600' }, bodyFont: { size: 12 }, padding: 10, ...tooltip },
      ...plugins,
    },
    onClick,
    onHover,
    ...rest,
  }
}

export const HOUR_LABELS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)
export { TOKENS, alpha, SERIES, SERIES_SHAPES }
