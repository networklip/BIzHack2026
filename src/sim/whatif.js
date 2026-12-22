/**
 * What-if bill model. The baseline is the same bill() every page shows (ToD included);
 * scenarios model a tariff switch, moving evening-peak use off-peak, rooftop solar, and an
 * efficiency retrofit.
 */
import { HOUSEHOLDS as HH } from '../data/households'
import { EMISSION_FACTOR } from '../constants'
import { SHAPES } from './fleet'
import { bill, dailyKwh, peakShare, rateFor, TOD_SURCHARGE } from './selectors'

export const SOLAR_SELF_USE = 0.6

export function simulateBill(idx, { tariff, shiftPct = 0, addSolar = false, efficiencyUpgrade = false } = {}) {
  const hh = HH[idx]
  const monthlyKwh = dailyKwh(idx) * 30
  const rate = rateFor(tariff || hh.tariff)
  const share = peakShare(idx)
  const daytimeShare = SHAPES[idx].slice(9, 17).reduce((a, b) => a + b, 0)
  const baselineBill = bill(idx)

  let kwh = monthlyKwh
  if (efficiencyUpgrade) kwh *= hh.type === 'Residential' ? 0.9 : 0.93
  // Panels only offset daytime draw, so the evening peak is worked out before they come off.
  const peakKwh = kwh * share * (1 - shiftPct / 100)
  if (addSolar && !hh.solar) kwh -= kwh * daytimeShare * SOLAR_SELF_USE
  const scenarioBill = Math.round(kwh * rate + peakKwh * rate * TOD_SURCHARGE)

  return {
    baselineBill,
    scenarioBill,
    savings: baselineBill - scenarioBill,
    monthlyKwh: Math.round(kwh),
    co2SavedKg: Math.round((monthlyKwh - kwh) * EMISSION_FACTOR),
    peakShare: share,
    peakKwhShiftedPerDay: Math.round(((monthlyKwh * share * shiftPct) / 100 / 30) * 10) / 10,
  }
}
