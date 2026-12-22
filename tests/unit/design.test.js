import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { SERIES, SERIES_SHAPES, TOKENS } from '../../src/theme/tokens'

const css = readFileSync(new URL('../../src/index.css', import.meta.url), 'utf8')
const cssVar = (name) => new RegExp(`--gp-${name}:\\s*([^;]+);`).exec(css)?.[1].trim()
const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16))
/** Text tokens are the text colour at an opacity, so blend them over the background first. */
const solid = (c, bg) => {
  const m = /rgba?\(([^)]+)\)/.exec(c)
  if (!m) return rgb(c)
  const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).map(Number)
  return [r, g, b].map((v, k) => v * a + rgb(bg)[k] * (1 - a))
}
const luminance = (c) => c.map((v) => v / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, k) => s + c * [0.2126, 0.7152, 0.0722][k], 0)
const contrast = (a, b) => { const [x, y] = [luminance(solid(a, b)), luminance(rgb(b))].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }

describe('tokens', () => {
  it('JavaScript and CSS agree', () => {
    expect(cssVar('void').toLowerCase()).toBe(TOKENS.void.toLowerCase())
    expect(cssVar('surface').toLowerCase()).toBe(TOKENS.surface.toLowerCase())
    for (const k of ['cyan', 'teal', 'violet', 'good', 'warn', 'high', 'critical']) expect(cssVar(`${k}-rgb`).split(/[\s,]+/).map(Number), k).toEqual(rgb(TOKENS[k]))
  })
  it.each(['void', 'surface', 'surfaceRaised'])('text is readable on %s', (bg) => {
    for (const k of ['text', 'textMuted', 'textDim']) expect(contrast(TOKENS[k], TOKENS[bg]), k).toBeGreaterThanOrEqual(4.5)
    for (const k of ['cyan', 'teal', 'violet', 'good', 'warn', 'high', 'critical', 'gold']) expect(contrast(TOKENS[k], TOKENS[bg]), k).toBeGreaterThanOrEqual(4.5)
  })
  it('series are visible, distinct from the status colours, and have a shape each', () => {
    for (const c of SERIES) expect(contrast(c, TOKENS.surface), c).toBeGreaterThanOrEqual(3)
    expect(SERIES.some((c) => [TOKENS.good, TOKENS.warn, TOKENS.critical].includes(c))).toBe(false)
    expect(new Set(SERIES_SHAPES).size).toBe(SERIES.length)
  })
  it('fonts are served from this site', () => {
    expect(readFileSync(new URL('../../index.html', import.meta.url), 'utf8')).not.toMatch(/googleapis|gstatic/)
    expect(css).not.toMatch(/url\(['"]?https?:/)
  })
})
