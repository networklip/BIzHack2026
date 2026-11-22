/**
 * Bill tab: what-if simulator and smart appliance scheduler together, plus the tariff
 * comparison and six months of bills computed from the simulated history.
 */
import { useMemo, useState } from 'react'
import { Bar } from 'react-chartjs-2'
import { Sparkles, WashingMachine, PlugZap, Flame, Snowflake, Server, Factory, Cog, Sun, Lightbulb } from 'lucide-react'
import { HOUSEHOLDS as HH } from '../../data/households'
import { TARIFF_RATES, INDIA_PEAK_HOURS } from '../../constants'
import { eligibleTariffs, cheapestTariff, typicalStress } from '../../sim/selectors'
import { simulateBill } from '../../sim/whatif'
import { DEFERRABLE_LOADS, planApplianceRun, formatHourWindow } from '../../sim/scheduler'
import { stressBand } from '../../sim/status'
import { monthlyHistory } from '../../ai/report'
import { chartOptions, TOKENS, alpha } from '../../charts/theme'
import { Panel, PanelHeader, Button, Chip, ChipGroup, Field, Select, Switch, DataTable, Badge, cx } from '../../components/ui'

const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`
const LOAD_ICONS = { washing: WashingMachine, plug: PlugZap, flame: Flame, snowflake: Snowflake, server: Server, factory: Factory, cog: Cog }
const STRESS = typicalStress()

function WhatIf({ idx }) {
  const hh = HH[idx]
  const [tariff, setTariff] = useState(hh.tariff)
  const [shiftPct, setShiftPct] = useState(0)
  const [addSolar, setAddSolar] = useState(false)
  const [retrofit, setRetrofit] = useState(false)
  const r = simulateBill(idx, { tariff, shiftPct, addSolar, efficiencyUpgrade: retrofit })
  const best = cheapestTariff(hh)
  const savingTone = r.savings > 0 ? 'good' : r.savings < 0 ? 'critical' : 'muted'
  function applyPlan() {
    setTariff(best)
    setShiftPct(30)
    setRetrofit(true)
    if (!hh.solar && hh.type === 'Residential') setAddSolar(true)
  }
  return (
    <Panel>
      <PanelHeader title="What-if bill simulator" description="Baseline is this household’s monthly bill with time-of-day pricing — the same figure shown everywhere." action={<Button size="sm" tone="teal" icon={Sparkles} onClick={applyPlan}>Apply AI plan</Button>} />
      <Field label="Tariff plan" htmlFor={`tariff-${idx}`}>
        <Select id={`tariff-${idx}`} value={tariff} onChange={setTariff} options={eligibleTariffs(hh).map((t) => ({ value: t, label: `${t} · ₹${TARIFF_RATES[t]}/kWh${t === hh.tariff ? ' (current)' : ''}` }))} />
      </Field>
      <Field inline={false} htmlFor={`shift-${idx}`} label={<>Move evening-peak use off-peak: <span className="gp-num text-warn">{shiftPct}%</span></>} description={`${Math.round(r.peakShare * 100)}% of this meter’s day falls in ${INDIA_PEAK_HOURS.start}:00–${INDIA_PEAK_HOURS.end}:00, billed at +20%.`}>
        <input id={`shift-${idx}`} type="range" className="gp-range" min={0} max={60} step={5} value={shiftPct} onChange={(e) => setShiftPct(+e.target.value)} />
      </Field>
      <Field label={<span className="inline-flex items-center gap-2"><Sun size={16} aria-hidden="true" className="text-good" />Add rooftop solar</span>} description={hh.solar ? 'Already installed' : 'Covers ~60% of daytime draw'}>
        <Switch checked={addSolar} onChange={setAddSolar} disabled={hh.solar} label="Add rooftop solar" />
      </Field>
      <Field label={<span className="inline-flex items-center gap-2"><Lightbulb size={16} aria-hidden="true" className="text-cyan" />Efficiency retrofit</span>} description="LED lighting and 5-star appliances">
        <Switch checked={retrofit} onChange={setRetrofit} label="Efficiency retrofit" />
      </Field>
      <div aria-live="polite" className="grid grid-cols-3 gap-2 mt-3">
        {[['Current', rupees(r.baselineBill), 'muted'], ['Scenario', rupees(r.scenarioBill), 'teal'], [r.savings >= 0 ? 'You save' : 'Extra cost', rupees(Math.abs(r.savings)), savingTone]].map(([l, v, tone]) => (
          <div key={l} className={cx('rounded-md bg-void/40 p-3 text-center', `tone-${tone}`)}>
            <div className="gp-label">{l}</div>
            <div className="gp-num text-md text-tone mt-1">{v}</div>
          </div>
        ))}
      </div>
      <p className="gp-caption mt-2">Per month{r.co2SavedKg > 0 ? ` · ${r.co2SavedKg} kg CO₂ avoided` : ''}{r.peakKwhShiftedPerDay > 0 ? ` · ${r.peakKwhShiftedPerDay} kWh/day moved out of the peak` : ''}.</p>
    </Panel>
  )
}

const PRIORITIES = [{ value: 0, label: 'Cheapest' }, { value: 0.5, label: 'Balanced' }, { value: 0.9, label: 'Grid-first' }]

function Scheduler({ idx }) {
  const hh = HH[idx]
  const loads = DEFERRABLE_LOADS[hh.type]
  const [key, setKey] = useState(loads[0].key)
  const [weight, setWeight] = useState(0.5)
  const load = loads.find((l) => l.key === key) || loads[0]
  const plan = useMemo(() => planApplianceRun(idx, load, weight), [idx, load, weight])
  const inBest = (h) => (h - plan.best.start + 24) % 24 < load.hours
  const inHabit = (h) => (h - load.habitualStart + 24) % 24 < load.hours
  const moved = plan.best.start !== load.habitualStart
  return (
    <Panel>
      <PanelHeader title="Smart appliance scheduler" description="Picks the start time that balances your ToD bill against the fleet’s forecast grid stress." />
      <div className="flex flex-wrap gap-2 mb-3" role="group" aria-label="Appliance">
        {loads.map((l) => <Chip key={l.key} tone="teal" icon={LOAD_ICONS[l.icon]} active={l.key === load.key} onClick={() => setKey(l.key)}>{l.name}</Chip>)}
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="text-sm text-muted">Optimise for</span>
        <ChipGroup label="Optimisation priority" tone="warn" value={weight} onChange={setWeight} options={PRIORITIES} />
      </div>
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }} aria-hidden="true">
        {plan.options.map((o) => {
          const h = o.start
          const tone = inBest(h) ? 'teal' : stressBand(STRESS[h]).tone
          return <div key={h} title={`${String(h).padStart(2, '0')}:00 · grid ${Math.round(STRESS[h])}% · ₹${o.rupees.toFixed(0)}/run`} className={cx('h-9 rounded-sm', `tone-${tone}`, inBest(h) ? 'bg-teal shadow-[0_0_10px_rgb(var(--gp-teal-rgb)/0.5)]' : 'bg-tone-soft', inHabit(h) && 'outline outline-1 outline-dashed outline-critical -outline-offset-1')} />
        })}
      </div>
      <div className="flex justify-between gp-caption mt-1"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
      <p className="gp-caption mt-1">Colour = typical grid stress for that hour · solid teal = recommended window · dashed red = usual time</p>
      <div aria-live="polite" className="mt-3 rounded-md border border-teal/30 bg-teal/5 p-3">
        <div className="text-sm text-ink">
          Run the {load.name.toLowerCase()} at <b className="gp-num text-teal">{formatHourWindow(plan.best.start, load.hours)}</b>
          {moved ? <> instead of <span className="text-critical">{formatHourWindow(load.habitualStart, load.hours)}</span></> : ' — your usual time is already the best one'}
        </div>
        <div className="grid grid-cols-3 gap-2 mt-2">
          {[['Saves / month', rupees(Math.max(0, plan.monthlySaving)), plan.monthlySaving > 0 ? 'good' : 'muted'], ['Grid stress', `${plan.stressRelief > 0 ? '−' : ''}${Math.abs(plan.stressRelief)} pts`, plan.stressRelief > 0 ? 'good' : 'muted'], ['Peak kWh moved', `${Math.max(0, plan.peakKwhAvoidedPerMonth)}/mo`, 'warn']].map(([l, v, tone]) => (
            <div key={l} className={cx('text-center', `tone-${tone}`)}><div className="gp-label">{l}</div><div className="gp-num text-tone mt-1">{v}</div></div>
          ))}
        </div>
        <p className="gp-caption mt-2">{load.kw} kW × {load.hours} h, {load.runsPerMonth} runs a month · {plan.best.peakKwh === 0 ? 'clear of the 17–22 h surcharge' : 'overlaps the 17–22 h surcharge'}{hh.solar && plan.best.start >= 9 && plan.best.start + load.hours <= 17 ? ' · rooftop solar covers ~60% of this run' : ''}.</p>
      </div>
    </Panel>
  )
}

export function BillTab({ idx, T }) {
  const hh = HH[idx]
  const months = useMemo(() => monthlyHistory(idx, T), [idx, Math.floor(T / 24)]) // eslint-disable-line react-hooks/exhaustive-deps
  const tariffs = eligibleTariffs(hh).map((t) => ({ id: t, tariff: t, rate: TARIFF_RATES[t], bill: simulateBill(idx, { tariff: t }).scenarioBill, current: t === hh.tariff }))
  return (
    <div className="grid xl:grid-cols-2 gap-4">
      <WhatIf idx={idx} />
      <Scheduler idx={idx} />
      <Panel>
        <PanelHeader title="Tariff comparison" description="Monthly bill under each plan this meter can use, with ToD pricing." />
        <DataTable caption="Tariff options" rows={tariffs} columns={[
          { key: 'tariff', label: 'Plan', primary: true, render: (r) => <span className="flex items-center gap-2 text-ink">{r.tariff}{r.current && <Badge tone="cyan">Current</Badge>}{r.tariff === cheapestTariff(hh) && <Badge tone="good">Cheapest</Badge>}</span> },
          { key: 'rate', label: 'Rate', align: 'right', render: (r) => <span className="gp-num">₹{r.rate}/kWh</span> },
          { key: 'bill', label: 'Bill / month', align: 'right', render: (r) => <span className="gp-num text-teal">{rupees(r.bill)}</span> },
        ]} />
      </Panel>
      <Panel>
        <PanelHeader title="Bills, last six months" description="Computed hour by hour from the simulated meter history at ToD rates." />
        <div style={{ height: 200 }}>
          <Bar
            data={{ labels: months.map((m) => m.label), datasets: [{ label: 'Bill', data: months.map((m) => m.bill), backgroundColor: alpha(TOKENS.teal, 0.3), borderColor: TOKENS.teal, borderWidth: 1.5, borderRadius: 3 }] }}
            options={chartOptions({ y: { format: (v) => `₹${(v / 1000).toFixed(0)}k` }, tooltip: { callbacks: { label: (c) => `₹${c.raw.toLocaleString('en-IN')} · ${months[c.dataIndex].kwh.toFixed(0)} kWh` } } })}
            aria-label={`Monthly bills: ${months.map((m) => `${m.label} ₹${m.bill}`).join(', ')}`}
            role="img"
          />
        </div>
      </Panel>
    </div>
  )
}
