/**
 * Chat transport. With the Claude proxy deployed, answers stream from /api/claude as
 * server-sent events: `text` deltas, `action` events (the model's dashboard tool calls),
 * then `done`. Without it, the on-device assistant answers from the same simulated data and
 * the reply is revealed progressively so both paths feel the same.
 *
 * The system prompt is built server-side; the client only sends the conversation and a
 * compact, validated context object.
 */
import { probeAIBackend, isAIBackendAvailable } from '../utils/aiClient'
import { localAnswer } from './localAssistant'

/** Parse an SSE byte stream into { event, data } objects. */
export async function* readSSE(body) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let idx
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, idx)
      buf = buf.slice(idx + 2)
      let event = 'message'
      let data = ''
      for (const line of chunk.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim()
        else if (line.startsWith('data:')) data += line.slice(5).trim()
      }
      if (data) {
        try { yield { event, data: JSON.parse(data) } } catch { /* skip malformed */ }
      }
    }
  }
}

async function streamFromServer({ messages, context, prefs, signal, onText, onAction }) {
  const res = await fetch('/api/claude', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ purpose: 'chat', stream: true, messages, context, prefs }),
    signal,
  })
  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error || `AI request failed (${res.status})`)
  }
  for await (const { event, data } of readSSE(res.body)) {
    if (event === 'text') onText(data.delta)
    else if (event === 'action') onAction(data)
    else if (event === 'done') return 'claude'
    else if (event === 'error') throw new Error(data.error || 'AI error')
  }
  throw new Error('The connection closed before the answer finished')
}

async function streamLocal({ text, context, prefs, signal, onText, onAction }) {
  const answer = localAnswer(text, context, prefs)
  for (const a of answer.actions) onAction(a)
  const words = answer.text.split(/(\s+)/)
  for (let i = 0; i < words.length; i += 3) {
    if (signal?.aborted) break
    onText(words.slice(i, i + 3).join(''))
    await new Promise((r) => setTimeout(r, 18))
  }
  return 'local'
}

/** Send one user turn. Returns 'claude' or 'local' (which path answered). */
export async function streamChat({ text, history, context, prefs, signal, onText, onAction }) {
  await probeAIBackend()
  if (isAIBackendAvailable()) {
    const turns = history.filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content).slice(-10).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))
    while (turns.length && turns[0].role !== 'user') turns.shift()
    let started = false
    const mark = (fn) => (v) => { started = true; fn(v) }
    try {
      return await streamFromServer({ messages: [...turns, { role: 'user', content: text }], context, prefs, signal, onText: mark(onText), onAction: mark(onAction) })
    } catch (err) {
      if (signal?.aborted) throw err
      // Part of an answer is already on screen, and its actions have run: say it was cut off
      // instead of answering again on-device, which would repeat both.
      if (started) {
        onText('\n\n_The connection dropped before this answer finished. Ask again to retry._')
        return 'claude'
      }
      // Nothing shown yet: answer on-device rather than leaving the user with an error.
    }
  }
  return streamLocal({ text, context, prefs, signal, onText, onAction })
}
