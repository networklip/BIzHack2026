/**
 * The on-device assistant, used when the Claude proxy isn't deployed. Every figure comes from
 * the same selectors and models the dashboard shows. Returns { text (markdown), actions }
 * where actions use the same tool names Claude gets server-side.
 */
import { HOUSEHOLDS as HH } from '../data/households'
import { INDIA_PEAK_HOURS, EMISSION_FACTOR, TARIFF_RATES } from '../constants'
import { bill, dailyKwh, cheapestTariff, consumedToday, drawAt, stressAt, indexOf } from '../sim/selectors'
import { stressBand, efficiencyBand } from '../sim/status'
import { SCENARIO_TYPES } from '../sim/scenarios'
import { splitT } from '../sim/clock'
import { budgetStatus } from '../sim/budget'
import { forecastToday, peakForecast, clustering, clusterOf, householdExpected, scorecard } from '../ai/models'
import { DEFERRABLE_LOADS, planApplianceRun, formatHourWindow } from '../sim/scheduler'
import { num } from '../utils/format'

const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`
const hh2 = (h) => `${String(h).padStart(2, '0')}:00`

const PAGE_WORDS = [
  [['heatmap', 'terrain'], 'heatmap', 'Opening Analytics → Heatmap.'],
  [['city', 'building', '3d'], 'city', 'Opening the City view.'],
  [['map', 'globe', 'cities'], 'map', 'Opening the fleet Map.'],
  [['challenge'], 'challenges', 'Opening Community → Challenges.'],
  [['leaderboard', 'rank', 'community', 'badge'], 'community', 'Opening Community.'],
  [['stress', 'alert feed', 'load shed', 'shedding', 'triage'], 'stress', 'Opening Grid Stress.'],
  [['analytics', 'forecast chart', 'cluster', 'scorecard'], 'analytics', 'Opening Analytics.'],
  [['compare', 'comparison', 'households', 'efficiency gauge', 'table'], 'households', 'Opening Households.'],
  [['my home', 'my house', 'my household'], 'household', 'Opening your household.'],
  [['setting', 'profile'], 'profile', 'Opening Profile & settings.'],
  [['home', 'overview'], 'home', 'Going to Home.'],
]

const SCENARIO_WORDS = { heatwave: /heat\s?wave|heat event/, feederFault: /feeder|outage/, solarDip: /solar (dip|drop|loss)|cloud/, meterTamper: /tamper|theft/ }

function findHousehold(t, ctx) {
  const m = t.match(/hh[-\s]?0?(\d{1,2})/i)
  if (m) {
    const n = parseInt(m[1], 10)
    if (n >= 1 && n <= HH.length) return n - 1
  }
  if (/\b(my|our) (home|house|household|bill|usage|meter)\b|\bmy\b.*\b(save|bill|usage)\b|\b(did|do|have|am) i\b.*\b(use|used|using|spend|spent|pay|save|saved)\b/.test(t) && ctx.myHousehold) return indexOf(ctx.myHousehold)
  if (/\bthis (household|meter|home|one)\b/.test(t) && ctx.selectedHousehold) return indexOf(ctx.selectedHousehold)
  const idx = HH.findIndex((h) => {
    const key = h.name.split(' ')[0].toLowerCase()
    return key.length >= 5 && !['heavy', 'sunrise'].includes(key) && new RegExp(`\\b${key}\\b`).test(t)
  })
  return idx >= 0 ? idx : null
}

export function localAnswer(text, ctx = {}, prefs = {}) {
  const t = text.toLowerCase()
  const simple = prefs.languageMode === 'simple'
  const detailed = prefs.verbosity === 'detailed'
  const T = ctx.T ?? Date.now() / 3600000 + 5.5
  const scenarios = ctx.scenarios || []
  const { day, hour } = splitT(T)
  const hh = findHousehold(t, ctx)
  const wantsNav = /\b(go to|open|show|switch to|take me|navigate|launch|view)\b/.test(t)
  const act = (name, input, msg) => ({ text: msg, actions: [{ name, input }] })

  // ── Dashboard control ───────────────────────────────────────────────────────
  if (/\bexport\b|download (the )?alerts/.test(t)) return act('export_alerts', { format: t.includes('json') ? 'json' : 'csv' }, 'Exporting the alert log with your Profile export settings.')
  const scen = Object.entries(SCENARIO_TYPES).find(([key, s]) => t.includes(s.label.toLowerCase()) || SCENARIO_WORDS[key]?.test(t))
  if (scen && /\b(trigger|simulate|start|inject|run|cause)\b/.test(t)) return act('trigger_scenario', { type: scen[0] }, `Triggering **${scen[1].label}** — ${scen[1].summary} Watch the detector raise alerts within a few seconds, then resolve them when it ends.`)
  const zone = ['north', 'south', 'east', 'west'].find((z) => t.includes(`${z} zone`) || t.includes(`zone ${z}`) || (t.includes('filter') && t.includes(z)))
  if (zone) return act('set_filter', { key: 'zone', value: zone[0].toUpperCase() + zone.slice(1) }, `Filtering to the **${zone[0].toUpperCase() + zone.slice(1)} zone**.`)
  if (/reset (the )?filter|clear (the )?filter/.test(t)) return act('set_filter', { key: 'reset', value: 'all' }, 'Filters reset.')
  if (/\b(back to )?live\b/.test(t) && /\b(go|back|return|switch)\b/.test(t)) return act('replay_hour', { live: true }, 'Back to live.')
  const hm = t.match(/(?:at|to|replay)\s+(\d{1,2})(?::00)?\s*(am|pm)?/)
  if (hm && /replay|rewind|jump|show .* at/.test(t)) {
    let h = parseInt(hm[1], 10) % 24
    if (hm[2] === 'pm' && h < 12) h += 12
    if (hm[2] === 'am' && h === 12) h = 0
    return act('replay_hour', { hour: h }, `Replaying the grid at **${hh2(h)} IST** (the most recent one, so it may be yesterday’s).`)
  }
  if (hh !== null && (wantsNav || t.includes('detail'))) return act('open_household', { id: HH[hh].id }, `Opening **${HH[hh].id} ${HH[hh].name}**.`)
  if (wantsNav) {
    const hit = PAGE_WORDS.find(([words]) => words.some((w) => t.includes(w)))
    if (hit) return act('navigate', { page: hit[1] }, hit[2])
  }

  // ── Load-shift scheduling ───────────────────────────────────────────────────
  if (/\b(when should|best time|cheapest time|schedule)\b|washing|laundry|\bev\b|charging|charge my|geyser|water heater|furnace|compressor|pre-?cool|batch job/.test(t)) {
    const idx = hh ?? indexOf(ctx.myHousehold || 'HH-06')
    const h = HH[idx]
    const loads = DEFERRABLE_LOADS[h.type]
    const named = loads.find((l) => new RegExp(`\\b${l.key}\\b`).test(t) || l.name.toLowerCase().split(' ').some((w) => w.length > 3 && t.includes(w)))
      || (/laundry|washing/.test(t) && loads.find((l) => l.key === 'washer'))
      || (/charg|\bev\b/.test(t) && loads.find((l) => l.key === 'ev'))
    const lines = (named ? [named] : loads).map((l) => {
      const p = planApplianceRun(idx, l)
      return `- **${l.name}**: ${formatHourWindow(p.best.start, l.hours)} — ${p.monthlySaving > 0 ? `saves ≈${rupees(p.monthlySaving)}/month` : 'same cost as now'}${p.stressRelief > 0 ? `, −${p.stressRelief} pts grid stress` : ''}`
    })
    return { text: `Best windows for **${h.id} ${h.name}**, balancing the ToD tariff and the fleet’s stress forecast:\n${lines.join('\n')}\n\n${simple ? 'Power costs 20% more from 5 pm to 10 pm.' : `${INDIA_PEAK_HOURS.start}:00–${INDIA_PEAK_HOURS.end}:00 carries a +20% time-of-day surcharge${h.solar ? ', and daytime runs use rooftop solar' : ''}.`} Tune it in the household’s **Bill** tab.`, actions: [] }
  }

  // ── Household questions ─────────────────────────────────────────────────────
  if (/\b(target|budget|on track)\b/.test(t)) {
    const idx = hh ?? indexOf(ctx.myHousehold || 'HH-06')
    const id = HH[idx].id
    const target = ctx.budgets?.[id]
    if (!target) return { text: `**${id}** has no monthly target yet. Set one in its **Plan** tab; a typical month is ${rupees(bill(idx))}.`, actions: [] }
    const s = budgetStatus(idx, T, scenarios, target)
    return { text: `**${id}** has spent **${rupees(s.soFar)}** of its **${rupees(target)}** target and is heading for **${rupees(s.projected)}**, ${rupees(Math.abs(s.gap))} ${s.gap > 0 ? 'over' : 'under'}. That leaves ${rupees(s.perDayLeft)} a day; a typical day costs ${rupees(s.usualPerDay)}.`, actions: [] }
  }

  if (hh !== null) {
    const h = HH[hh]
    const monthly = bill(hh)
    const best = cheapestTariff(h)
    const saving = monthly - bill(hh, { tariff: best })
    const today = consumedToday(hh, T, scenarios)
    const usual = householdExpected(hh, day).slice(0, hour).reduce((a, b) => a + b, 0) + householdExpected(hh, day)[hour] * (T % 1)
    const delta = usual ? (today / usual - 1) * 100 : 0
    const cl = clusterOf(hh, day)
    const lines = [
      `**${h.id} ${h.name}** (${h.type}, ${h.city}) uses about **${num(dailyKwh(hh))} kWh/day**; its bill is **${rupees(monthly)}/month** on ${h.tariff} with time-of-day billing.`,
      `Today so far: **${num(today)} kWh**, ${Math.abs(delta).toFixed(0)}% ${delta >= 0 ? 'above' : 'below'} its usual for this time.`,
      best !== h.tariff ? `Switching to **${best}** would save about **${rupees(saving)}/month**.` : 'It is already on the cheapest eligible tariff.',
    ]
    if (detailed) lines.push(`Efficiency ${h.effScore}/100 (${efficiencyBand(h.effScore).label.toLowerCase()}); the clustering model groups it with **${cl.name.toLowerCase()}**.`)
    return { text: lines.join('\n\n'), actions: [] }
  }

  if (/(least|worst|lowest|bottom).*(efficien|score)|(efficien|score).*(least|worst|lowest)/.test(t)) {
    const worst = [...HH].sort((a, b) => a.effScore - b.effScore).slice(0, 3)
    return { text: `Least efficient:\n${worst.map((h) => `- **${h.id} ${h.name}** — ${h.effScore}/100`).join('\n')}\n\n${simple ? 'Moving machine runs out of the evening would help most.' : 'Shifting process loads out of 17–22 h and correcting power factor are the highest-impact fixes.'} Ask “open ${worst[0].id}” to see it.`, actions: [] }
  }
  if (/\b(most|highest|biggest|largest|top)\b.*\b(draw|drawing|power|load|usage|consum\w*|electricity|energy)\b|\b(draw|drawing|using|consuming|uses|consumes)\b.*\bmost\b|biggest (user|consumer)/.test(t)) {
    const top = HH.map((h, i) => ({ h, kw: drawAt(i, T, scenarios) })).sort((a, b) => b.kw - a.kw).slice(0, 3)
    return { text: `Drawing the most ${ctx.timeline === 'replay' ? 'at the replay time' : 'right now'}:\n${top.map(({ h, kw }) => `- **${h.id} ${h.name}** — ${kw.toFixed(1)} kW`).join('\n')}\n\nThe whole fleet is at ${drawAt(null, T, scenarios).toFixed(0)} kW.`, actions: [] }
  }
  if (/most efficien|\b(best|top|champion|leader|leaders)\b/.test(t)) {
    const top = [...HH].sort((a, b) => b.effScore - a.effScore).slice(0, 3)
    return { text: `Most efficient:\n${top.map((h) => `- **${h.id} ${h.name}** — ${h.effScore}/100`).join('\n')}`, actions: [] }
  }
  if (/bill|tariff|cost|save|saving|money|₹|rupee/.test(t)) {
    const savings = HH.map((h, i) => ({ h, s: bill(i) - bill(i, { tariff: cheapestTariff(h) }) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s)
    return { text: `Fleet bills total **${rupees(HH.reduce((a, _h, i) => a + bill(i), 0))}/month**. ${savings.length} households are on a pricier plan than they need; switching would save **${rupees(savings.reduce((a, x) => a + x.s, 0))}/month** combined, led by ${savings[0]?.h.id} (${rupees(savings[0]?.s || 0)}). Evening use is billed at +20% — try the bill simulator on any household.`, actions: [] }
  }
  if (/anomal|unusual|spike|fault|alert|detect/.test(t)) {
    const open = ctx.openAlerts || []
    if (!open.length) return { text: 'No open alerts — the streaming detector is quiet. Trigger a scenario (for example **“trigger a heatwave”**) to watch it fire.', actions: [] }
    const crit = open.filter((a) => a.severity === 'critical')
    return { text: `**${open.length}** open alert${open.length > 1 ? 's' : ''} (${crit.length} critical):\n${open.slice(0, 4).map((a) => `- **${a.hh}** ${a.message}`).join('\n')}\n\nSay “open stress” to triage.`, actions: [] }
  }
  if (/stress|load|capacity|overload|peak/.test(t)) {
    const stress = stressAt(T, scenarios)
    const band = stressBand(stress)
    const p = peakForecast(T, scenarios)
    return { text: `Grid stress is **${Math.round(stress)}%** — ${band.label.toLowerCase()} (${band.advice.toLowerCase()}). The forecast puts today’s fleet peak at **${hh2(p.peakHour)}** (${num(p.peakKwh)} kWh).${stress >= 75 ? ' The load-shedding planner on Grid Stress shows what curtailing the largest loads would do.' : ''}`, actions: [] }
  }
  if (/carbon|co2|co₂|emission|green|solar/.test(t)) {
    const daily = HH.reduce((a, _h, i) => a + dailyKwh(i), 0)
    return { text: `The fleet emits about **${Math.round(daily * EMISSION_FACTOR).toLocaleString('en-IN')} kg CO₂/day** at India’s ${EMISSION_FACTOR} kg/kWh grid factor. Rooftop solar: ${HH.filter((h) => h.solar).map((h) => h.id).join(', ')}.`, actions: [] }
  }
  if (/forecast|predict|tomorrow|next hour/.test(t)) {
    const f = forecastToday(T, scenarios)
    const next = (hour + 1) % 24
    const v = f.upcoming[next] ?? f.dayAhead[next]
    return { text: `Next hour (${hh2(next)}) the fleet is forecast at **${num(v)} kWh** ±${(2 * f.sigma).toFixed(0)}. The ${f.model === 'holtWinters' ? 'Holt-Winters' : 'seasonal-naive'} model was chosen by backtest at **${f.mape.toFixed(1)}% MAPE**.`, actions: [] }
  }
  if (/cluster|segment|behaviou?r|group/.test(t)) {
    const c = clustering(day)
    return { text: `k-means (k = 5) on daily load shapes, silhouette **${c.silhouette.toFixed(2)}**:\n${c.names.map((n, k) => `- **${n}**: ${HH.filter((_h, i) => c.labels[i] === k).map((h) => h.id).join(', ')}`).join('\n')}`, actions: [] }
  }
  if (/model|accura|metric|how good|mape|f1/.test(t)) {
    return { text: `Backtested on the simulated history:\n${scorecard(day).map((r) => `- **${r.name}**: ${r.metric}`).join('\n')}`, actions: [] }
  }
  if (/\bcompare\b/.test(t)) return act('navigate', { page: 'households' }, 'Opening Households. Tick up to three meters to compare their days.')
  if (/how many|households|meters|fleet/.test(t)) {
    return { text: `${HH.length} smart meters: ${['Residential', 'Commercial', 'Industrial'].map((ty) => `${HH.filter((h) => h.type === ty).length} ${ty.toLowerCase()}`).join(', ')}, across 7 cities. Tariffs run ₹${Math.min(...Object.values(TARIFF_RATES))}–₹${Math.max(...Object.values(TARIFF_RATES))}/kWh.`, actions: [] }
  }
  const hit = PAGE_WORDS.find(([words]) => words.some((w) => t.includes(w)))
  if (hit) return act('navigate', { page: hit[1] }, hit[2])

  return { text: 'I answer from the dashboard’s data. Try:\n- “How can my home save money?”\n- “When should I run the washing machine?”\n- “Which household is least efficient?”\n- “Trigger a heatwave”\n- “Replay at 7 pm”', actions: [] }
}
