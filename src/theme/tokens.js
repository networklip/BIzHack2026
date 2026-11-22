/**
 * Colour tokens for code that can't read CSS variables (chart.js, three.js, jsPDF).
 * Keep in sync with the `--gp-*` variables in src/index.css — tokens.test.js checks this.
 */
export const TOKENS = {
  void: '#050a14',
  surface: '#0b1524',
  surfaceRaised: '#101e33',
  cyan: '#00d4ff',
  teal: '#00ffcc',
  violet: '#9b70ff',
  good: '#00ff88',
  warn: '#ffaa00',
  high: '#ff8800',
  critical: '#ff4d4d',
  gold: '#ffd700',
  text: '#e0f4ff',
  textMuted: 'rgba(224,244,255,0.72)',
  textDim: 'rgba(224,244,255,0.56)',
  border: 'rgba(0,212,255,0.22)',
  borderStrong: 'rgba(0,212,255,0.45)',
  gridLine: 'rgba(0,212,255,0.08)',
}

/** `#rrggbb` + alpha (0–1) → rgba() string. */
export function alpha(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/** Ordered series colours for charts with several lines. */
export const SERIES = [TOKENS.cyan, TOKENS.warn, TOKENS.violet, TOKENS.teal, TOKENS.critical]
