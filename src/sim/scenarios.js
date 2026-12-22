/**
 * Demo scenarios that perturb the simulation. A scenario is a time window [startT, endT)
 * in simulation hours plus a per-household load multiplier. The fleet integrates energy
 * over the overlap, so cumulative totals stay monotonic and a scenario that has ended
 * still shows in the history it affected.
 */
import { HOUSEHOLDS } from '../data/households'

export const SCENARIO_TYPES = {
  heatwave: {
    label: 'Heatwave',
    summary: 'Air-conditioning load jumps 45% on homes and shops; factories +10%.',
    minutes: 8,
    multiplier: (hh) => (hh.type === 'Industrial' ? 1.1 : 1.45),
  },
  feederFault: {
    label: 'Feeder fault (North)',
    summary: 'The North-zone feeder trips: its meters drop to near zero.',
    minutes: 4,
    multiplier: (hh) => (hh.zone === 'North' ? 0.08 : 1),
  },
  solarDip: {
    label: 'Solar dip',
    summary: 'Cloud cover takes rooftop panels offline; solar homes draw 2× from the grid.',
    minutes: 6,
    multiplier: (hh) => (hh.solar ? 2 : 1),
  },
  meterTamper: {
    label: 'Meter tamper (HH-08)',
    summary: 'HH-08 reports 35% of its real draw — the signature of meter bypass.',
    minutes: 6,
    multiplier: (hh) => (hh.id === 'HH-08' ? 0.35 : 1),
  },
}

export function makeScenario(type, startT, minutes = SCENARIO_TYPES[type]?.minutes ?? 5) {
  if (!SCENARIO_TYPES[type]) throw new Error(`Unknown scenario ${type}`)
  return { id: `${type}-${Math.round(startT * 3600)}`, type, startT, endT: startT + minutes / 60 }
}

export function isActive(scenario, T) {
  return T >= scenario.startT && T < scenario.endT
}

/** Instantaneous multiplier for household `i` at time T. */
export function scenarioMultiplier(i, T, scenarios) {
  if (!scenarios?.length) return 1
  let m = 1
  for (const s of scenarios) if (isActive(s, T)) m *= SCENARIO_TYPES[s.type].multiplier(HOUSEHOLDS[i])
  return m
}

/**
 * Extra energy factor for household `i` over [t0, t1): the integral of (multiplier − 1), so
 * energy = rate × ((t1 − t0) + extra). Scenarios that overlap multiply, exactly as they do in
 * scenarioMultiplier, so energy always matches the draw on screen.
 */
export function scenarioExtraHours(i, t0, t1, scenarios) {
  if (!scenarios?.length) return 0
  const touching = scenarios.filter((s) => s.startT < t1 && s.endT > t0)
  if (!touching.length) return 0
  // The multiplier only changes where a scenario starts or ends, so sum the pieces between.
  const cuts = [t0, t1, ...touching.flatMap((s) => [s.startT, s.endT])].filter((t) => t >= t0 && t <= t1).sort((a, b) => a - b)
  let extra = 0
  for (let k = 1; k < cuts.length; k++) {
    const hours = cuts[k] - cuts[k - 1]
    if (hours > 0) extra += (scenarioMultiplier(i, cuts[k - 1] + hours / 2, touching) - 1) * hours
  }
  return extra
}

export function activeScenarios(scenarios, T) {
  return (scenarios || []).filter((s) => isActive(s, T))
}
