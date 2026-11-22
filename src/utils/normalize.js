/** Defensive readers for persisted state written by older versions of the app. */
export const DEFAULT_KPIS = { total_kwh: 0, active_alerts: 0, grid_stress: 0 }
export const DEFAULT_VISUAL_SETTINGS = { bloomIntensity: 1.5, reducedMotion: false }

export function toFiniteNumber(value, fallback = 0) {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function normalizeVisualSettings(settings) {
  const visual = settings?.visual && typeof settings.visual === 'object' ? settings.visual : {}
  return {
    bloomIntensity: Math.max(0, Math.min(3, toFiniteNumber(visual.bloomIntensity, DEFAULT_VISUAL_SETTINGS.bloomIntensity))),
    reducedMotion: Boolean(visual.reducedMotion),
  }
}
