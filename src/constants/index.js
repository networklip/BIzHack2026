/**
 * GridPulse — India grid constants and app-wide timings.
 * Colours live in src/index.css (CSS variables) and src/theme/tokens.js; status thresholds
 * live in src/sim/status.js.
 */

// ── India grid ──────────────────────────────────────────────────────────────
export const EMISSION_FACTOR = 0.82 // kg CO₂ per kWh (India grid average)
export const INDIA_PEAK_HOURS = { start: 17, end: 22 } // IST, billed at +20% under ToD tariffs

// ── Tariff rates (₹/kWh) ────────────────────────────────────────────────────
export const TARIFF_RATES = {
  Standard: 5.5,
  Commercial: 6.5,
  Industrial: 7.5,
  Green: 4.5,
  Agricultural: 3.0,
}

// ── WebSocket reconnect (only used when VITE_WS_URL is set) ─────────────────
export const WS_RECONNECT = { initialDelay: 1000, maxDelay: 30_000, multiplier: 2 }

// ── Toast durations (ms) ────────────────────────────────────────────────────
export const TOAST_DURATION = { success: 3000, info: 4000, warning: 5000, error: 8000 }
