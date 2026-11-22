/**
 * One household report, used by both the on-screen Report tab (and its shareable link) and
 * the PDF. Every figure is computed from the simulated history and the same models the
 * dashboard uses — nothing here is a literal.
 */
import { HOUSEHOLDS as HH } from '../data/households'
import { EMISSION_FACTOR } from '../constants'
import { FLEET, dayRow } from '../sim/fleet'
import { bill, dailyKwh, eligibleTariffs, rateFor, isPeakHour, TOD_SURCHARGE, peakShare, consumedToday, billProjected, dailyHistory } from '../sim/selectors'
import { dayOf, dayToDate, monthStartDay, daysInMonth, splitT, formatHourLabel } from '../sim/clock'
import { efficiencyBand } from '../sim/status'
import { scoreHourly } from './anomaly'
import { historySeries, clusterOf, billEstimatorScores, HISTORY_DAYS } from './models'
import { recommendationsFor } from './recommendations'

const monthName = (day) => dayToDate(day).toLocaleString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' })

/** Bills for the last `n` complete calendar months (ToD, from observed hourly data). */
export function monthlyHistory(i, T, n = 6) {
  const out = []
  let start = monthStartDay(dayOf(T))
  for (let k = 0; k < n; k++) {
    start = monthStartDay(start - 1)
    const days = daysInMonth(start)
    const rate = rateFor(FLEET[i].tariff)
    let kwh = 0
    let rupees = 0
    for (let d = start; d < start + days; d++) {
      const row = dayRow(i, d)
      for (let h = 0; h < 24; h++) { kwh += row[h]; rupees += row[h] * rate * (isPeakHour(h) ? 1 + TOD_SURCHARGE : 1) }
    }
    out.unshift({ label: monthName(start), kwh, bill: Math.round(rupees) })
  }
  return out
}

/** Hours in the last 14 days the hourly detector flagged for this household. */
export function recentAnomalies(i, T) {
  const day = dayOf(T)
  const series = historySeries(i, day, HISTORY_DAYS + 7)
  return scoreHourly(series, { lookbackDays: 7 })
    .filter((r) => r.anomaly)
    .map((r) => {
      const d = day - HISTORY_DAYS - 7 + Math.floor(r.index / 24)
      return { day: d, hour: r.index % 24, when: `${dayToDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' })} ${formatHourLabel(r.index % 24)}`, kwh: r.value, expected: r.expected, ratio: r.ratio }
    })
    .reverse()
}

export function buildReport(i, T, scenarios = []) {
  const hh = HH[i]
  const day = dayOf(T)
  const { hour } = splitT(T)
  const rank = [...HH].sort((a, b) => b.effScore - a.effScore).findIndex((h) => h.id === hh.id) + 1
  const fleetAvg = HH.reduce((s, _h, k) => s + dailyKwh(k), 0) / HH.length
  const vsFleet = (dailyKwh(i) / fleetAvg - 1) * 100
  const tariffs = eligibleTariffs(hh).map((t) => ({ tariff: t, rate: rateFor(t), bill: bill(i, { tariff: t }), current: t === hh.tariff }))
  const recs = recommendationsFor(i)
  const cluster = clusterOf(i, day)
  const billErr = billEstimatorScores(day).rows[i]
  const week = dailyHistory(i, day - 7, day, scenarios)
  const summary = `${hh.name} (${hh.type}, ${hh.city}) uses about ${dailyKwh(i).toFixed(0)} kWh a day — ${Math.abs(vsFleet).toFixed(0)}% ${vsFleet >= 0 ? 'above' : 'below'} the fleet average — for a time-of-day bill of about ₹${bill(i).toLocaleString('en-IN')} a month. ${Math.round(peakShare(i) * 100)}% of its day falls in the 17:00–22:00 peak, and the clustering model groups it with ${cluster.name.toLowerCase()}. ${recs[0] ? `The biggest saving available is to ${recs[0].title.charAt(0).toLowerCase()}${recs[0].title.slice(1)}, worth about ₹${recs[0].saving.toLocaleString('en-IN')} a month.` : 'It is already well optimised.'}`

  return {
    hh,
    generatedAtT: T,
    hourNow: hour,
    summary,
    kpis: {
      dailyKwh: dailyKwh(i),
      monthKwh: dailyKwh(i) * 30,
      bill: bill(i),
      carbonMonthKg: dailyKwh(i) * 30 * EMISSION_FACTOR,
      todayKwh: consumedToday(i, T, scenarios),
      projectedBill: billProjected(i, T, scenarios),
      effScore: hh.effScore,
      effBand: efficiencyBand(hh.effScore).label,
      rank,
      vsFleet,
      peakShare: peakShare(i),
    },
    week: week.map((kwh, k) => ({ label: dayToDate(day - 7 + k).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' }), kwh })),
    months: monthlyHistory(i, T),
    tariffs,
    anomalies: recentAnomalies(i, T),
    cluster,
    billBacktest: billErr,
    recommendations: recs,
  }
}
