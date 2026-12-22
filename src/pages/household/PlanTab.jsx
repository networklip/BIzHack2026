/**
 * Plan tab: a monthly bill target with where the month is heading, and the recommendations the
 * household has chosen to act on. TargetSummary is the short version shown on Home.
 */
import { memo, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Line } from 'react-chartjs-2'
import { ArrowRight, Target } from 'lucide-react'
import { useGridStore } from '../../store'
import { isBudget } from '../../store/uiSlice'
import { HOUSEHOLDS as HH } from '../../data/households'
import { bill } from '../../sim/selectors'
import { budgetStatus, billCurve, planSaving, suggestedTargets } from '../../sim/budget'
import { recommendationsFor } from '../../ai/recommendations'
import { chartOptions, SERIES, TOKENS, alpha } from '../../charts/theme'
import { Panel, PanelHeader, Button, Badge, EmptyState, Switch, toast, cx } from '../../components/ui'

const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`

function useChosen(id) {
  const actions = useGridStore((s) => s.plan.actions)
  return useMemo(() => Object.keys(actions).filter((k) => k.startsWith(`${id}:`)).map((k) => k.slice(id.length + 1)), [actions, id])
}

/** One bar: spent so far (solid), projected month end (tint), and the target as a tick. */
function TargetBar({ s }) {
  const max = Math.max(s.target, s.projected) * 1.05
  const pct = (v) => `${Math.min(100, (v / max) * 100)}%`
  return (
    <div className={cx('relative h-3 rounded bg-ink/10', `tone-${s.tone}`)} role="img" aria-label={`${rupees(s.soFar)} so far, ${rupees(s.projected)} projected, target ${rupees(s.target)}`}>
      <span className="absolute inset-y-0 left-0 rounded" style={{ width: pct(s.projected), background: 'rgb(var(--c) / 0.3)' }} />
      <span className="absolute inset-y-0 left-0 rounded" style={{ width: pct(s.soFar), background: 'rgb(var(--c))' }} />
      <span className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: pct(s.target) }} />
    </div>
  )
}

function headline(s) {
  if (s.state === 'over') return `Already ${rupees(s.soFar - s.target)} over the target`
  if (s.state === 'risk') return `Heading for ${rupees(s.gap)} over the target`
  return `On track to finish ${rupees(-s.gap)} under the target`
}

/** Home card row: progress against the target, or an invitation to set one. */
export function TargetSummary({ idx, T, scenarios }) {
  const id = HH[idx].id
  const target = useGridStore((s) => s.plan.budgets[id])
  const to = `/household/${id}?tab=plan`
  if (!target) {
    return (
      <Link to={to} className="gp-panel mt-3 p-3 flex items-center gap-3 text-sm text-ink hover:text-cyan">
        <Target size={16} aria-hidden="true" className="text-cyan flex-shrink-0" />
        <span className="flex-1">Set a monthly bill target and track it here</span>
        <ArrowRight size={14} aria-hidden="true" />
      </Link>
    )
  }
  const s = budgetStatus(idx, T, scenarios, target)
  return (
    <Link to={to} className="gp-panel mt-3 p-3 block">
      <span className="flex flex-wrap items-center justify-between gap-2 mb-2 text-sm">
        <span className="text-ink">{headline(s)}</span>
        <span className="text-muted">Target <span className="gp-num text-ink">{rupees(target)}</span></span>
      </span>
      <TargetBar s={s} />
    </Link>
  )
}

function TargetForm({ idx, target, onDone }) {
  const id = HH[idx].id
  const setBudget = useGridStore((s) => s.setBudget)
  const [draft, setDraft] = useState(target ? String(target) : '')
  const [error, setError] = useState('')
  const field = `target-${id}`
  function save(value) {
    const n = Number(value)
    if (!isBudget(n)) { setError('Enter a whole number of rupees, from 100 to 1,00,00,000.'); return }
    setBudget(id, n)
    toast.success(`Target set: ${rupees(n)} a month`)
    onDone?.()
  }
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); save(draft.replace(/[₹,\s]/g, '')) }}>
      <label htmlFor={field} className="block text-sm text-ink mb-1.5">Monthly bill target (₹)</label>
      <div className="flex flex-wrap gap-2">
        <input id={field} inputMode="numeric" autoComplete="off" className="gp-input w-40" value={draft} placeholder={String(suggestedTargets(idx)[1].value)}
          aria-invalid={Boolean(error)} aria-describedby={`${field}-help`} onChange={(e) => { setDraft(e.target.value); setError('') }} />
        <Button type="submit" icon={Target}>Save target</Button>
        {onDone && <Button variant="ghost" onClick={onDone}>Cancel</Button>}
      </div>
      <p id={`${field}-help`} className={cx('mt-1.5 text-xs', error ? 'text-critical' : 'text-dim')} role={error ? 'alert' : undefined}>
        {error || `A typical month for ${id} is ${rupees(bill(idx))}.`}
      </p>
      <div className="flex flex-wrap gap-2 mt-3" role="group" aria-label="Suggested targets">
        {suggestedTargets(idx).map((o) => <button key={o.pct} type="button" className="gp-chip" onClick={() => save(o.value)}>{rupees(o.value)} · {o.pct}% less</button>)}
      </div>
    </form>
  )
}

function TargetChart({ idx, T, scenarios, target }) {
  const c = useMemo(() => billCurve(idx, T, scenarios), [idx, T, scenarios])
  const label = `Running bill this month: ${rupees(c.observed.at(-1))} so far, ${rupees(c.projected.at(-1))} projected${target ? `, target ${rupees(target)}` : ''}`
  return (
    <div className="gp-chart" style={{ height: 240 }}>
      <Line role="img" aria-label={label}
        data={{ labels: c.labels, datasets: [
          { label: 'Bill so far', data: c.observed, borderColor: SERIES[0], backgroundColor: alpha(SERIES[0], 0.12), fill: true, borderWidth: 2, pointRadius: 0 },
          { label: 'Projected', data: c.projected, borderColor: SERIES[0], borderDash: [5, 4], borderWidth: 2, pointRadius: 0 },
          ...(target ? [{ label: 'Target', data: c.labels.map(() => target), borderColor: TOKENS.text, borderWidth: 1.5, pointRadius: 0 }] : []),
        ] }}
        options={chartOptions({ legend: true, x: { title: 'Day of the month' }, y: { format: (v) => `₹${Number(v).toLocaleString('en-IN')}` }, tooltip: { callbacks: { title: (items) => `Day ${items[0]?.label}`, label: (x) => `${x.dataset.label}: ${rupees(x.raw)}` } } })}
      />
    </div>
  )
}

export const PlanTab = memo(function PlanTab({ idx, T, scenarios }) {
  const id = HH[idx].id
  const target = useGridStore((s) => s.plan.budgets[id])
  const setBudget = useGridStore((s) => s.setBudget)
  const toggle = useGridStore((s) => s.togglePlanAction)
  const chosen = useChosen(id)
  const [editing, setEditing] = useState(false)
  const recs = recommendationsFor(idx)
  const active = recs.filter((r) => chosen.includes(r.id)).map((r) => r.id)
  const saving = planSaving(idx, active)
  const s = target ? budgetStatus(idx, T, scenarios, target, active) : null

  function clear() {
    setBudget(id, null)
    toast.info('Target removed', { action: { label: 'Undo', onClick: () => setBudget(id, target) } })
  }

  return (
    <div className="grid xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-4 items-start">
      <Panel>
        <PanelHeader title="Monthly target" description="You get a notification if the projected bill moves above it."
          action={s && !editing && <div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Change</Button><Button size="sm" variant="ghost" onClick={clear}>Remove</Button></div>} />
        {!s || editing ? <TargetForm key={id} idx={idx} target={target} onDone={target ? () => setEditing(false) : undefined} /> : (
          <>
            <div className="flex flex-wrap items-center gap-2 mb-3" aria-live="polite">
              <Badge tone={s.tone} dot>{s.label}</Badge>
              <span className="text-md text-ink font-semibold">{headline(s)}</span>
            </div>
            <TargetBar s={s} />
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
              {[['So far', rupees(s.soFar)], ['Projected', rupees(s.projected)], ['Target', rupees(s.target)], ['Left per day', `${rupees(s.perDayLeft)}`]].map(([l, v]) => (
                <div key={l}><dt className="gp-label">{l}</dt><dd className="gp-num text-md text-ink">{v}</dd></div>
              ))}
            </dl>
          </>
        )}
        <h3 className="text-sm font-semibold text-ink mt-4 mb-2">This month’s bill, day by day</h3>
        <TargetChart idx={idx} T={T} scenarios={scenarios} target={target} />
        <p className="gp-caption mt-2">A typical day costs {rupees(bill(idx) / 30)}. The projection is the bill so far plus typical days for the rest of the month.</p>
      </Panel>
      <Panel>
        <PanelHeader title="Savings plan" description="Choose what this household will do. Your choices are saved in this browser." />
        {recs.length === 0 ? <EmptyState tone="good" title="Nothing to suggest" message="This household is already on its cheapest set-up." /> : (
          <>
            <ul className="divide-y divide-ink/10">
              {recs.map((r) => (
                <li key={r.id} className="flex items-start gap-3 py-3 first:pt-0">
                  <Switch checked={active.includes(r.id)} onChange={() => toggle(id, r.id)} label={`Add to plan: ${r.title}`} />
                  <div className="flex-1 min-w-0"><div className="text-sm text-ink">{r.title}</div><div className="gp-caption">{r.detail}</div></div>
                  <span className="gp-num text-good text-sm">−{rupees(r.saving)}/mo</span>
                </li>
              ))}
            </ul>
            <div className="border-t border-line pt-3 mt-1" aria-live="polite">
              <div className="flex items-baseline justify-between gap-3"><span className="text-sm text-muted">Together, in a full month</span><span className="gp-num text-md text-ink">{saving ? `−${rupees(saving)}` : rupees(0)}</span></div>
              {s && active.length > 0 && <div className="flex items-baseline justify-between gap-3 mt-1"><span className="text-sm text-muted">This month, if you start today</span><span className="gp-num text-ink">{rupees(s.withPlan)}</span></div>}
              <p className="gp-caption mt-2">{active.length > 1 ? 'The combined figure is lower than adding the items up, because they overlap.' : active.length ? '' : 'Nothing chosen yet.'} The simulated meter keeps its usual pattern, so choosing items doesn’t change its readings.</p>
            </div>
          </>
        )}
      </Panel>
    </div>
  )
})
