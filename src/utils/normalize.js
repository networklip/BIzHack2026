export const DEFAULT_KPIS = { total_kwh: 847.3, active_alerts: 0, avg_efficiency: 58.4, grid_stress: 68, carbon_kg: 694 }
export const DEFAULT_VISUAL_SETTINGS = { bloomIntensity: 1.5, particleSpeed: 1.0, scanlines: true, reducedMotion: false }

export function toFiniteNumber(value, fallback = 0) {
  const numeric = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

export function normalizeKpis(kpis) {
  const source = kpis && typeof kpis === 'object' ? kpis : {}
  return {
    total_kwh: toFiniteNumber(source.total_kwh, DEFAULT_KPIS.total_kwh),
    active_alerts: toFiniteNumber(source.active_alerts, DEFAULT_KPIS.active_alerts),
    avg_efficiency: toFiniteNumber(source.avg_efficiency, DEFAULT_KPIS.avg_efficiency),
    grid_stress: toFiniteNumber(source.grid_stress, DEFAULT_KPIS.grid_stress),
    carbon_kg: toFiniteNumber(source.carbon_kg, DEFAULT_KPIS.carbon_kg),
  }
}

export function normalizeGridPulse(gridPulse) {
  if (!gridPulse || typeof gridPulse !== 'object') return null
  return {
    total_kwh_now: toFiniteNumber(gridPulse.total_kwh_now, DEFAULT_KPIS.total_kwh),
    grid_stress_pct: toFiniteNumber(gridPulse.grid_stress_pct, DEFAULT_KPIS.grid_stress),
    active_anomalies: toFiniteNumber(gridPulse.active_anomalies, 0),
    peak_household_id: toFiniteNumber(gridPulse.peak_household_id, 0),
  }
}

export function normalizeVisualSettings(settings) {
  const visual = settings && typeof settings === 'object' && settings.visual && typeof settings.visual === 'object'
    ? settings.visual
    : {}
  return {
    ...DEFAULT_VISUAL_SETTINGS,
    ...visual,
    particleSpeed: toFiniteNumber(visual.particleSpeed, DEFAULT_VISUAL_SETTINGS.particleSpeed),
    bloomIntensity: toFiniteNumber(visual.bloomIntensity, DEFAULT_VISUAL_SETTINGS.bloomIntensity),
  }
}
