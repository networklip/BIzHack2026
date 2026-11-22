/**
 * On-device answers for the AI assistant when the Claude proxy isn't deployed.
 * Every figure is computed from the same fleet model and store the dashboard shows,
 * so the offline assistant is still grounded — it just can't handle open-ended questions.
 */
import { HOUSEHOLDS as HH } from '../data/households'
import { alertTime } from '../store/alertSlice'
import { TARIFF_RATES, INDIA_PEAK_HOURS, EMISSION_FACTOR } from '../constants'
import { monthlyBill, cheapestTariff, FLEET_PEAK_HOUR, FLEET_HOURLY, FLEET_FORECAST, getIstHour, DEFERRABLE_LOADS, planApplianceRun, formatHourWindow } from './gridMath'

const PAGE_WORDS = [
  [['heatmap', 'terrain'], 'page4', 'Opening the Heatmap Explorer.'],
  [['city', 'building', '3d'], 'page2', 'Opening the City Dashboard.'],
  [['globe', 'world', 'global'], 'page9', 'Launching the Global Grid Globe.'],
  [['leaderboard', 'rank'], 'page10', 'Opening the Efficiency Leaderboard.'],
  [['challenge', 'quest'], 'page11', 'Showing the active Energy Challenges.'],
  [['stress', 'alert feed', 'load shed'], 'page8', 'Opening the Grid Stress Monitor.'],
  [['analytics', 'forecast chart', 'cluster'], 'page3', 'Opening Analytics.'],
  [['compare', 'comparison'], 'page5', 'Opening Household Comparison.'],
  [['efficiency', 'scorecard'], 'page7', 'Opening the Efficiency Scorecard.'],
  [['setting', 'profile'], 'profile', 'Opening Profile & Settings.'],
  [['home', 'hero'], 'page1', 'Going home.'],
]

const NAME_STOPWORDS = new Set(['heavy', 'sunrise'])

function findHousehold(text) {
  const idMatch = text.match(/hh[-\s]?0?(\d{1,2})/i)
  if (idMatch) {
    const n = parseInt(idMatch[1], 10)
    if (n >= 1 && n <= HH.length) return n - 1
  }
  // Match by distinctive surname/brand only — generic first words ("City", "Heavy") would hijack other questions.
  const lower = text.toLowerCase()
  const idx = HH.findIndex(h => {
    const key = h.name.split(' ')[0].toLowerCase()
    return key.length >= 5 && !NAME_STOPWORDS.has(key) && new RegExp(`\\b${key}\\b`).test(lower)
  })
  return idx >= 0 ? idx : null
}

const action = (a, target, response) => JSON.stringify({ action: a, target, response })

export function simulateAIResponse(text, context, prefs = {}) {
  const t = text.toLowerCase()
  const simple = prefs.languageMode === 'simple'
  const detailed = prefs.verbosity === 'detailed'
  const stress = Math.round(Number(context.dashboard_kpis?.grid_stress) || 0)
  const openAlerts = (context.recent_alerts || []).filter(a => a.status !== 'resolved')
  // "this household" / "this meter" refers to whatever the user has open on the Household page.
  const selectedIdx = context.selected_household ? HH.findIndex(h => h.id === context.selected_household.id) : -1
  const hh = findHousehold(text) ?? (/\bthis (household|meter|home|one)\b/.test(t) && selectedIdx >= 0 ? selectedIdx : null)
  const wantsNav = /\b(go to|open|show|switch to|take me|navigate|launch|view)\b/.test(t)

  // Dashboard control
  if (/\bexport\b|download (the )?alerts/.test(t)) return action('export', t.includes('json') ? 'json' : 'csv', 'Exporting the alert log with your Profile export settings.')
  const zone = ['north', 'south', 'east', 'west'].find(z => t.includes(`${z} zone`) || t.includes(`zone ${z}`) || (t.includes('filter') && t.includes(z)))
  if (zone) return action('filter', `zone:${zone[0].toUpperCase()}${zone.slice(1)}`, `Filtering the dashboard to the ${zone[0].toUpperCase()}${zone.slice(1)} zone.`)
  if (/reset (the )?filter|clear (the )?filter/.test(t)) return action('filter', 'reset', 'Filters reset to all zones and types.')
  const hourMatch = t.match(/(?:at|to|replay)\s+(\d{1,2})(?::00)?\s*(am|pm)?/)
  if (hourMatch && /replay|rewind|jump|show .* at/.test(t)) {
    let h = parseInt(hourMatch[1], 10) % 24
    if (hourMatch[2] === 'pm' && h < 12) h += 12
    return action('filter', `hour:${h}`, `Replaying the grid at ${String(h).padStart(2, '0')}:00 IST.`)
  }
  if (hh !== null && (wantsNav || t.includes('detail'))) return action('open_panel', `household:${hh + 1}`, `Opening ${HH[hh].id} ${HH[hh].name}.`)
  if (wantsNav) {
    const hit = PAGE_WORDS.find(([words]) => words.some(w => t.includes(w)))
    if (hit) return action('navigate', hit[1], hit[2])
  }

  // Load-shift scheduling ("when should I run the washing machine?", "best time to charge my EV")
  const wantsSchedule = /\b(when should|best time|cheapest time|schedule)\b|washing|laundry|\bev\b|charging|charge my|geyser|water heater|furnace|compressor|pre-?cool|batch job/.test(t)
  if (wantsSchedule) {
    const idx = hh ?? (selectedIdx >= 0 ? selectedIdx : 0)
    const h = HH[idx]
    const loads = DEFERRABLE_LOADS[h.type]
    const named = loads.find(l => new RegExp(`\\b${l.key}\\b`).test(t) ||l.name.toLowerCase().split(' ').some(w => w.length > 3 && t.includes(w)))
      || (/laundry|washing/.test(t) && loads.find(l => l.key === 'washer'))
      || (/charg|\bev\b/.test(t) && loads.find(l => l.key === 'ev'))
    const picks = named ? [named] : loads
    const lines = picks.map(l => {
      const p = planApplianceRun(idx, l)
      const gain = p.monthlySaving > 0 ? `saves ≈₹${p.monthlySaving.toLocaleString('en-IN')}/month` : 'same cost'
      return `${l.name}: ${formatHourWindow(p.best.start, l.hours)} (${gain}${p.stressRelief > 0 ? `, −${p.stressRelief} pts grid stress` : ''})`
    })
    const who = `${h.id} ${h.name}`
    return `Best windows for ${who}, balancing ToD tariff and the fleet's stress forecast — ${lines.join('; ')}. ${simple ? 'Avoid 5–10 pm when power costs 20% more.' : `The ${INDIA_PEAK_HOURS.start}:00–${INDIA_PEAK_HOURS.end}:00 window carries a +20% time-of-day surcharge${h.solar ? ', and daytime runs draw on rooftop solar' : ''}.`} The Smart Appliance Scheduler on the Household page lets you tune it.`
  }

  // Data questions
  if (hh !== null) {
    const h = HH[hh]
    const bill = monthlyBill(hh)
    const best = cheapestTariff(h)
    const saving = bill - monthlyBill(hh, best)
    const base = `${h.id} ${h.name} (${h.type}, ${h.zone} zone) averages ${h.avgKwh} kWh/h with an efficiency score of ${h.effScore}/100. Estimated bill: ₹${bill.toLocaleString('en-IN')}/month on the ${h.tariff} tariff.`
    const tip = best !== h.tariff ? ` Switching to ${best} would save about ₹${saving.toLocaleString('en-IN')}/month.` : ' Its current tariff is already the cheapest eligible plan.'
    return base + tip + (detailed ? ` It belongs to the "${h.segment}" behaviour cluster${h.solar ? ' and has rooftop solar' : ''}.` : '')
  }

  if (/(least|worst|lowest|bottom).*(efficien|score)|(efficien|score).*(least|worst|lowest)/.test(t)) {
    const worst = [...HH].sort((a, b) => a.effScore - b.effScore).slice(0, 3)
    return `Least efficient: ${worst.map(h => `${h.id} ${h.name} (${h.effScore})`).join(', ')}. ${worst.every(h => h.type === worst[0].type) ? `All three are ${worst[0].type.toLowerCase()} sites` : `They are large ${[...new Set(worst.map(h => h.type.toLowerCase()))].join(' and ')} loads`} — ${simple ? 'moving machine runs out of the evening would help most' : 'shifting process loads out of the 17–22h window and correcting power factor are the highest-impact fixes'}. Want me to open ${worst[0].id}?`
  }
  if (/efficien|best|top|champion|leader/.test(t)) {
    const top = [...HH].sort((a, b) => b.effScore - a.effScore).slice(0, 3)
    return `Most efficient: ${top.map(h => `${h.id} ${h.name} (${h.effScore})`).join(', ')}. ${top[0].name} leads the leaderboard. Ask "open HH-${top[0].id.slice(3)}" to see its model outputs.`
  }
  if (/bill|tariff|cost|save|saving|money|₹|rupee/.test(t)) {
    const savings = HH.map((h, i) => ({ h, s: monthlyBill(i) - monthlyBill(i, cheapestTariff(h)) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s)
    const total = savings.reduce((a, x) => a + x.s, 0)
    return `Fleet bills total ₹${HH.reduce((a, _h, i) => a + monthlyBill(i), 0).toLocaleString('en-IN')}/month. ${savings.length} households are on a pricier plan than they need — switching would save ₹${total.toLocaleString('en-IN')}/month combined, led by ${savings[0]?.h.id} (₹${savings[0]?.s.toLocaleString('en-IN')}). Evening use (${INDIA_PEAK_HOURS.start}:00–${INDIA_PEAK_HOURS.end}:00) is billed at +20% under time-of-day rules — try the what-if simulator on any household.`
  }
  if (/anomal|unusual|spike|fault|alert/.test(t)) {
    if (!openAlerts.length) return 'No open alerts right now — the anomaly model has nothing pending. New spikes from the meter feed will appear in the Grid Stress alert feed.'
    const crit = openAlerts.filter(a => a.severity === 'critical')
    const lead = crit[0] || openAlerts[0]
    return `${openAlerts.length} open alert${openAlerts.length > 1 ? 's' : ''} (${crit.length} critical). Most urgent: ${lead.hh} — ${lead.message} at ${alertTime(lead)}. Today the forecast model also flagged ${FLEET_FORECAST.anomalyCount} anomalous fleet hour${FLEET_FORECAST.anomalyCount === 1 ? '' : 's'}. Say "open stress" to triage.`
  }
  if (/stress|load|capacity|overload|peak/.test(t)) {
    const hour = getIstHour()
    const toPeak = (INDIA_PEAK_HOURS.start - hour + 24) % 24
    const status = stress >= 90 ? 'CRITICAL' : stress >= 75 ? 'high' : stress >= 50 ? 'elevated but normal' : 'nominal'
    return `Grid stress is ${stress}% — ${status}. The model predicts the fleet peak at ${String(FLEET_PEAK_HOUR).padStart(2, '0')}:00 (${FLEET_HOURLY[FLEET_PEAK_HOUR].toFixed(0)} kWh)${toPeak > 0 && toPeak < 12 ? `, ${toPeak}h from now` : ''}. ${stress >= 75 ? 'Recommend curtailing the largest industrial loads — the load-shedding planner on Grid Stress shows the impact.' : 'No action needed yet.'}`
  }
  if (/carbon|co2|co₂|emission|green|solar/.test(t)) {
    const daily = HH.reduce((a, h) => a + h.avgKwh * 24, 0)
    const solar = HH.filter(h => h.solar)
    return `The fleet emits about ${Math.round(daily * EMISSION_FACTOR).toLocaleString('en-IN')} kg CO₂/day at India's ${EMISSION_FACTOR} kg/kWh grid factor. ${solar.length} households have rooftop solar (${solar.map(h => h.id).join(', ')}). Industrial meters account for ${Math.round(HH.filter(h => h.type === 'Industrial').reduce((a, h) => a + h.avgKwh, 0) / HH.reduce((a, h) => a + h.avgKwh, 0) * 100)}% of consumption.`
  }
  if (/forecast|predict|tomorrow|next hour/.test(t)) {
    const hour = getIstHour()
    const next = (hour + 1) % 24
    return `Next hour (${String(next).padStart(2, '0')}:00) the fleet is forecast at ${FLEET_FORECAST.forecast[next].toFixed(0)} kWh, ±${(2 * FLEET_FORECAST.sigma).toFixed(1)} kWh. The forecaster's error today is ${FLEET_FORECAST.mape}% MAPE.`
  }
  if (/how many|households|meters|fleet/.test(t)) {
    const byType = ['Residential', 'Commercial', 'Industrial'].map(ty => `${HH.filter(h => h.type === ty).length} ${ty.toLowerCase()}`)
    return `The network monitors ${HH.length} smart meters: ${byType.join(', ')}, across North/South/East/West zones. Tariffs range from ₹${Math.min(...Object.values(TARIFF_RATES))} to ₹${Math.max(...Object.values(TARIFF_RATES))}/kWh.`
  }
  const hit = PAGE_WORDS.find(([words]) => words.some(w => t.includes(w)))
  if (hit) return action('navigate', hit[1], hit[2])

  return 'I can answer from the live dashboard data: try "which household is least efficient?", "when should HH-01 run the washing machine?", "how can HH-06 save money?", "what\'s the grid stress?", "show anomalies", "replay at 7pm", or "open the globe".'
}
