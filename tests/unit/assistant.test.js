import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { localAnswer } from '../../src/chat/localAssistant'
import { T } from './helpers'
import { SUGGESTIONS } from '../../src/chat/suggestions'

const ctx = { T, scenarios: [], openAlerts: [], myHousehold: 'HH-06' }
const sseBody = (chunks) => new ReadableStream({ start(c) { const e = new TextEncoder(); chunks.forEach((x) => c.enqueue(e.encode(x))); c.close() } })
const event = (name, data) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`

describe('on-device answers', () => {
  it.each([
    ['trigger a heatwave', 'trigger_scenario', { type: 'heatwave' }],
    ['simulate a feeder fault', 'trigger_scenario', { type: 'feederFault' }],
    ['start a solar dip', 'trigger_scenario', { type: 'solarDip' }],
    ['simulate meter tampering', 'trigger_scenario', { type: 'meterTamper' }],
    ['open HH-13', 'open_household', { id: 'HH-13' }],
    ['open the stress page', 'navigate', { page: 'stress' }],
    ['filter to the north zone', 'set_filter', { key: 'zone', value: 'North' }],
    ['replay at 7 pm', 'replay_hour', { hour: 19 }],
    ['go back to live', 'replay_hour', { live: true }],
  ])('"%s"', (text, name, input) => {
    expect(localAnswer(text, ctx).actions).toEqual([{ name, input }])
  })
  it('does not start an event just because a word matches', () => {
    expect(localAnswer('start tracking my meter', ctx).actions.filter((a) => a.name === 'trigger_scenario')).toEqual([])
    expect(localAnswer('run the numbers on solar savings', ctx).actions).toEqual([])
  })
  it.each([...new Set(Object.values(SUGGESTIONS).flat())])('answers its own suggestion "%s"', (q) => {
    expect(localAnswer(q, ctx).text).not.toMatch(/^I answer from/)
  })
  it('understands plain questions', () => {
    expect(localAnswer('Which meter is drawing the most?', ctx).text).toMatch(/^Drawing the most/)
    expect(localAnswer('How much did I use today?', ctx).text).toContain('HH-06')
    expect(localAnswer('Compare households', ctx).actions).toEqual([{ name: 'navigate', input: { page: 'households' } }])
    expect(localAnswer('Open the heatmap', ctx).actions).toEqual([{ name: 'navigate', input: { page: 'heatmap' } }])
    expect(localAnswer('stop', ctx).text).not.toMatch(/efficien.*#1|most efficient/i)
  })
  it('answers with the household’s own figures', () => {
    expect(localAnswer('How can my home save money?', ctx).text).toContain('₹17,161')
  })
})

describe('streamed answers', () => {
  let streamChat
  let out
  const serve = (chunks, post = {}) => vi.stubGlobal('fetch', vi.fn(async (_u, init) => (init?.method === 'POST'
    ? { ok: true, status: 200, body: sseBody(chunks), json: async () => ({}), ...post }
    : { ok: true, headers: new Headers({ 'content-type': 'application/json' }), json: async () => ({ available: true }) })))
  const ask = (over = {}) => streamChat({ text: 'open HH-13', history: [], context: ctx, prefs: {}, onText: (t) => { out.text += t }, onAction: (a) => out.actions.push(a), ...over })

  beforeEach(async () => { vi.resetModules(); out = { text: '', actions: [] }; ({ streamChat } = await import('../../src/chat/aiChat')) })
  afterEach(() => vi.unstubAllGlobals())

  it('joins text split across network chunks', async () => {
    const whole = event('text', { delta: 'Hello ₹ ' }) + event('text', { delta: 'there' }) + event('done', {})
    serve([whole.slice(0, 17), whole.slice(17, 40), whole.slice(40)])
    expect(await ask()).toBe('claude')
    expect(out.text).toBe('Hello ₹ there')
  })
  it('says so when the connection drops part-way, without repeating actions', async () => {
    serve([event('action', { name: 'open_household', input: { id: 'HH-13' } }), event('text', { delta: 'Opening' })])
    expect(await ask()).toBe('claude')
    expect(out.actions).toHaveLength(1)
    expect(out.text).toMatch(/^Opening[\s\S]*connection dropped/)
  })
  it('answers on-device when the server fails before saying anything', async () => {
    serve([], { ok: false, status: 502 })
    expect(await ask()).toBe('local')
    expect(out.actions).toEqual([{ name: 'open_household', input: { id: 'HH-13' } }])
  })
  it('passes a cancel through', async () => {
    const c = new AbortController()
    serve([])
    const real = globalThis.fetch
    vi.stubGlobal('fetch', vi.fn(async (u, init) => { if (init?.method === 'POST') { c.abort(); throw new DOMException('x', 'AbortError') } return real(u, init) }))
    await expect(ask({ signal: c.signal })).rejects.toThrow()
    expect(out.text).toBe('')
  })
  it('uses the on-device assistant when no proxy is deployed', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, headers: new Headers({ 'content-type': 'text/html' }) })))
    expect(await ask()).toBe('local')
  })
})
