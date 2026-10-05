/**
 * GridPulse — Global Constants
 * All magic numbers, config, and theme values live here.
 */

// ── Colors ─────────────────────────────────────────────────────────────────
export const COLORS = {
  bg:         '#050a14',
  bgPanel:    'rgba(255,255,255,0.07)',
  primary:    '#00d4ff',
  secondary:  '#00ffcc',
  warning:    '#ffaa00',
  critical:   '#ff4444',
  success:    '#00ff88',
  gold:       '#ffd700',
  purple:     '#8855ff',
  border:     'rgba(0,212,255,0.2)',
  borderDim:  'rgba(0,212,255,0.1)',
  textPrimary:'#e0f4ff',
  textMuted:  'rgba(224,244,255,0.45)',
  textDim:    'rgba(224,244,255,0.25)',
}

// ── India Grid Constants ────────────────────────────────────────────────────
export const EMISSION_FACTOR = 0.82     // kg CO2 per kWh (India grid)
export const INDIA_PEAK_HOURS = { start: 17, end: 22 }

// ── Tariff Rates (₹/kWh) ───────────────────────────────────────────────────
export const TARIFF_RATES = {
  Standard:     5.5,
  Commercial:   6.5,
  Industrial:   7.5,
  Green:        4.5,
  Agricultural: 3.0,
}

// ── ML Cluster Names ────────────────────────────────────────────────────────
export const CLUSTER_NAMES = {
  0: 'Night Heavy User',
  1: 'Morning Spiker',
  2: 'Steady Industrial',
  3: 'Efficient Daytime',
  4: 'Weekend Anomaly',
}

// ── Efficiency Thresholds ───────────────────────────────────────────────────
export const EFFICIENCY_THRESHOLDS = {
  critical: 40,
  low:      55,
  high:     75,
  excellent: 88,
}

// ── Grid Stress Thresholds ──────────────────────────────────────────────────
export const STRESS_THRESHOLDS = {
  nominal:  50,
  elevated: 65,
  high:     80,
  critical: 90,
}

// ── API & WebSocket URLs ────────────────────────────────────────────────────
export const API_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL)
  || 'http://localhost:8000'

// WebSocket URL: http->ws, https->wss. Can be overridden with VITE_WS_URL.
export const WS_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_WS_URL)
  || API_URL.replace(/^https/, 'wss').replace(/^http/, 'ws') + '/ws/live'

// ── Animation Timings (ms) ──────────────────────────────────────────────────
export const ANIM = {
  fast:    150,
  normal:  300,
  slow:    600,
  spring:  400,
}

// ── Particle Caps ───────────────────────────────────────────────────────────
export const PARTICLE_CAPS = {
  ambient:    50,
  arcPerCity: 50,
  confetti:   30,
  hero:       200,
}

// ── React Query Stale Times (ms) ────────────────────────────────────────────
export const STALE_TIMES = {
  live:       0,
  hourly:     30_000,
  daily:      60_000,
  households: 300_000,
  models:     60_000,
}

// ── WebSocket Reconnect ─────────────────────────────────────────────────────
export const WS_RECONNECT = {
  initialDelay: 1000,
  maxDelay:     30_000,
  multiplier:   2,
}

// ── Spacing Scale (px) ─────────────────────────────────────────────────────
export const SPACE = {
  xs:   4,
  sm:   8,
  md:   12,
  base: 16,
  lg:   24,
  xl:   32,
  xxl:  48,
  xxxl: 64,
}

// ── Typography ──────────────────────────────────────────────────────────────
export const FONT = {
  mono:    'Orbitron, monospace',
  body:    'Inter, sans-serif',
  display: 'Orbitron, monospace',
}

// ── Page Names ──────────────────────────────────────────────────────────────
export const PAGES = ['hero','city','analytics','heatmap','comparison','detail','efficiency','stress','globe','leaderboard','challenges']

export const PAGE_LABELS = {
  hero:        'Home',
  city:        'City Dashboard',
  analytics:   'Analytics',
  heatmap:     'Heatmap',
  comparison:  'Comparison',
  detail:      'Household Detail',
  efficiency:  'Efficiency',
  stress:      'Grid Stress',
  globe:       'Global Grid Globe',
  leaderboard: 'Leaderboard',
  challenges:  'Challenges',
  profile:     'Profile',
}

// ── Toast Durations (ms) ────────────────────────────────────────────────────
export const TOAST_DURATION = {
  success: 3000,
  info:    4000,
  warning: 5000,
  error:   8000,
}
