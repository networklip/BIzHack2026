/**
 * Server-side proxy for Claude API calls.
 * CLAUDE_API_KEY lives only in this function's environment — never in a VITE_-prefixed
 * var, which Vite would otherwise inline into the client bundle and expose to anyone
 * who opens devtools on the deployed site.
 *
 * The model, token ceiling and effort are pinned here rather than taken from the
 * request body, so a visitor can't use this endpoint to run arbitrary/expensive calls.
 * Responses are flattened to { text } — the model thinks before answering, so the
 * first content block is not guaranteed to be text.
 */
const Anthropic = require('@anthropic-ai/sdk')

const MODEL = 'claude-opus-5-5'
const MAX_TOKENS = { chat: 1000, insights: 600, report: 800 }
const MAX_MESSAGES = 12
const MAX_MESSAGE_CHARS = 4000
const MAX_SYSTEM_CHARS = 12000

let client = null
function getClient(apiKey) {
  if (!client) client = new Anthropic({ apiKey })
  return client
}

function validate(body) {
  const { system, messages, purpose = 'chat' } = body || {}
  if (!Array.isArray(messages) || messages.length === 0) return 'messages is required'
  if (messages.length > MAX_MESSAGES) return `at most ${MAX_MESSAGES} messages allowed`
  for (const m of messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant')) return 'each message needs role user|assistant'
    if (typeof m.content !== 'string' || !m.content.trim()) return 'message content must be a non-empty string'
    if (m.content.length > MAX_MESSAGE_CHARS) return `message content exceeds ${MAX_MESSAGE_CHARS} characters`
  }
  if (messages[0].role !== 'user') return 'first message must be from the user'
  if (system !== undefined && (typeof system !== 'string' || system.length > MAX_SYSTEM_CHARS)) {
    return `system must be a string under ${MAX_SYSTEM_CHARS} characters`
  }
  if (!Object.prototype.hasOwnProperty.call(MAX_TOKENS, purpose)) return 'unknown purpose'
  return null
}

module.exports = async function handler(req, res) {
  // Health probe: the client asks once whether Claude is configured, so it never fires a
  // request that can only fail (which would also log a console error).
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).json({ available: Boolean(process.env.CLAUDE_API_KEY) })
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.CLAUDE_API_KEY
  if (!apiKey) {
    return res.status(503).json({ error: 'AI features are not configured on this deployment' })
  }

  const invalid = validate(req.body)
  if (invalid) return res.status(400).json({ error: invalid })

  const { system, messages, purpose = 'chat' } = req.body

  try {
    const response = await getClient(apiKey).beta.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS[purpose],
      // Short dashboard answers don't benefit from deep reasoning; low effort keeps latency down.
      output_config: { effort: 'low' },
      // On a safety-classifier decline, let the API retry on a suitable fallback model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      ...(system ? { system } : {}),
      messages,
    })

    if (response.stop_reason === 'refusal') {
      return res.status(422).json({ error: 'The assistant declined this request', stop_reason: 'refusal' })
    }

    const text = response.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('')
      .trim()

    return res.status(200).json({ text, stop_reason: response.stop_reason, model: response.model })
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ error: 'AI is busy — try again shortly' })
    }
    if (err instanceof Anthropic.APIError) {
      return res.status(502).json({ error: `Claude API error (${err.status ?? 'unknown'})` })
    }
    return res.status(502).json({ error: 'Failed to reach Claude API' })
  }
}
