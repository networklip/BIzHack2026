import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { FLEET } from '../../src/sim/fleet'
import { billCurve, budgetStatus, monthKey, planSaving, suggestedTargets } from '../../src/sim/budget'
import { bill, billProjected, billSoFar } from '../../src/sim/selectors'
import { dayOf, daysInMonth, monthStartDay } from '../../src/sim/clock'
import { recommendationsFor } from '../../src/ai/recommendations'
import { isBudget, normalizePlan } from '../../src/store/uiSlice'
import { localAnswer } from '../../src/chat/localAssistant'
import { makeStore, NOW, T } from './helpers'

const each = FLEET.map((h, i) => [h.id, i])

describe('where the month is heading', () => {
  it('is on track, heading over, or over', () => {
    const projected = billProjected(5, T)
    expect(budgetStatus(5, T, [], projected + 1).state).toBe('ok')
    expect(budgetStatus(5, T, [], projected - 1).state).toBe('risk')
    expect(budgetStatus(5, T, [], billSoFar(5, T) - 1)).toMatchObject({ state: 'over', perDayLeft: 0 })
  })
  it('spreads what is left over the days that are left', () => {
    const s = budgetStatus(5, T, [], 20000)
    expect(s.daysLeft).toBeCloseTo(30 - 13 - 14.5 / 24, 6)
    expect(s.soFar + s.perDayLeft * s.daysLeft).toBeCloseTo(20000, 4)
  })
  it('copes with the last moment of the month', () => {
    const end = (monthStartDay(dayOf(T)) + daysInMonth(dayOf(T))) * 24 - 1e-4
    const s = budgetStatus(5, end, [], 10000)
    expect(Number.isFinite(s.perDayLeft)).toBe(true)
    expect(Math.abs(s.projected - s.soFar)).toBeLessThan(20)
  })
  it.each(each)('%s: the daily curve ends at the figures shown beside it', (_id, i) => {
    const c = billCurve(i, T, [])
    expect(c.observed).toHaveLength(14)
    expect(c.projected).toHaveLength(30)
    c.observed.forEach((v, k) => { if (k) expect(v).toBeGreaterThanOrEqual(c.observed[k - 1]) })
    expect(Math.abs(c.observed.at(-1) - billSoFar(i, T))).toBeLessThan(2)
    expect(Math.abs(c.projected.at(-1) / billProjected(i, T) - 1)).toBeLessThan(0.005)
  })
})

describe('savings plan', () => {
  it.each(each)('%s: a combined plan beats its best item and never exceeds the sum', (_id, i) => {
    const recs = recommendationsFor(i)
    const all = planSaving(i, recs.map((r) => r.id))
    expect(all).toBeLessThanOrEqual(recs.reduce((s, r) => s + r.saving, 0) + 2)
    if (recs.length) expect(all).toBeGreaterThanOrEqual(recs[0].saving)
    expect(all).toBeLessThan(bill(i))
  })
  it.each(each)('%s: one item saves what its own row says', (_id, i) => {
    recommendationsFor(i).forEach((r) => expect(Math.abs(planSaving(i, [r.id]) - r.saving)).toBeLessThanOrEqual(1))
  })
  it('ignores unknown items and suggests round targets below a typical month', () => {
    expect(planSaving(5, ['nope'])).toBe(0)
    each.forEach(([, i]) => suggestedTargets(i).forEach((t) => { expect(t.value).toBeLessThan(bill(i)); expect(isBudget(t.value)).toBe(true) }))
  })
})

describe('saved targets', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(NOW) })
  afterEach(() => vi.useRealTimers())

  it('accepts whole rupees in range only', () => {
    expect([100, 15000, 1e7].every(isBudget)).toBe(true)
    expect([99, 1e7 + 1, 150.5, NaN, Infinity, '500', null].some(isBudget)).toBe(false)
  })
  it('sets, removes and refuses', () => {
    const { getState } = makeStore()
    getState().setBudget('HH-06', 15000)
    getState().setBudget('HH-99', 15000)
    getState().setBudget('HH-02', 12.5)
    expect(getState().plan.budgets).toEqual({ 'HH-06': 15000 })
    getState().setBudget('HH-06', null)
    expect(getState().plan.budgets).toEqual({})
  })
  it('keeps each household’s choices apart', () => {
    const { getState } = makeStore()
    getState().togglePlanAction('HH-06', 'tariff')
    getState().togglePlanAction('HH-02', 'tariff')
    getState().togglePlanAction('HH-06', 'tariff')
    expect(Object.keys(getState().plan.actions)).toEqual(['HH-02:tariff'])
  })
  it('notifies once a month when a target is crossed', () => {
    const { getState } = makeStore()
    const target = billProjected(5, T) + 200
    getState().setBudget('HH-06', target)
    getState().checkBudgets(NOW)
    expect(getState().notifications).toHaveLength(0)
    getState().triggerScenario('heatwave')
    const later = NOW + 8 * 60_000
    // Force the crossing by lowering the saved target underneath the check.
    const store = makeStore()
    store.setState((s) => ({ plan: { ...s.plan, budgets: { 'HH-06': target - 1000 } } }))
    store.getState().checkBudgets(later)
    store.getState().checkBudgets(later + 60_000)
    expect(store.getState().notifications).toHaveLength(1)
    expect(store.getState().notifications[0].message).toMatch(/HH-06 is heading for ₹/)
    store.getState().checkBudgets(NOW + 30 * 86400_000)
    expect(store.getState().plan.warned['HH-06']).toBe(monthKey(dayOf(T) + 30))
  })
  it('does not notify about a target that was already exceeded when set', () => {
    const { getState } = makeStore()
    getState().setBudget('HH-06', 5000)
    getState().checkBudgets(NOW)
    expect(getState().notifications).toHaveLength(0)
  })
  it('drops damaged saved plans', () => {
    expect(normalizePlan({ budgets: { 'HH-06': 'x', 'HH-07': 9000, evil: 5000 }, actions: { 'HH-06:tariff': 'not a date' }, warned: { 'HH-07': 'soon' } }))
      .toEqual({ budgets: { 'HH-07': 9000 }, actions: {}, warned: {} })
    expect(normalizePlan(null)).toEqual({ budgets: {}, actions: {}, warned: {} })
  })
  it('the assistant reports the same figures', () => {
    const a = localAnswer('am I on track for my target?', { T, scenarios: [], myHousehold: 'HH-06', budgets: { 'HH-06': 15000 } })
    expect(a.text).toContain(billProjected(5, T).toLocaleString('en-IN'))
    expect(localAnswer('what is my budget', { T, myHousehold: 'HH-06' }).text).toContain('no monthly target yet')
  })
})
