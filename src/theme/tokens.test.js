import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { TOKENS } from './tokens'

const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')
const triple = (name) => css.match(new RegExp(String.raw`--gp-${name}-rgb:\s*(\d+) (\d+) (\d+)`)).slice(1).map(Number)
const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))

describe('tokens.js mirrors index.css', () => {
  it.each(['cyan', 'teal', 'violet', 'good', 'warn', 'high', 'critical', 'gold', 'text'])('%s', (name) => {
    expect(hex(TOKENS[name])).toEqual(triple(name))
  })
  it('void and raised surface match', () => {
    expect(css).toContain(`--gp-void: ${TOKENS.void};`)
    expect(css).toContain(`--gp-surface-raised: ${TOKENS.surfaceRaised};`)
  })
})

// WCAG relative luminance contrast, alpha-composited over the void background.
const lum = ([r, g, b]) => {
  const f = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const over = (fg, a, bg) => fg.map((c, k) => c * a + bg[k] * (1 - a))
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

describe('contrast on the void background', () => {
  const bg = hex(TOKENS.void)
  it('body, muted and dim text meet 4.5:1', () => {
    expect(ratio(triple('text'), bg)).toBeGreaterThan(4.5)
    expect(ratio(over(triple('text'), 0.72, bg), bg)).toBeGreaterThan(4.5)
    expect(ratio(over(triple('text'), 0.56, bg), bg)).toBeGreaterThan(4.5)
  })
  it.each(['cyan', 'teal', 'violet', 'good', 'warn', 'high', 'critical', 'gold'])('status colour %s is legible as text', (name) => {
    expect(ratio(triple(name), bg)).toBeGreaterThan(4.5)
  })
})
