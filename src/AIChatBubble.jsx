/**
 * GridPulse AI Chat Bubble
 * Claude via the /api/claude proxy when deployed; otherwise a grounded on-device fallback.
 * Can drive the dashboard by returning {action, target, response} JSON.
 */
import { useState, useRef, useEffect } from 'react'
import { useGridStore } from './store'
import { HOUSEHOLDS } from './data/households'
import { askClaude, isAIBackendAvailable, onAIBackendChange } from './utils/aiClient'
import { simulateAIResponse } from './utils/aiFallback'
import { mergeSettings } from './store/uiSlice'
import { alertTime } from './store/alertSlice'

const PAGE_SUGGESTIONS = {
  hero: ['What does each AI model do?', "What's the grid stress right now?", 'Start the tour'],
  city: ['Which meter is hottest right now?', 'Filter to the North zone', 'Replay at 7pm'],
  analytics: ['Explain the anomaly detection', 'What is the forecast for next hour?', 'Show anomalies'],
  detail: ['How can this household save money?', 'Which household is least efficient?', 'Open HH-13'],
  stress: ['Show anomalies', 'Which loads should we shed?', 'Export alerts'],
  leaderboard: ['Who is the most efficient?', 'Which household is least efficient?'],
  default: ['Why did my bill spike this week?', 'Which household is least efficient?', "What's the grid stress right now?", 'Open the globe'],
}

let msgSeq = 0
const newMsg = (role, content, extra = {}) => ({ id: `${Date.now()}-${++msgSeq}`, role, content, timestamp: new Date().toISOString(), page: useGridStore.getState().currentPage, ...extra })

function buildChatContext(state) {
  const timestampIst = `${new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata', hour12: false }).replace(' ', 'T')}+05:30`
  const sel = state.selectedHousehold
  return {
    current_page: state.currentPage,
    data_source: state.dataSource,
    selected_household: sel !== null && HOUSEHOLDS[sel] ? HOUSEHOLDS[sel] : null,
    active_filters: state.filters,
    timeline_mode: state.timelineMode,
    dashboard_kpis: state.kpis,
    recent_alerts: state.alerts.slice(0, 6).map(({ id, hh, type, severity, status, message, time }) => ({ id, hh, type, severity, status, message, time })),
    households: HOUSEHOLDS.map(({ id, name, type, zone, city, avgKwh, effScore, tariff, solar, segment }) => ({ id, name, type, zone, city, avgKwh, effScore, tariff, solar, segment })),
    timestamp_ist: timestampIst,
  }
}

function buildSystemPrompt(context, prefs) {
  return `You are the GridPulse AI assistant — an energy analytics copilot embedded in a smart-meter dashboard covering ${HOUSEHOLDS.length} Indian households and businesses. The data is a simulated demo fleet (data_source tells you whether the live feed is "live" or "simulated"); never claim it is real customer data.

Dashboard context (JSON):
${JSON.stringify(context)}

India constants: tariffs ₹/kWh Standard 5.5, Commercial 6.5, Industrial 7.5, Green 4.5, Agricultural 3.0; peak hours 17:00–22:00 IST (time-of-day billing +20%); grid emission factor 0.82 kg CO₂/kWh.

Rules:
1. Answer data questions only from the context. If a figure isn't there, say so and suggest the relevant page.
2. ${prefs.verbosity === 'detailed' ? 'Give thorough answers (up to ~8 sentences) with the reasoning.' : 'Keep answers to 2–4 sentences.'}
3. ${prefs.languageMode === 'simple' ? 'Use plain language about cost and usage; avoid jargon like kVAR, MAPE or power factor.' : 'Use precise technical language (kWh, kVAR, power factor, MAPE) where it helps.'}
4. End data answers with one concrete, actionable suggestion.
5. If grid stress in context exceeds 75%, mention it.
6. For dashboard control requests respond ONLY with JSON: {"action":"navigate|filter|open_panel|export","target":"...","response":"short confirmation"}
   navigate targets: page1=home, page2=city, page3=analytics, page4=heatmap, page5=comparison, page6=household detail, page7=efficiency, page8=grid stress, page9=globe, page10=leaderboard, page11=challenges, profile
   filter targets: "zone:North|South|East|West", "type:residential|commercial|industrial", "hour:N" (replays hour N), "reset"
   open_panel targets: "household:N" (N = 1–${HOUSEHOLDS.length})
   export targets: "csv" or "json" (downloads the alert log)`
}

export default function AIChatBubble() {
  const open = useGridStore(s => s.chatOpen)
  const setOpen = useGridStore(s => s.setChatOpen)
  const chatHistory = useGridStore(s => s.chatHistory)
  const addMessage = useGridStore(s => s.addMessage)
  const clearChat = useGridStore(s => s.clearChat)
  const alerts = useGridStore(s => s.alerts)
  const kpis = useGridStore(s => s.kpis)
  const dispatchAction = useGridStore(s => s.dispatchAction)
  const currentPage = useGridStore(s => s.currentPage)
  const settings = useGridStore(s => s.settings)
  const prefs = mergeSettings(settings).ai

  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [badge, setBadge] = useState(0)
  const [aiOnline, setAiOnline] = useState(isAIBackendAvailable())
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)
  const bubbleRef = useRef(null)
  const proactiveDone = useRef(false)
  const proactiveTimer = useRef(null)

  useEffect(() => onAIBackendChange(setAiOnline), [])

  useEffect(() => {
    if (open) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [chatHistory, loading, open])

  useEffect(() => {
    if (open) {
      setBadge(0)
      const t = setTimeout(() => inputRef.current?.focus(), 80)
      return () => clearTimeout(t)
    }
  }, [open])

  // Proactive heads-up once per session (Profile → AI → Proactive alerts)
  useEffect(() => {
    if (proactiveDone.current || !prefs.proactiveAlerts) return
    const criticals = (Array.isArray(alerts) ? alerts : []).filter(a => a && a.severity === 'critical' && a.status !== 'resolved')
    const stress = Number(kpis.grid_stress) || 0
    if (!criticals.length && stress <= 75) return
    proactiveDone.current = true
    const message = criticals[0]
      ? `⚠️ ${criticals.length} critical alert${criticals.length > 1 ? 's' : ''} open. Most recent: ${criticals[0].hh} — ${criticals[0].message} at ${alertTime(criticals[0])}. Ask me "show anomalies" or say "open stress" to triage.`
      : `🔴 Grid stress is high at ${Math.round(stress)}%. Ask "which loads should we shed?" for a recommendation.`
    // Not tied to this effect's cleanup: kpis update every few seconds and would cancel it.
    proactiveTimer.current = setTimeout(() => {
      addMessage(newMsg('assistant', message))
      if (!useGridStore.getState().chatOpen) setBadge(b => b + 1)
    }, 2500)
  }, [alerts, kpis.grid_stress, prefs.proactiveAlerts, addMessage])

  useEffect(() => () => clearTimeout(proactiveTimer.current), [])

  async function sendMessage(text) {
    const trimmed = text.trim()
    if (!trimmed || loading) return
    setInput('')
    const history = useGridStore.getState().chatHistory
    addMessage(newMsg('user', trimmed))
    setLoading(true)

    const context = buildChatContext(useGridStore.getState())
    let rawContent = ''
    let source = 'claude'
    try {
      // Claude requires alternating turns starting with the user — drop leading assistant messages.
      const turns = history.filter(m => m.role === 'user' || m.role === 'assistant').slice(-10).map(m => ({ role: m.role, content: m.content }))
      while (turns.length && turns[0].role !== 'user') turns.shift()
      rawContent = await askClaude({ system: buildSystemPrompt(context, prefs), messages: [...turns, { role: 'user', content: trimmed }], purpose: 'chat' })
    } catch {
      source = 'local'
      await new Promise(r => setTimeout(r, 450 + Math.random() * 400))
      rawContent = simulateAIResponse(trimmed, context, prefs)
    }

    let displayContent = rawContent
    let wasAction = false
    try {
      const cleaned = rawContent.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
      if (cleaned.startsWith('{')) {
        const parsed = JSON.parse(cleaned)
        if (parsed.action) {
          dispatchAction(parsed.action, parsed.target)
          displayContent = `✅ ${parsed.response || `Done: ${parsed.action} → ${parsed.target}`}`
          wasAction = true
        }
      }
    } catch {
      // Not an action — plain answer
    }

    addMessage(newMsg('assistant', displayContent, { wasAction, source }))
    setLoading(false)
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(input)
    }
    if (e.key === 'Escape') {
      setOpen(false)
      bubbleRef.current?.focus()
    }
  }

  const suggestions = PAGE_SUGGESTIONS[currentPage] || PAGE_SUGGESTIONS.default
  const hasUserMessages = chatHistory.some(m => m.role === 'user')

  return (
    <>
      {open && (
        <div role="dialog" aria-label="GridPulse AI Assistant" style={{ position: 'fixed', bottom: 96, right: 16, width: 'min(400px, calc(100vw - 32px))', height: 'min(540px, calc(100vh - 160px))', background: 'rgba(5, 10, 20, 0.95)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', border: '1px solid rgba(0,212,255,0.3)', borderRadius: 8, display: 'flex', flexDirection: 'column', zIndex: 9990, boxShadow: '0 0 40px rgba(0,212,255,0.12), 0 20px 60px rgba(2,10,20,0.6)', overflow: 'hidden', animation: 'gpChatIn 0.25s ease-out' }}>
          <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(0,212,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <span style={{ fontFamily: 'Orbitron, monospace', fontSize: 13, fontWeight: 900, color: '#00d4ff', letterSpacing: 1 }}>GridPulse AI ⚡</span>
              <span title={aiOnline ? 'Answers come from Claude via the server proxy' : 'Claude proxy not deployed here — answering from on-device dashboard data'} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: aiOnline ? '#00ff88' : '#ffaa00' }}>
                <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor', boxShadow: '0 0 6px currentColor', display: 'inline-block' }} />
                {aiOnline ? 'Claude' : 'on-device'}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {chatHistory.length > 0 && (
                <button onClick={() => clearChat()} title="Clear conversation" aria-label="Clear conversation" style={{ background: 'transparent', border: '1px solid rgba(0,212,255,0.2)', color: 'rgba(224,244,255,0.6)', cursor: 'pointer', fontSize: 10, padding: '3px 8px', borderRadius: 4 }}>Clear</button>
              )}
              <button onClick={() => { setOpen(false); bubbleRef.current?.focus() }} aria-label="Close chat" style={{ background: 'transparent', border: 'none', color: 'rgba(224,244,255,0.5)', cursor: 'pointer', fontSize: 20, lineHeight: 1, padding: '0 6px' }}>×</button>
            </div>
          </div>

          <div role="log" aria-live="polite" style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {chatHistory.length === 0 && (
              <div style={{ textAlign: 'center', color: 'rgba(224,244,255,0.5)', fontSize: 12, marginTop: 16, lineHeight: 1.6 }}>
                Ask about consumption, bills, anomalies or grid stress —<br />or tell me to navigate, filter, replay or export.
              </div>
            )}

            {chatHistory.map((msg, i) => (
              <div key={msg.id || i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                <div style={{ maxWidth: '85%', padding: '9px 12px', borderRadius: msg.role === 'user' ? '10px 10px 3px 10px' : '10px 10px 10px 3px', background: msg.role === 'user' ? 'rgba(0,212,255,0.2)' : msg.wasAction ? 'rgba(0,255,136,0.1)' : 'rgba(255,255,255,0.05)', border: `1px solid ${msg.role === 'user' ? 'rgba(0,212,255,0.4)' : msg.wasAction ? 'rgba(0,255,136,0.3)' : 'rgba(255,255,255,0.08)'}`, fontSize: 12, lineHeight: 1.6, color: msg.role === 'user' ? '#e0f4ff' : 'rgba(224,244,255,0.92)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {msg.content}
                  <div style={{ fontSize: 9, color: 'rgba(224,244,255,0.4)', marginTop: 4, textAlign: msg.role === 'user' ? 'right' : 'left' }}>
                    {new Date(msg.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })} IST{msg.source === 'local' ? ' · on-device' : ''}
                  </div>
                </div>
              </div>
            ))}

            {loading && (
              <div role="status" aria-label="Assistant is thinking" style={{ display: 'flex', justifyContent: 'flex-start' }}>
                <div style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px 10px 10px 3px', display: 'flex', gap: 5, alignItems: 'center' }}>
                  {[0, 1, 2].map(i => <span key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: '#00d4ff', opacity: 0.6, animation: `typingDot 1.2s ease-in-out ${i * 0.2}s infinite`, display: 'inline-block' }} />)}
                </div>
              </div>
            )}

            {!loading && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: hasUserMessages ? 2 : 8 }}>
                {!hasUserMessages && <div style={{ width: '100%', fontSize: 9, color: 'rgba(224,244,255,0.45)', letterSpacing: 1, textTransform: 'uppercase' }}>Try asking</div>}
                {suggestions.map((s) => (
                  <button key={s} onClick={() => (s === 'Start the tour' ? useGridStore.getState().toggleDemoMode() : sendMessage(s))} className="gp-suggestion">{s}</button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); sendMessage(input) }} style={{ padding: 10, borderTop: '1px solid rgba(0,212,255,0.12)', display: 'flex', gap: 8, flexShrink: 0 }}>
            <label htmlFor="gp-chat-input" className="sr-only">Message the GridPulse assistant</label>
            <input id="gp-chat-input" ref={inputRef} value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKey} placeholder="Ask about your grid…" maxLength={1000} autoComplete="off"
              style={{ flex: 1, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(0,212,255,0.25)', borderRadius: 6, color: '#e0f4ff', fontSize: 13, padding: '9px 12px', outline: 'none' }} />
            <button type="submit" disabled={loading || !input.trim()} aria-label="Send message" style={{ background: loading || !input.trim() ? 'rgba(0,212,255,0.08)' : 'rgba(0,212,255,0.25)', border: '1px solid rgba(0,212,255,0.4)', borderRadius: 6, color: '#00d4ff', padding: '9px 14px', fontSize: 14, flexShrink: 0, cursor: loading || !input.trim() ? 'not-allowed' : 'pointer' }}>➤</button>
          </form>

          {prefs.showPoweredBy && (
            <div style={{ textAlign: 'center', fontSize: 9, color: 'rgba(224,244,255,0.35)', padding: '0 0 8px', letterSpacing: 0.5 }}>
              {aiOnline ? 'Powered by Claude' : 'On-device answers from dashboard data'} · GridPulse AI
            </div>
          )}
        </div>
      )}

      <button
        ref={bubbleRef}
        onClick={() => setOpen(!open)}
        title="GridPulse AI Assistant"
        aria-label={open ? 'Close GridPulse AI Assistant' : `Open GridPulse AI Assistant${badge ? ` (${badge} new)` : ''}`}
        aria-expanded={open}
        style={{ position: 'fixed', bottom: 24, right: 24, width: 56, height: 56, borderRadius: '50%', background: 'linear-gradient(135deg, #00d4ff, #00ffcc)', border: 'none', cursor: 'pointer', zIndex: 9999, fontSize: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 20px rgba(0,212,255,0.5)', animation: open ? 'none' : 'bubblePulse 3s ease-in-out infinite', transition: 'transform 0.2s' }}
      >
        {open ? '×' : '⚡'}
        {badge > 0 && !open && (
          <span aria-hidden="true" style={{ position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, background: '#ff4444', fontSize: 10, fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #050a14', padding: '0 4px' }}>{badge}</span>
        )}
      </button>

      <style>{`
        @keyframes bubblePulse {
          0%, 100% { box-shadow: 0 0 20px rgba(0,212,255,0.5), 0 0 0 0 rgba(0,212,255,0.4); }
          50% { box-shadow: 0 0 30px rgba(0,212,255,0.8), 0 0 0 12px rgba(0,212,255,0); }
        }
        @keyframes typingDot { 0%, 60%, 100% { transform: translateY(0); opacity: 0.4; } 30% { transform: translateY(-5px); opacity: 1; } }
        @keyframes gpChatIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        .gp-suggestion { background: rgba(0,212,255,0.07); border: 1px solid rgba(0,212,255,0.22); border-radius: 14px; color: rgba(224,244,255,0.8); font-size: 11px; padding: 6px 11px; cursor: pointer; text-align: left; transition: background 0.2s, color 0.2s; }
        .gp-suggestion:hover { background: rgba(0,212,255,0.16); color: #00d4ff; }
      `}</style>
    </>
  )
}
