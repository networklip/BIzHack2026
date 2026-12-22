import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { restoreState, sharedState } from '../../src/store/persisted'
import { normalizeFrame } from '../../src/store/dataSlice'
import { MAX_OPEN_CRITICAL, pruneAlertList, makeAlert, RESOLVED_TTL_MS } from '../../src/store/alertSlice'
import { csvCell, toCsv } from '../../src/utils/csv'
import { LEGACY_REDIRECTS, normalizePage, PAGE_ALIASES, PAGE_ROUTE_MAP, pageToPath, pathToPage, isKnownPath, householdFromPath } from '../../src/store/navigation'
import { num, signedPct } from '../../src/utils/format'
import { makeStore, NOW } from './helpers'

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(NOW) })
afterEach(() => vi.useRealTimers())

describe('restoring saved state', () => {
  const current = () => makeStore().getState()

  it.each([null, undefined, 'text', 42, []])('falls back to defaults for %j', (bad) => {
    const s = restoreState(bad, current())
    expect(s.filters).toMatchObject({ zone: 'all', type: 'all', city: 'all' })
    expect(s.timelineMode).toBe('live')
    expect(s.alerts).toEqual([])
  })

  it('replaces every damaged field with something a page can render', () => {
    const s = restoreState({
      filters: { zone: 'Moon', type: 7, city: 'Delhi', hour: 99 }, timelineMode: 'warp', myHousehold: 'HH-99',
      alerts: [null, 'x', { hh: 'HH-01', createdAt: 'nonsense' }], notifications: [{ id: 1 }, { id: 'n', message: 'ok', timestamp: new Date(NOW).toISOString() }],
      chatHistory: [{ role: 'system', content: 'x', id: 'a' }, { role: 'user', content: 'hello', id: 'b', actions: 'no' }],
      scenarios: [{ type: 'constructor', id: 'x', startT: 1, endT: 2 }, { type: 'heatwave', id: 'y', startT: 1, endT: 2 }],
      settings: 'broken', plan: 3, joinedChallenges: 'no', dismissedBanners: [1, 'a'],
    }, current())
    expect(s.filters).toMatchObject({ zone: 'all', type: 'all', city: 'Delhi' })
    expect(s.timelineMode).toBe('live')
    expect(s.myHousehold).toBe('HH-06')
    expect(s.alerts).toHaveLength(1)
    expect(Number.isFinite(Date.parse(s.alerts[0].createdAt))).toBe(true)
    expect(s.notifications.map((n) => n.id)).toEqual(['n'])
    expect(s.chatHistory).toMatchObject([{ id: 'b', actions: [] }])
    expect(s.scenarios.map((x) => x.id)).toEqual(['y'])
    expect(s.settings.notifications.enabled).toBe(true)
    expect(s.dismissedBanners).toEqual(['a'])
  })

  it('does not carry one tab’s view into another', () => {
    const s = sharedState({ filters: { zone: 'North' }, myHousehold: 'HH-02' }, current())
    expect(s).not.toHaveProperty('filters')
    expect(s.myHousehold).toBe('HH-02')
  })
})

describe('alerts', () => {
  const raise = (s, hh, severity = 'warning') => s.getState().raiseAlert({ key: `${hh}:ANOMALY`, hh, type: 'ANOMALY', severity, message: 'm' })

  it('updates an open alert instead of duplicating it, then resolves it', () => {
    const s = makeStore()
    expect(raise(s, 'HH-01').isNew).toBe(true)
    expect(raise(s, 'HH-01', 'critical').isNew).toBe(false)
    expect(s.getState().alerts).toHaveLength(1)
    expect(s.getState().alerts[0].severity).toBe('critical')
    s.getState().clearCondition('HH-01:ANOMALY')
    expect(s.getState().alerts[0]).toMatchObject({ status: 'resolved', resolvedBy: 'auto' })
    expect(s.getState().kpis.active_alerts).toBe(0)
    expect(raise(s, 'HH-01').isNew).toBe(true)
  })
  it('caps criticals and undoes a resolve exactly', () => {
    const s = makeStore()
    for (let k = 1; k <= 6; k++) raise(s, `HH-0${k}`, 'critical')
    expect(s.getState().alerts.filter((a) => a.severity === 'critical')).toHaveLength(MAX_OPEN_CRITICAL)
    const before = s.getState().alerts[0]
    s.getState().resolveAlert(before.id)
    s.getState().restoreAlert(before)
    expect(s.getState().alerts.find((a) => a.id === before.id)).toMatchObject({ status: 'open', resolvedAt: null })
  })
  it('ages out old resolved alerts only', () => {
    const old = new Date(NOW - RESOLVED_TTL_MS - 1000).toISOString()
    const list = [makeAlert({ id: 'a', status: 'resolved', createdAt: old, resolvedAt: old }), makeAlert({ id: 'b', createdAt: old })]
    expect(pruneAlertList(list, NOW).map((a) => a.id)).toEqual(['b'])
  })
  it('respects notification preferences', () => {
    const s = makeStore()
    s.setState((x) => ({ settings: { ...x.settings, notifications: { ...x.settings.notifications, warnings: false } } }))
    s.getState().addNotification({ severity: 'warning', message: 'w' })
    s.getState().addNotification({ severity: 'info', message: 'i' })
    expect(s.getState().notifications.map((n) => n.message)).toEqual(['i'])
  })
})

describe('scenarios', () => {
  it('runs one of each type and refuses unknown ones', () => {
    const { getState } = makeStore()
    const a = getState().triggerScenario('heatwave')
    expect(getState().triggerScenario('heatwave').id).toBe(a.id)
    expect(getState().triggerScenario('constructor')).toBeNull()
    expect(getState().scenarios).toHaveLength(1)
    getState().endScenario(a.id)
    vi.setSystemTime(NOW + 1000)
    expect(getState().triggerScenario('heatwave').id).not.toBe(a.id)
  })
})

describe('socket frames', () => {
  it('accepts a good frame', () => {
    expect(normalizeFrame({ household_id: 6, kwh: 2.5, is_anomaly: 1 }, NOW)).toMatchObject({ household_id: 6, kw: 2.5, t: NOW, flagged: true })
  })
  it.each([[{}], [null], [{ household_id: 99, kwh: 1 }], [{ household_id: 1.5, kwh: 1 }], [{ household_id: 1, kwh: 'abc' }], [{ household_id: 1, kwh: -3 }]])('rejects %j', (f) => {
    expect(normalizeFrame(f, NOW)).toBeNull()
  })
})

describe('CSV', () => {
  it('quotes separators and stops cells running as formulas', () => {
    expect(['a,b', 'say "hi"', 'x\ny', null, 0].map(csvCell)).toEqual(['"a,b"', '"say ""hi"""', '"x\ny"', '', '0'])
    expect(['=1+1', '@SUM(A1)', '-2', '+3', '\tx'].map(csvCell).every((c) => c.startsWith("'"))).toBe(true)
    expect(csvCell(-2.5)).toBe('-2.5')
    expect(toCsv(['A', 'B'], [[1, 'x']])).toBe('A,B\n1,x')
  })
})

describe('navigation', () => {
  it('every page key round-trips through its URL', () => {
    for (const key of Object.keys(PAGE_ROUTE_MAP)) expect(pathToPage(pageToPath(key))).toBe(key)
  })
  it('old names and links reach live pages', () => {
    for (const key of Object.keys(PAGE_ALIASES)) expect(PAGE_ROUTE_MAP).toHaveProperty(normalizePage(key))
    for (const to of Object.values(LEGACY_REDIRECTS)) expect(Object.values(PAGE_ROUTE_MAP)).toContain(to.split('?')[0])
    expect(pathToPage('/nowhere')).toBe('home')
  })
  it('knows which addresses exist', () => {
    for (const p of ['/', '/grid/city/', '/household/HH-06', '/heatmap', '/detail']) expect(isKnownPath(p), p).toBe(true)
    for (const p of ['/nowhere', '/household/HH-77', '/grid']) expect(isKnownPath(p), p).toBe(false)
  })
  it('exports nothing when there is nothing to export', () => {
    expect(makeStore().getState().exportData()).toBe(0)
  })
  it('reads the household from the URL', () => {
    expect(householdFromPath('/household/hh-13/')).toBe('HH-13')
    expect(householdFromPath('/household/13')).toBeNull()
  })
})

describe('number formats', () => {
  it('groups digits and never shows a negative zero', () => {
    expect([1819, 245000, -90.4, -0.3, NaN].map(num)).toEqual(['1,819', '2,45,000', '−90', '0', '0'])
    expect([signedPct(0.048), signedPct(-0.05), signedPct(-0.0001), signedPct(0.14, 0)]).toEqual(['+4.8%', '−5.0%', '0.0%', '+14%'])
  })
})
