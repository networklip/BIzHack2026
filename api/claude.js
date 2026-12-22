/**
 * Server-side proxy for Claude (Vercel function; also mounted by the Vite dev server).
 *
 * Hardening:
 *  - CLAUDE_API_KEY lives only in this function's environment (never VITE_-prefixed).
 *  - The system prompt is built here from a `purpose` and a validated context object; the
 *    client cannot supply instructions, a model, a token ceiling or tools.
 *  - Origin check: only the site's own origin (or ALLOWED_ORIGINS) may call it.
 *  - Per-IP rate limit (sliding window, per warm instance — best effort on serverless).
 *
 * purpose "chat" streams server-sent events: `text` deltas, `action` events for the model's
 * dashboard tool calls (executed in the browser), then `done`. The server runs the tool loop
 * itself, answering each tool call with a short result so the model can confirm in words.
 * purpose "report" returns { text } for the PDF summary.
 *
 * GET returns { available } so the client can decide once whether to call at all.
 */
const Anthropic = require('@anthropic-ai/sdk')

const MODEL = 'claude-opus-5-5'
const BETAS = ['server-side-fallback-2026-07-01'] // on a safety decline, the API retries on a suitable model
const LIMITS = { chat: { maxTokens: 2000, effort: 'low' }, report: { maxTokens: 800, effort: 'low' } }
const MAX_MESSAGES = 12
const MAX_MESSAGE_CHARS = 4000
const MAX_TOOL_ROUNDS = 3
const RATE = { windowMs: 60_000, max: 12, maxTracked: 5000 }

let client = null
let clientKey = null
function getClient(apiKey) {
  if (!client || clientKey !== apiKey) {
    client = new Anthropic({ apiKey })
    clientKey = apiKey
  }
  return client
}

// ─── Origin + rate limiting ────────────────────────────────────────────────────

function originAllowed(req) {
  const origin = req.headers.origin
  if (!origin) return false
  let host
  try { host = new URL(origin).host } catch { return false }
  const allowed = new Set((process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean))
  if (allowed.has(origin)) return true
  if (host === req.headers.host || host === req.headers['x-forwarded-host']) return true
  if (process.env.VERCEL_URL && host === process.env.VERCEL_URL) return true
  return false
}

const hits = new Map()

/** Forget idle callers; if there are still too many, drop the longest-idle ones first. */
function trimHits(now) {
  if (hits.size <= RATE.maxTracked) return
  for (const [ip, times] of hits) if (now - times[times.length - 1] >= RATE.windowMs) hits.delete(ip)
  for (const ip of hits.keys()) {
    if (hits.size <= RATE.maxTracked) break
    hits.delete(ip)
  }
}

function rateLimited(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
  const now = Date.now()
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE.windowMs)
  if (recent.length >= RATE.max) {
    hits.set(ip, recent)
    return Math.ceil((RATE.windowMs - (now - recent[0])) / 1000)
  }
  recent.push(now)
  hits.delete(ip) // re-insert, so the map stays ordered by most recent call
  hits.set(ip, recent)
  trimHits(now)
  return 0
}

// ─── Validation ────────────────────────────────────────────────────────────────

const str = (v, max = 120) => (typeof v === 'string' ? v.slice(0, max) : undefined)
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 100) / 100 : undefined)
const HH_ID = /^HH-\d{2}$/
const PAGES = ['home', 'city', 'stress', 'map', 'analytics', 'households', 'household', 'community', 'profile']
const SCENARIOS = ['heatwave', 'feederFault', 'solarDip', 'meterTamper']

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return 'messages is required'
  if (messages.length > MAX_MESSAGES) return `at most ${MAX_MESSAGES} messages allowed`
  for (const m of messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant')) return 'each message needs role user|assistant'
    if (typeof m.content !== 'string' || !m.content.trim()) return 'message content must be a non-empty string'
    if (m.content.length > MAX_MESSAGE_CHARS) return `message content exceeds ${MAX_MESSAGE_CHARS} characters`
  }
  if (messages[0].role !== 'user') return 'first message must be from the user'
  return null
}

/** Keep only known, bounded fields from the client's context. */
function cleanContext(raw) {
  const c = raw && typeof raw === 'object' ? raw : {}
  const hh = (h) => h && HH_ID.test(h.id) ? {
    id: h.id, name: str(h.name, 40), type: str(h.type, 20), zone: str(h.zone, 10), city: str(h.city, 20),
    kwhPerDay: num(h.kwhPerDay), billPerMonth: num(h.billPerMonth), effScore: num(h.effScore), tariff: str(h.tariff, 20), solar: Boolean(h.solar),
  } : null
  return {
    page: PAGES.includes(c.page) ? c.page : 'home',
    dataSource: c.dataSource === 'live' ? 'live' : 'simulated',
    timeIst: str(c.timeIst, 30),
    timeline: c.timeline === 'replay' ? 'replay' : 'live',
    myHousehold: HH_ID.test(c.myHousehold) ? c.myHousehold : null,
    myMonthlyBillTargetRupees: num(c.monthlyTarget),
    selectedHousehold: HH_ID.test(c.selectedHousehold) ? c.selectedHousehold : null,
    filters: { zone: str(c.filters?.zone, 10), type: str(c.filters?.type, 20), city: str(c.filters?.city, 20) },
    stressPct: num(c.stress),
    consumedTodayKwh: num(c.consumedToday),
    activeScenarios: Array.isArray(c.activeScenarios) ? c.activeScenarios.filter((s) => SCENARIOS.includes(s)) : [],
    openAlerts: Array.isArray(c.openAlerts) ? c.openAlerts.slice(0, 6).map((a) => ({ hh: str(a?.hh, 8), type: str(a?.type, 12), severity: str(a?.severity, 10), message: str(a?.message, 140) })) : [],
    households: Array.isArray(c.households) ? c.households.slice(0, 15).map(hh).filter(Boolean) : [],
    models: c.models && typeof c.models === 'object' ? {
      forecastMapePct: num(c.models.forecastMapePct), nextHourFleetKwh: num(c.models.nextHourFleetKwh), peakHour: num(c.models.peakHour),
      anomalyF1: num(c.models.anomalyF1), silhouette: num(c.models.silhouette), billMaeRupees: num(c.models.billMaeRupees),
    } : {},
  }
}

function cleanPrefs(p) {
  return { detailed: p?.verbosity === 'detailed', simple: p?.languageMode === 'simple' }
}

// ─── Prompts and tools (server-owned) ──────────────────────────────────────────

function chatSystem(ctx, prefs) {
  return `You are the GridPulse assistant, embedded in a demo dashboard for a simulated fleet of 15 Indian smart meters (homes, shops, factories). The data is simulated on the user's device — never present it as real customer data.

India constants: tariffs ₹/kWh Standard 5.5, Commercial 6.5, Industrial 7.5, Green 4.5, Agricultural 3.0; 17:00–22:00 IST is billed at +20% (time-of-day); grid emission factor 0.82 kg CO₂/kWh.

Answer data questions only from the dashboard context below. If a figure isn't there, say so and point to the page that has it. ${prefs.detailed ? 'Give a thorough answer (up to about eight sentences).' : 'Keep answers to two to four sentences.'} ${prefs.simple ? 'Use plain language about cost and usage; avoid jargon such as MAPE or kVAR.' : 'Use precise terms (kWh, MAPE, ToD) where they help.'} Use short markdown (bold, bullet lists) when it aids reading. When the user asks you to change what the dashboard shows — open a page or household, filter, replay an hour, export alerts, or trigger a demo scenario — call the matching tool, then confirm in one sentence. "My home" means the household in myHousehold.

Dashboard context (JSON):
${JSON.stringify(ctx)}`
}

const REPORT_SYSTEM = 'You edit short summaries for an energy report on a simulated demo household. Keep every number exactly as given, write plain text with no markdown, and return only the rewritten summary.'

const obj = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false })
const TOOLS = [
  { name: 'navigate', description: 'Open a page of the dashboard.', input_schema: obj({ page: { type: 'string', enum: PAGES } }, ['page']) },
  { name: 'open_household', description: 'Open one household’s detail page.', input_schema: obj({ id: { type: 'string', pattern: '^HH-\\d{2}$' } }, ['id']) },
  { name: 'set_filter', description: 'Filter meters by zone or type, or reset filters (key "reset", value "all").', input_schema: obj({ key: { type: 'string', enum: ['zone', 'type', 'reset'] }, value: { type: 'string', enum: ['all', 'North', 'South', 'East', 'West', 'Residential', 'Commercial', 'Industrial'] } }, ['key', 'value']) },
  { name: 'replay_hour', description: 'Replay the grid at an hour of the last 24 hours (0–23), or return to live with live=true.', input_schema: obj({ hour: { type: 'integer', minimum: 0, maximum: 23 }, live: { type: 'boolean' } }, []) },
  { name: 'export_alerts', description: 'Download the alert log.', input_schema: obj({ format: { type: 'string', enum: ['csv', 'json'] } }, ['format']) },
  { name: 'trigger_scenario', description: 'Start a demo event that perturbs the simulation for a few minutes.', input_schema: obj({ type: { type: 'string', enum: SCENARIOS } }, ['type']) },
].map((t) => ({ ...t, strict: true }))

/** Server-side check of a tool call before it is sent to the browser. */
function validToolInput(name, input) {
  const i = input && typeof input === 'object' ? input : {}
  switch (name) {
    case 'navigate': return PAGES.includes(i.page)
    case 'open_household': return HH_ID.test(i.id)
    case 'set_filter': return ['zone', 'type', 'reset'].includes(i.key) && typeof i.value === 'string'
    case 'replay_hour': return i.live === true || (Number.isInteger(i.hour) && i.hour >= 0 && i.hour <= 23)
    case 'export_alerts': return ['csv', 'json'].includes(i.format)
    case 'trigger_scenario': return SCENARIOS.includes(i.type)
    default: return false
  }
}

// ─── Handlers ──────────────────────────────────────────────────────────────────

function sse(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

async function streamChat(anthropic, res, messages, ctx, prefs) {
  res.statusCode = 200
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Accel-Buffering', 'no')
  let aborted = false
  let current = null
  // The response closes early only when the caller has gone away. (The request's own `close`
  // also fires once its body has been read, which would cut every answer short.)
  res.on('close', () => {
    if (res.writableEnded) return
    aborted = true
    current?.abort() // stop paying for an answer nobody will read
  })

  const convo = messages.map((m) => ({ role: m.role, content: m.content }))
  try {
    for (let round = 0; round < MAX_TOOL_ROUNDS && !aborted; round++) {
      const stream = anthropic.beta.messages.stream({
        model: MODEL,
        max_tokens: LIMITS.chat.maxTokens,
        output_config: { effort: LIMITS.chat.effort },
        betas: BETAS,
        fallbacks: 'default',
        system: chatSystem(ctx, prefs),
        tools: TOOLS,
        tool_choice: { type: 'auto' },
        messages: convo,
      })
      current = stream
      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') sse(res, 'text', { delta: event.delta.text })
      }
      if (aborted) break
      const message = await stream.finalMessage()
      if (message.stop_reason === 'refusal') {
        sse(res, 'text', { delta: '\n\nI can’t help with that request.' })
        break
      }
      if (message.stop_reason === 'max_tokens') {
        // A tool call cut off here may have incomplete input, so none are run.
        sse(res, 'text', { delta: '\n\n_This answer hit the length limit. Ask a narrower question for the rest._' })
        break
      }
      const calls = message.content.filter((b) => b.type === 'tool_use')
      if (message.stop_reason !== 'tool_use' || !calls.length) break
      // Pass the full assistant turn back (thinking blocks included) and answer every call.
      convo.push({ role: 'assistant', content: message.content })
      convo.push({
        role: 'user',
        content: calls.map((call) => {
          const ok = validToolInput(call.name, call.input)
          if (ok) sse(res, 'action', { name: call.name, input: call.input })
          return { type: 'tool_result', tool_use_id: call.id, content: ok ? 'Applied in the dashboard.' : 'Invalid input; nothing was changed.', ...(ok ? {} : { is_error: true }) }
        }),
      })
    }
    sse(res, 'done', {})
  } catch (err) {
    if (aborted) return
    const status = err instanceof Anthropic.APIError ? err.status : null
    sse(res, 'error', { error: status === 429 ? 'The assistant is busy — try again shortly' : 'The assistant could not answer right now' })
  }
  res.end()
}

async function report(anthropic, res, messages) {
  try {
    const stream = anthropic.beta.messages.stream({
      model: MODEL,
      max_tokens: LIMITS.report.maxTokens,
      output_config: { effort: LIMITS.report.effort },
      betas: BETAS,
      fallbacks: 'default',
      system: REPORT_SYSTEM,
      messages: messages.slice(-1),
    })
    const message = await stream.finalMessage()
    if (message.stop_reason === 'refusal') return res.status(422).json({ error: 'The assistant declined this request' })
    const text = message.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim()
    return res.status(200).json({ text })
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return res.status(429).json({ error: 'AI is busy — try again shortly' })
    if (err instanceof Anthropic.APIError) return res.status(502).json({ error: `Claude API error (${err.status ?? 'unknown'})` })
    return res.status(502).json({ error: 'Failed to reach Claude API' })
  }
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).json({ available: Boolean(process.env.CLAUDE_API_KEY) })
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!originAllowed(req)) return res.status(403).json({ error: 'Origin not allowed' })

  const apiKey = process.env.CLAUDE_API_KEY
  if (!apiKey) return res.status(503).json({ error: 'AI features are not configured on this deployment' })

  const wait = rateLimited(req)
  if (wait) {
    res.setHeader('Retry-After', String(wait))
    return res.status(429).json({ error: `Too many requests — try again in ${wait}s` })
  }

  const body = req.body || {}
  const purpose = body.purpose
  if (!Object.prototype.hasOwnProperty.call(LIMITS, purpose)) return res.status(400).json({ error: 'unknown purpose' })
  const invalid = validateMessages(body.messages)
  if (invalid) return res.status(400).json({ error: invalid })

  const anthropic = getClient(apiKey)
  if (purpose === 'chat') return streamChat(anthropic, res, body.messages, cleanContext(body.context), cleanPrefs(body.prefs))
  return report(anthropic, res, body.messages)
}

// Exposed for unit tests.
module.exports._internal = { cleanContext, validateMessages, validToolInput, originAllowed, chatSystem, streamChat, TOOLS }
