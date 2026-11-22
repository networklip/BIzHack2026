/**
 * Thin client for the /api/claude serverless proxy.
 * The proxy pins the model and returns { text }; when it isn't deployed (local dev,
 * the static nginx image) callers fall back to on-device simulated answers.
 */

// Remember an unavailable backend for the session so every caller doesn't pay a failed round-trip.
let backendUnavailable = false
const listeners = new Set()

export function isAIBackendAvailable() {
  return !backendUnavailable
}

export function onAIBackendChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function markUnavailable() {
  if (backendUnavailable) return
  backendUnavailable = true
  listeners.forEach((fn) => fn(false))
}

let probe = null
/** One GET per session: `{ available }` from the proxy, or HTML/404 from a static host. */
export function probeAIBackend() {
  if (!probe) {
    // Accept */* too: static hosts then answer with their SPA page (handled as "not available")
    // instead of a 404 the browser would log as a console error.
    probe = fetch('/api/claude', { method: 'GET', headers: { Accept: 'application/json, */*;q=0.5' } })
      .then(async (res) => {
        const json = (res.headers.get('content-type') || '').includes('application/json') ? await res.json() : null
        if (!res.ok || !json?.available) markUnavailable()
      })
      .catch(() => markUnavailable())
  }
  return probe
}

export async function askClaude({ messages, purpose = 'report', timeoutMs = 20000 }) {
  await probeAIBackend()
  if (backendUnavailable) throw new Error('AI backend unavailable')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch('/api/claude', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, purpose }), // the server owns the system prompt
      signal: controller.signal,
    })
    // 404/405/503 mean "no proxy here" (static host or no key) — stop trying this session.
    if (res.status === 404 || res.status === 405 || res.status === 503) markUnavailable()
    const contentType = res.headers.get('content-type') || ''
    if (!contentType.includes('application/json')) {
      // SPA fallbacks serve index.html for unknown paths — that's also "no proxy".
      markUnavailable()
      throw new Error('AI backend unavailable')
    }
    const data = await res.json()
    if (!res.ok) throw new Error(data?.error || `AI request failed (${res.status})`)
    if (!data?.text) throw new Error('Empty AI response')
    return data.text
  } finally {
    clearTimeout(timer)
  }
}
