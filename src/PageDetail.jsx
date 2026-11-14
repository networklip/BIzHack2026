/**
 * GridPulse — Page 6: Household Detail
 * Model outputs for one meter, its live feed, a what-if bill simulator and a load-shift scheduler.
 */
import { useMemo, useState } from 'react'
import { Line, Bar, Doughnut } from 'react-chartjs-2'
import { useGridStore } from './store'
import { useViewport } from './hooks/useViewport'
import { HOUSEHOLDS as HH } from './data/households'
import { TARIFF_RATES, EMISSION_FACTOR, INDIA_PEAK_HOURS } from './constants'
import { CHART_DEFAULTS } from './utils/chartConfig'
import { sr, getHourly, getIstHour, effColor, typeColor, monthlyBill, dailyKwh, eligibleTariffs, cheapestTariff, simulateBill, profileShare, stressColor, FLEET_STRESS, DEFERRABLE_LOADS, planApplianceRun, formatHourWindow } from './utils/gridMath'
import { PDFProgressOverlay, usePDFReport } from './PDFOverlay'
import { Panel } from './components/ui/Panel'
import { Stat } from './components/ui/Stat'
import { SectionTitle } from './components/ui/SectionTitle'
import { Chip, ghostButtonStyle } from './components/ui/Chip'

const APPLIANCES = {
  Residential: [['AC', 35], ['Heating', 20], ['Lighting', 15], ['Appliances', 18], ['Misc', 12]],
  Commercial: [['HVAC', 42], ['Lighting', 28], ['Equipment', 20], ['Misc', 10]],
  Industrial: [['Machinery', 58], ['HVAC', 18], ['Lighting', 12], ['Office', 7], ['Misc', 5]],
}
const DONUT_COLORS = ['#00d4ff', '#00ffcc', '#ffaa00', '#00ff88', '#ff4444']

function lastSixMonths() {
  const now = new Date()
  return Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
    .toLocaleString('en-IN', { month: 'short' }))
}

function WhatIfSimulator({ idx }) {
  const hh = HH[idx]
  const tariffs = eligibleTariffs(hh)
  const [tariff, setTariff] = useState(hh.tariff)
  const [shiftPct, setShiftPct] = useState(0)
  const [addSolar, setAddSolar] = useState(false)
  const [efficiencyUpgrade, setEfficiencyUpgrade] = useState(false)
  const result = simulateBill(idx, { tariff, shiftPct, addSolar, efficiencyUpgrade })
  const savingColor = result.savings > 0 ? '#00ff88' : result.savings < 0 ? '#ff4444' : 'rgba(224,244,255,0.6)'
  const best = cheapestTariff(hh)

  function applyRecommended() {
    setTariff(best)
    setShiftPct(30)
    setEfficiencyUpgrade(true)
    if (!hh.solar && hh.type === 'Residential') setAddSolar(true)
  }

  const labelStyle = { fontSize: 11, color: 'rgba(224,244,255,0.75)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }

  return (
    <Panel style={{ padding: 14 }}>
      <SectionTitle as="h3" action={<button onClick={applyRecommended} style={ghostButtonStyle('#00ffcc')}>✨ Apply AI plan</button>}>What-If Bill Simulator</SectionTitle>
      <div style={{ display: 'grid', gap: 12 }}>
        <label style={labelStyle}>
          Tariff plan
          <select value={tariff} onChange={e => setTariff(e.target.value)} style={{ background: 'rgba(0,212,255,0.08)', border: '1px solid rgba(0,212,255,0.25)', color: '#e0f4ff', fontSize: 11, padding: '5px 8px', borderRadius: 4 }}>
            {tariffs.map(t => <option key={t} value={t}>{t} · ₹{TARIFF_RATES[t]}/kWh{t === hh.tariff ? ' (current)' : ''}</option>)}
          </select>
        </label>
        <div>
          <label htmlFor={`shift-${idx}`} style={labelStyle}>
            Shift evening-peak use to off-peak
            <span style={{ fontFamily: 'Orbitron,monospace', color: '#ffaa00' }}>{shiftPct}%</span>
          </label>
          <input id={`shift-${idx}`} type="range" min={0} max={60} step={5} value={shiftPct} onChange={e => setShiftPct(parseInt(e.target.value, 10))} style={{ width: '100%', accentColor: '#ffaa00', marginTop: 4 }} />
          <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.45)' }}>
            {(result.peakShare * 100).toFixed(0)}% of this meter's day falls in {INDIA_PEAK_HOURS.start}:00–{INDIA_PEAK_HOURS.end}:00, billed at +20% under time-of-day rules.
          </div>
        </div>
        <label style={{ ...labelStyle, cursor: hh.solar ? 'not-allowed' : 'pointer', opacity: hh.solar ? 0.5 : 1 }}>
          <span>☀ Add rooftop solar {hh.solar && '(already installed)'}</span>
          <input type="checkbox" disabled={hh.solar} checked={addSolar} onChange={e => setAddSolar(e.target.checked)} style={{ accentColor: '#00ff88', width: 16, height: 16 }} />
        </label>
        <label style={{ ...labelStyle, cursor: 'pointer' }}>
          <span>💡 Efficiency retrofit (LED + 5-star appliances)</span>
          <input type="checkbox" checked={efficiencyUpgrade} onChange={e => setEfficiencyUpgrade(e.target.checked)} style={{ accentColor: '#00d4ff', width: 16, height: 16 }} />
        </label>
      </div>

      <div aria-live="polite" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8, marginTop: 14 }}>
        {[
          ['Current (ToD)', `₹${result.baselineBill.toLocaleString('en-IN')}`, 'rgba(224,244,255,0.85)'],
          ['Scenario', `₹${result.scenarioBill.toLocaleString('en-IN')}`, '#00ffcc'],
          [result.savings >= 0 ? 'You save' : 'Extra cost', `₹${Math.abs(result.savings).toLocaleString('en-IN')}`, savingColor],
        ].map(([l, v, c]) => (
          <div key={l} style={{ background: 'rgba(0,0,0,0.25)', borderRadius: 6, padding: '8px 10px', textAlign: 'center' }}>
            <div style={{ fontSize: 9, letterSpacing: 1, color: 'rgba(224,244,255,0.5)', textTransform: 'uppercase' }}>{l}</div>
            <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 15, fontWeight: 700, color: c, marginTop: 2 }}>{v}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.6)', marginTop: 8, lineHeight: 1.5 }}>
        Per month · {result.co2SavedKg > 0 ? <><span style={{ color: '#00ff88' }}>{result.co2SavedKg} kg CO₂</span> avoided · </> : null}
        {result.peakKwhShiftedPerDay > 0 ? <><span style={{ color: '#ffaa00' }}>{result.peakKwhShiftedPerDay} kWh/day</span> moved out of the grid's peak window</> : 'no peak relief yet'}
      </div>
    </Panel>
  )
}

const GRID_PRIORITIES = [['Cheapest', 0], ['Balanced', 0.5], ['Grid-first', 0.9]]
const NO_READINGS = []

function SmartScheduler({ idx }) {
  const hh = HH[idx]
  const loads = DEFERRABLE_LOADS[hh.type]
  const [loadKey, setLoadKey] = useState(loads[0].key)
  const [gridWeight, setGridWeight] = useState(0.5)
  const load = loads.find(l => l.key === loadKey) || loads[0]
  const plan = useMemo(() => planApplianceRun(idx, load, gridWeight), [idx, load, gridWeight])
  const inBest = (h) => (h - plan.best.start + 24) % 24 < load.hours
  const inHabit = (h) => (h - load.habitualStart + 24) % 24 < load.hours
  const moved = plan.best.start !== load.habitualStart

  return (
    <Panel style={{ padding: 14 }}>
      <SectionTitle as="h3" action={<span style={{ fontSize: 10, color: 'rgba(224,244,255,0.5)' }}>load-shift optimiser</span>}>Smart Appliance Scheduler</SectionTitle>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        {loads.map(l => <Chip key={l.key} active={l.key === load.key} color="#00ffcc" onClick={() => setLoadKey(l.key)}>{l.icon} {l.name}</Chip>)}
      </div>
      <div role="group" aria-label="Optimisation priority" style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        <span style={{ fontSize: 10, color: 'rgba(224,244,255,0.55)', marginRight: 2 }}>Optimise for</span>
        {GRID_PRIORITIES.map(([label, w]) => <Chip key={label} active={gridWeight === w} color="#ffaa00" onClick={() => setGridWeight(w)}>{label}</Chip>)}
      </div>

      <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(24, minmax(0,1fr))', gap: 2 }}>
        {plan.options.map(o => {
          const h = o.start
          const best = inBest(h)
          return (
            <div key={h} title={`${String(h).padStart(2, '0')}:00 · grid ${FLEET_STRESS[h]}% · starting here costs ₹${o.rupees.toFixed(0)}/run`}
              style={{ height: 34, borderRadius: 2, background: best ? '#00ffcc' : `${stressColor(FLEET_STRESS[h])}40`, boxShadow: best ? '0 0 10px rgba(0,255,204,0.45)' : 'none', outline: inHabit(h) ? '1px dashed rgba(255,68,68,0.85)' : 'none', outlineOffset: -1 }} />
          )
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: 'rgba(224,244,255,0.4)', marginTop: 3, fontFamily: 'Orbitron,monospace' }}>
        <span>00</span><span>06</span><span>12</span><span>18</span><span>23</span>
      </div>
      <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.5)', marginTop: 4 }}>
        Colour = forecast grid stress per hour · teal = recommended window · dashed red = usual time
      </div>

      <div aria-live="polite" style={{ marginTop: 12, background: 'rgba(0,255,204,0.05)', border: '1px solid rgba(0,255,204,0.18)', borderRadius: 6, padding: '10px 12px' }}>
        <div style={{ fontSize: 12, color: '#e0f4ff' }}>
          Run the {load.name.toLowerCase()} at <b style={{ color: '#00ffcc', fontFamily: 'Orbitron,monospace' }}>{formatHourWindow(plan.best.start, load.hours)}</b>
          {moved ? <> instead of <span style={{ color: '#ff8888' }}>{formatHourWindow(load.habitualStart, load.hours)}</span></> : ' — your usual time is already optimal'}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8, marginTop: 8 }}>
          {[
            ['Saves / month', `₹${Math.max(0, plan.monthlySaving).toLocaleString('en-IN')}`, plan.monthlySaving > 0 ? '#00ff88' : 'rgba(224,244,255,0.6)'],
            ['Grid stress', `${plan.stressRelief > 0 ? '−' : ''}${Math.abs(plan.stressRelief)} pts`, plan.stressRelief > 0 ? '#00ff88' : 'rgba(224,244,255,0.6)'],
            ['Peak kWh moved', `${Math.max(0, plan.peakKwhAvoidedPerMonth)}/mo`, '#ffaa00'],
          ].map(([l, v, c]) => (
            <div key={l} style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 9, letterSpacing: 1, color: 'rgba(224,244,255,0.5)', textTransform: 'uppercase' }}>{l}</div>
              <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 14, fontWeight: 700, color: c, marginTop: 2 }}>{v}</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.5)', marginTop: 8, lineHeight: 1.5 }}>
          {load.kw} kW × {load.hours}h, {load.runsPerMonth} runs/month · {plan.best.peakKwh === 0 ? 'clear of the 17–22h ToD surcharge' : 'overlaps the 17–22h ToD surcharge'}{hh.solar && plan.best.start >= 9 && plan.best.start + load.hours <= 17 ? ' · rooftop solar covers ~60% of this run' : ''}. Modelled on the fleet's day-ahead stress forecast.
        </div>
      </div>
    </Panel>
  )
}

export default function PageDetail() {
  const { isMobile, isTablet } = useViewport()
  const selectedHousehold = useGridStore(s => s.selectedHousehold)
  const setSelectedHousehold = useGridStore(s => s.setSelectedHousehold)
  const dataSource = useGridStore(s => s.dataSource)
  const { generating, progress, step, error, generate, retry, dismiss } = usePDFReport()
  const idx = selectedHousehold ?? 0
  const hh = HH[idx]
  const ec = effColor(hh.effScore)
  const nowHour = getIstHour()
  const hourData = useMemo(() => Array.from({ length: 24 }, (_, h) => getHourly(idx, h)), [idx])
  const billEst = monthlyBill(idx)
  const best = cheapestTariff(hh)
  const bestSaving = billEst - monthlyBill(idx, best)
  const peakShare = profileShare(idx, INDIA_PEAK_HOURS.start, INDIA_PEAK_HOURS.end)
  const peakProb = Math.round(Math.min(95, 25 + peakShare * 120 + sr(idx, 99) * 15))
  const months = useMemo(lastSixMonths, [])

  // Subscribe to this meter only — the feed updates another household every ~2s.
  const live = useGridStore(s => s.liveReadings[idx + 1]) || NO_READINGS
  const liveKwh = live.length ? live[live.length - 1].kwh : null

  function step_(delta) {
    setSelectedHousehold((idx + delta + HH.length) % HH.length)
  }

  return (
    <div style={{ padding: 16 }}>
      <PDFProgressOverlay generating={generating} progress={progress} step={step} error={error} onRetry={retry} onDismiss={dismiss} />
      <SectionTitle>Household Detail — Model Outputs</SectionTitle>
      <div style={{ display: 'flex', gap: 12, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button onClick={() => step_(-1)} aria-label="Previous household" style={ghostButtonStyle('#00d4ff')}>◀</button>
          <label className="sr-only" htmlFor="household-select">Household</label>
          <select id="household-select" value={idx} onChange={e => setSelectedHousehold(parseInt(e.target.value, 10))} style={{ background: 'rgba(0,212,255,0.08)', border: '1px solid rgba(0,212,255,0.25)', color: '#e0f4ff', fontSize: 11, padding: '6px 12px', borderRadius: 4, minWidth: isMobile ? 0 : 220, flex: isMobile ? 1 : undefined }}>
            {HH.map((h, i) => <option key={h.id} value={i}>{h.id} — {h.name}</option>)}
          </select>
          <button onClick={() => step_(1)} aria-label="Next household" style={ghostButtonStyle('#00d4ff')}>▶</button>
          <span style={{ fontSize: 11, color: 'rgba(224,244,255,0.6)' }}><span style={{ color: typeColor(hh.type) }}>{hh.type}</span> · {hh.zone} · {hh.city} · {hh.tariff}</span>
          {hh.solar && <span style={{ fontSize: 10, padding: '2px 7px', background: 'rgba(0,255,136,0.12)', color: '#00ff88', border: '1px solid rgba(0,255,136,0.3)', borderRadius: 3 }}>☀ SOLAR</span>}
          {liveKwh !== null && <span style={{ fontSize: 10, padding: '2px 7px', background: 'rgba(255,68,68,0.12)', color: '#ff6666', border: '1px solid rgba(255,68,68,0.3)', borderRadius: 3, fontFamily: 'Orbitron,monospace' }}>{dataSource === 'live' ? 'LIVE' : 'SIM'}: {liveKwh.toFixed(2)} kWh</span>}
        </div>
        <button onClick={() => generate(idx)} disabled={generating} style={{ ...ghostButtonStyle('#00d4ff'), padding: '8px 16px', opacity: generating ? 0.6 : 1 }}>
          📄 {generating ? 'Generating…' : 'Download PDF Report'}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : isTablet ? 'repeat(2,1fr)' : 'repeat(4,1fr)', gap: 8, marginBottom: 12 }}>
        <Stat label="Avg kWh/day" value={Math.round(dailyKwh(idx))} unit={`${hh.avgKwh} kWh/h average`} />
        <Stat label="Efficiency" value={hh.effScore} unit="/100" color={ec} />
        <Stat label="Monthly Bill" value={`₹${billEst.toLocaleString('en-IN')}`} unit={`${hh.tariff} @ ₹${TARIFF_RATES[hh.tariff]}/kWh`} color="#00ffcc" />
        <Stat label="Carbon/day" value={Math.round(dailyKwh(idx) * EMISSION_FACTOR)} unit="kg CO₂" color="#00ff88" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isTablet ? '1fr' : '1fr 1fr', gap: 12 }}>
        <Panel style={{ padding: 14 }}>
          <SectionTitle as="h3">Hourly Consumption Today</SectionTitle>
          <div style={{ height: 170 }}>
            <Line data={{
              labels: Array.from({ length: 24 }, (_, i) => `${i}h`),
              datasets: [{
                label: 'kWh', data: hourData, borderColor: '#00d4ff', backgroundColor: 'rgba(0,212,255,0.08)', fill: true, tension: 0.4, borderWidth: 2,
                pointRadius: hourData.map((_, h) => (h === nowHour ? 5 : 2)),
                pointBackgroundColor: hourData.map((v, h) => (h === nowHour ? '#ffffff' : h >= INDIA_PEAK_HOURS.start && h < INDIA_PEAK_HOURS.end ? '#ffaa00' : '#00d4ff')),
              }],
            }} options={CHART_DEFAULTS} />
          </div>
          <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.5)', marginTop: 6 }}>Amber points = IST peak window · white = now</div>
        </Panel>

        <Panel style={{ padding: 14 }}>
          <SectionTitle as="h3" action={<span style={{ fontSize: 10, color: dataSource === 'live' ? '#00ff88' : '#ffaa00' }}>{live.length} readings · {dataSource === 'live' ? 'live' : 'simulated'}</span>}>Meter Feed</SectionTitle>
          {live.length < 2 ? (
            <div style={{ height: 170, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: 'rgba(224,244,255,0.5)', textAlign: 'center', padding: 16 }}>
              Waiting for readings from {hh.id}… the feed samples one meter every ~2s, so this fills in over the next minute.
            </div>
          ) : (
            <div style={{ height: 170 }}>
              <Line data={{
                labels: live.map(r => new Date(r.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })),
                datasets: [{
                  label: 'kWh', data: live.map(r => r.kwh), borderColor: '#00ffcc', backgroundColor: 'rgba(0,255,204,0.08)', fill: true, tension: 0.3, borderWidth: 1.5,
                  pointRadius: live.map(r => (r.is_anomaly ? 5 : 1.5)), pointBackgroundColor: live.map(r => (r.is_anomaly ? '#ff4444' : '#00ffcc')),
                }],
              }} options={{ ...CHART_DEFAULTS, animation: false, scales: { ...CHART_DEFAULTS.scales, x: { ...CHART_DEFAULTS.scales.x, ticks: { ...CHART_DEFAULTS.scales.x.ticks, maxTicksLimit: 6 } } } }} />
            </div>
          )}
        </Panel>

        <Panel style={{ padding: 14 }}>
          <SectionTitle as="h3">ML Model Predictions</SectionTitle>
          {[
            ['DEMAND FORECAST', `Tonight's peak ≈ ${Math.max(...hourData.slice(17, 22)).toFixed(1)} kWh at ${String(17 + hourData.slice(17, 22).indexOf(Math.max(...hourData.slice(17, 22)))).padStart(2, '0')}:00 · ${(sr(idx, 1) * 1.5 + 0.2).toFixed(1)} kWh vs yesterday`],
            ['PEAK CLASSIFIER', `Overload contribution risk: ${peakProb}% · ${peakProb > 70 ? '⚠ HIGH RISK' : peakProb > 50 ? '⚡ ELEVATED' : '✓ LOW RISK'}`],
            ['BILL OPTIMISER', best === hh.tariff ? `₹${billEst.toLocaleString('en-IN')}/mo · current ${hh.tariff} plan is already the cheapest eligible` : `Switch to ${best} → save ₹${bestSaving.toLocaleString('en-IN')}/mo`],
            ['CUSTOMER SEGMENT', `${hh.segment} · confidence ${Math.round(78 + sr(idx, 7) * 18)}% · ${hh.zone} zone`],
          ].map(([name, detail]) => (
            <div key={name} style={{ marginBottom: 8, background: 'rgba(0,212,255,0.04)', border: '1px solid rgba(0,212,255,0.1)', borderRadius: 6, padding: '9px 11px' }}>
              <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 9, fontWeight: 700, letterSpacing: 1, color: '#00ffcc', marginBottom: 3 }}>{name}</div>
              <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.78)' }}>{detail}</div>
            </div>
          ))}
        </Panel>

        <WhatIfSimulator key={idx} idx={idx} />

        <SmartScheduler key={`sched-${idx}`} idx={idx} />

        <Panel style={{ padding: 14 }}>
          <SectionTitle as="h3">Appliance Breakdown</SectionTitle>
          <div style={{ height: 170 }}>
            <Doughnut data={{
              labels: APPLIANCES[hh.type].map(a => a[0]),
              datasets: [{ data: APPLIANCES[hh.type].map(a => a[1]), backgroundColor: DONUT_COLORS.map(c => c + '44'), borderColor: DONUT_COLORS, borderWidth: 1.5 }],
            }} options={{ ...CHART_DEFAULTS, scales: {}, plugins: { legend: { position: 'right', labels: { color: '#8899aa', font: { size: 10 }, boxWidth: 8, padding: 6 } }, tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw}% · ~${Math.round(dailyKwh(idx) * ctx.raw / 100)} kWh/day` } } } }} />
          </div>
        </Panel>

        <Panel style={{ padding: 14 }}>
          <SectionTitle as="h3">Billing History (6M)</SectionTitle>
          <div style={{ height: 170 }}>
            <Bar data={{ labels: months, datasets: [{ label: 'Bill', data: months.map((_, i) => (i === 5 ? billEst : Math.round(billEst * (0.8 + sr(idx, i) * 0.4)))), backgroundColor: months.map((_, i) => (i === 5 ? 'rgba(0,255,204,0.5)' : 'rgba(0,255,204,0.2)')), borderColor: '#00ffcc', borderWidth: 1.5 }] }}
              options={{ ...CHART_DEFAULTS, scales: { x: CHART_DEFAULTS.scales.x, y: { ...CHART_DEFAULTS.scales.y, ticks: { ...CHART_DEFAULTS.scales.y.ticks, callback: v => '₹' + v.toLocaleString('en-IN') } } } }} />
          </div>
          <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.5)', marginTop: 6 }}>Latest bar = current month estimate</div>
        </Panel>
      </div>
    </div>
  )
}
