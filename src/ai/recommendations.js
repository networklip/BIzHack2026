/**
 * Personal recommendations for one household, ranked by monthly ₹ impact. Each is computed
 * from that household's own data with the same bill and scheduler models the Household page
 * uses, so the numbers match wherever they appear.
 */
import { HOUSEHOLDS as HH } from '../data/households'
import { cheapestTariff, bill, peakShare } from '../sim/selectors'
import { simulateBill } from '../sim/whatif'
import { DEFERRABLE_LOADS, planApplianceRun, formatHourWindow } from '../sim/scheduler'

const fleetPeakShare = HH.reduce((s, _h, i) => s + peakShare(i), 0) / HH.length

const cache = new Map()

/** Depends only on the household's fixed profile, so each list is built once. */
export function recommendationsFor(i) {
  if (!cache.has(i)) cache.set(i, build(i))
  return cache.get(i)
}

function build(i) {
  const hh = HH[i]
  const recs = []

  const best = cheapestTariff(hh)
  if (best !== hh.tariff) {
    const saving = bill(i) - bill(i, { tariff: best })
    recs.push({ id: 'tariff', kind: 'tariff', title: `Switch to the ${best} tariff`, detail: `Same usage, lower rate: ${hh.tariff} → ${best}.`, saving, tab: 'bill' })
  }

  const plans = DEFERRABLE_LOADS[hh.type].map((load) => ({ load, plan: planApplianceRun(i, load, 0.5) })).filter((p) => p.plan.monthlySaving > 0)
  plans.sort((a, b) => b.plan.monthlySaving - a.plan.monthlySaving)
  if (plans[0]) {
    const { load, plan } = plans[0]
    recs.push({ id: `shift-${load.key}`, kind: 'shift', title: `Run ${/^[A-Z]{2}/.test(load.name) ? load.name : `the ${load.name.toLowerCase()}`} at ${formatHourWindow(plan.best.start, load.hours)}`, detail: `Instead of ${formatHourWindow(load.habitualStart, load.hours)}: clear of the 17–22 h surcharge${plan.stressRelief > 0 ? `, ${plan.stressRelief} pts less grid stress` : ''}.`, saving: plan.monthlySaving, tab: 'bill' })
  }

  const share = peakShare(i)
  if (share > fleetPeakShare * 0.9) {
    const s = simulateBill(i, { shiftPct: 30 })
    recs.push({ id: 'peak', kind: 'peak', title: 'Move 30% of evening use off-peak', detail: `${Math.round(share * 100)}% of this meter’s day falls in 17–22 h (fleet average ${Math.round(fleetPeakShare * 100)}%).`, saving: s.savings, tab: 'bill' })
  }

  if (!hh.solar && hh.type === 'Residential') {
    const s = simulateBill(i, { addSolar: true })
    recs.push({ id: 'solar', kind: 'solar', title: 'Add rooftop solar', detail: `Covers about 60% of daytime draw; avoids ${s.co2SavedKg} kg CO₂ a month.`, saving: s.savings, tab: 'bill' })
  }

  const retro = simulateBill(i, { efficiencyUpgrade: true })
  recs.push({ id: 'retrofit', kind: 'retrofit', title: hh.type === 'Residential' ? 'LED lighting and 5-star appliances' : 'Efficiency retrofit (lighting, drives, HVAC tuning)', detail: `Cuts consumption ${hh.type === 'Residential' ? '10' : '7'}%; ${retro.co2SavedKg} kg CO₂ a month avoided.`, saving: retro.savings, tab: 'bill' })

  return recs.filter((r) => r.saving > 0).sort((a, b) => b.saving - a.saving)
}
