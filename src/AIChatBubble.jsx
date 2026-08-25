/**
 * GridPulse AI Chat Bubble
 * Powered by Claude API (claude-sonnet-4-20250514)
 * Fixed bottom-right on all pages with proactive alerts and dashboard control.
 */
import { useState, useRef, useEffect } from 'react'
import { useGridStore } from './store'
import { toast } from './hooks/useToast'

const CLAUDE_MODEL = 'claude-sonnet-4-20250514'

const SUGGESTIONS = [
  "Why did my bill spike this week?",
  "Show me anomalies from yesterday",
  "Which household is most efficient?",
  "What's the grid stress right now?",
  "Switch to the heatmap view",
]

function buildChatContext(state) {
  const timestampIst = `${new Date()
    .toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata', hour12: false })
    .replace(' ', 'T')}+05:30`
  return {
    current_page: state.currentPage,
    selected_household: state.selectedHousehold !== null
      ? { index: state.selectedHousehold }
      : null,
    active_filters: state.filters,
    dashboard_kpis: state.kpis,
    recent_alerts: state.alerts.slice(0, 5),
    user_role: 'admin',
    timestamp_ist: timestampIst,
  }
}

function simulateAIResponse(text, context) {
  const t = text.toLowerCase()
  if (t.includes('bill') || t.includes('spike')) {
    return 'Your bill likely spiked due to increased AC usage during the 19:00 peak hour. HH-13 shows a 22% increase compared to last week. I recommend shifting heavy loads to after 22:00 IST.'
  }
  if (t.includes('anomaly') || t.includes('unusual')) {
    return `I found ${context.recent_alerts.length} anomalies in the last 24 hours. The most critical was a voltage spike at HH-13. Would you like me to open the Grid Stress monitor for you?`
  }
  if (t.includes('efficient')) {
    return 'The exact rank needs the live leaderboard dataset. I can open the Leaderboard page so you can verify the latest efficiency scores.'
  }
  if (t.includes('stress')) {
    return `Current grid stress is ${context.dashboard_kpis.grid_stress}%. This is within nominal limits, but we expect a rise as evening approaches in the North Zone.`
  }
  if (t.includes('heatmap')) {
    return '{ "action": "navigate", "target": "page4", "response": "Switching to Heatmap Explorer view." }'
  }
  if (t.includes('city')) {
    return '{ "action": "navigate", "target": "page2", "response": "Opening City Dashboard." }'
  }
  if (t.includes('globe')) {
    return '{ "action": "navigate", "target": "page9", "response": "Launching the Global Grid Globe." }'
  }
  if (t.includes('leaderboard') || t.includes('rank')) {
    return '{ "action": "navigate", "target": "page10", "response": "Opening Efficiency Leaderboard." }'
  }
  if (t.includes('challenge') || t.includes('quest')) {
    return '{ "action": "navigate", "target": "page11", "response": "Viewing active Energy Challenges." }'
  }
  if (t.includes('show') && t.includes('household')) {
    return '{ "action": "open_panel", "target": "household:13", "response": "Opening details for HH-13 Heavy Forge Ltd." }'
  }
  
  return "I'm the GridPulse AI. I can help you analyze energy spikes, detect anomalies, or navigate the dashboard. Try asking 'Why did my bill spike?' or 'Show me the globe'."
}

function buildSystemPrompt(context) {
  return `You are the GridPulse AI Assistant — an intelligent energy analytics copilot embedded in a smart meter dashboard for Hyderabad electricity utilities.

You have access to live dashboard context:
${JSON.stringify(context, null, 2)}

Context notes:
- Current grid stress: ${context.dashboard_kpis.grid_stress}%
- Total kWh today: ${context.dashboard_kpis.total_kwh}
- Active alerts: ${context.dashboard_kpis.active_alerts}

RULES:
1. Answer data questions using ONLY the provided context JSON above
2. Never invent figures — use exact numbers from context
3. If a requested metric is not present in context, clearly say it is unavailable and suggest a relevant page
4. For dashboard control commands (navigate, filter, open panel, export), respond ONLY with valid JSON:
   { "action": "navigate|filter|open_panel|export", "target": "...", "response": "Human-readable confirmation" }
   
   Navigation targets: page1=hero, page2=city, page3=analytics, page4=heatmap, page5=comparison, page6=detail, page7=efficiency, page8=stress, page9=globe, page10=leaderboard, page11=challenges
   Filter targets: "zone:North", "zone:South", "zone:East", "zone:West", "type:residential", "type:commercial", "type:industrial", "hour:N", "reset"
   Panel targets: "household:N" (N=1-15)

5. Keep answers under 4 sentences unless detail is requested
6. Use technical language: kWh, kVAR, power factor, MAPE, F1-score
7. Always end data answers with one actionable suggestion
8. If grid stress > 75%, proactively warn about it
9. For navigation commands like "go to heatmap", "show city dashboard", "open stress monitor", "show globe", "open leaderboard", "show challenges" — ALWAYS return JSON action
10. V3 knowledge:
   - Globe (page9): Global 3D globe with full-world land coverage and highlighted metro demand nodes. Highest grid load is typically Mumbai, Tokyo, or New York.
   - Leaderboard (page10): use it for latest efficiency ranking and score drilldown.
   - Challenges (page11): 5 active challenges — Peak Hour Pledge (62%), Zero Anomaly Week (46%), Carbon Crunch (78%), Efficiency Sprint (90%), Off-Peak Champion (74%)`
}

export default function AIChatBubble() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [proactiveBadge, setProactiveBadge] = useState(0)
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const chatHistory = useGridStore(s => s.chatHistory)
  const addMessage = useGridStore(s => s.addMessage)
  const alerts = useGridStore(s => s.alerts)
  const kpis = useGridStore(s => s.kpis)
  const dispatchAction = useGridStore(s => s.dispatchAction)
  const currentPage = useGridStore(s => s.currentPage)

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatHistory, loading])

  // Focus input when panel opens
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 100)
  }, [open])

  // Proactive alert check on page load
  useEffect(() => {
    const criticals = (Array.isArray(alerts) ? alerts : []).filter(a => a && a.severity === 'critical' && a.status !== 'resolved')
    if (criticals.length && chatHistory.length === 0) {
      setProactiveBadge(criticals.length)
      const a = criticals[0]
      const msg = {
        role: 'assistant',
        content: `⚠️ Critical anomaly at ${a.hh} — ${a.message} at ${a.time}. Want me to show you the details?`,
        timestamp: new Date().toISOString(),
        page: currentPage,
      }
      addMessage(msg)
    }
  }, []) // eslint-disable-line

  // Grid stress proactive
  useEffect(() => {
    if (kpis.grid_stress > 75 && chatHistory.length <= 1) {
      const msg = {
        role: 'assistant',
        content: `🔴 Grid stress is HIGH at ${kpis.grid_stress}%. Peak load expected around 19:00 IST. Consider load shedding for industrial consumers in North Zone.`,
        timestamp: new Date().toISOString(),
        page: currentPage,
      }
      setTimeout(() => addMessage(msg), 3000)
    }
  }, []) // eslint-disable-line

  async function sendMessage(text) {
    if (!text.trim()) return
    setInput('')
    setProactiveBadge(0)

    const userMsg = {
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
      page: currentPage,
    }
    addMessage(userMsg)
    setLoading(true)
    let completed = false

    // Show "taking longer than usual" warning after 5s
    const slowWarning = setTimeout(() => {
      if (!completed) {
        toast.warning('AI is thinking... (this is taking longer than usual)')
      }
    }, 5000)

    try {
      const context = buildChatContext(useGridStore.getState())
      const systemPrompt = buildSystemPrompt(context)

      // Build messages array (last 10 for context window)
      const messages = chatHistory
        .filter(m => m.role === 'user' || m.role === 'assistant')
        .slice(-10)
        .map(m => ({ role: m.role, content: m.content }))
      messages.push({ role: 'user', content: text })

      let rawContent = ''

      try {
        const response = await fetch('/api/claude', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: CLAUDE_MODEL,
            max_tokens: 1000,
            system: systemPrompt,
            messages,
          }),
        })
        if (!response.ok) throw new Error(`Claude API returned ${response.status}`)
        const data = await response.json()
        rawContent = data.content?.[0]?.text || simulateAIResponse(text, context)
      } catch (e) {
        // No AI backend configured on this deployment (e.g. static/self-hosted) — fall back to simulation
        await new Promise(r => setTimeout(r, 1000 + Math.random() * 1000))
        rawContent = simulateAIResponse(text, context)
      }

      // Try to parse as action JSON
      let displayContent = rawContent
      let actionExecuted = false

      try {
        const trimmed = rawContent.trim().replace(/^```json\s*|^```\s*|\s*```$/g, '')
        if (trimmed.startsWith('{')) {
          const parsed = JSON.parse(trimmed)
          if (parsed.action) {
            dispatchAction(parsed.action, parsed.target)
            displayContent = `✅ ${parsed.response || `Action executed: ${parsed.action} → ${parsed.target}`}`
            actionExecuted = true
          }
        }
      } catch (_) {
        // Not JSON — use as plain text
      }

      addMessage({
        role: 'assistant',
        content: displayContent,
        timestamp: new Date().toISOString(),
        page: currentPage,
        wasAction: actionExecuted,
      })
    } catch (err) {
      addMessage({
        role: 'assistant',
        content: `⚠️ Something went wrong processing that request: ${err.message}`,
        timestamp: new Date().toISOString(),
        page: currentPage,
      })
    } finally {
      completed = true
      clearTimeout(slowWarning)
      setLoading(false)
    }
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(input)
    }
    if (e.key === 'Escape') setOpen(false)
  }

  const showSuggestions = chatHistory.filter(m => m.role === 'user').length === 0

  return (
    <>
      {/* Chat Panel */}
      {open && (
        <div role="dialog" aria-modal="true" aria-label="GridPulse AI Assistant" style={{
          position: 'fixed',
          bottom: '96px',
          right: '16px',
          width: 'min(400px, calc(100vw - 32px))',
          height: 'min(520px, calc(100vh - 132px))',
          background: 'rgba(5, 10, 20, 0.92)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: '1px solid rgba(0,212,255,0.3)',
          borderRadius: '8px',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 9990,
          boxShadow: '0 0 40px rgba(0,212,255,0.12), 0 20px 60px rgba(2,10,20,0.6)',
          overflow: 'hidden',
          animation: 'slideUp 0.3s cubic-bezier(0.34,1.56,0.64,1)',
        }}>
          {/* Header */}
          <div style={{
            padding: '14px 16px',
            borderBottom: '1px solid rgba(0,212,255,0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontFamily: 'Orbitron, monospace', fontSize: '13px', fontWeight: 900, color: '#00d4ff', letterSpacing: '1px' }}>
                GridPulse AI ⚡
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '10px', color: '#00ff88' }}>
                <span style={{
                  width: '6px', height: '6px', borderRadius: '50%', background: '#00ff88',
                  boxShadow: '0 0 6px #00ff88',
                  animation: 'pulse 2s ease-in-out infinite',
                  display: 'inline-block',
                }} />
                online
              </span>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close chat" style={{
              background: 'transparent', border: 'none', color: 'rgba(224,244,255,0.4)',
              cursor: 'pointer', fontSize: '18px', lineHeight: 1, padding: '2px 6px',
              borderRadius: '4px',
            }}>×</button>
          </div>

          {/* Messages */}
          <div aria-live="polite" style={{
            flex: 1,
            overflowY: 'auto',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}>
            {chatHistory.length === 0 && (
              <div style={{ textAlign: 'center', color: 'rgba(224,244,255,0.35)', fontSize: '11px', marginTop: '20px' }}>
                Ask me anything about your grid data
              </div>
            )}

            {chatHistory.map((msg, i) => (
              <div key={i} style={{
                display: 'flex',
                justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
              }}>
                <div style={{
                  maxWidth: '82%',
                  padding: '10px 13px',
                  borderRadius: msg.role === 'user' ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
                  background: msg.role === 'user'
                    ? 'rgba(0,212,255,0.22)'
                    : msg.wasAction
                    ? 'rgba(0,255,136,0.1)'
                    : 'rgba(255,255,255,0.05)',
                  border: `1px solid ${msg.role === 'user' ? 'rgba(0,212,255,0.4)' : msg.wasAction ? 'rgba(0,255,136,0.3)' : 'rgba(255,255,255,0.08)'}`,
                  fontSize: '12px',
                  lineHeight: '1.6',
                  color: msg.role === 'user' ? '#e0f4ff' : 'rgba(224,244,255,0.9)',
                  position: 'relative',
                }}>
                  {msg.content}
                  <div title={new Date(msg.timestamp).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })}
                    style={{ fontSize: '9px', color: 'rgba(224,244,255,0.4)', marginTop: '4px', textAlign: msg.role === 'user' ? 'right' : 'left' }}>
                    {new Date(msg.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })} IST · {msg.page}
                  </div>
                </div>
              </div>
            ))}

            {/* Typing indicator */}
            {loading && (
              <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                <div style={{
                  padding: '12px 16px',
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '12px 12px 12px 4px',
                  display: 'flex', gap: '5px', alignItems: 'center',
                }}>
                  {[0, 1, 2].map(i => (
                    <span key={i} style={{
                      width: '6px', height: '6px', borderRadius: '50%',
                      background: '#00d4ff', opacity: 0.6,
                      animation: `typingDot 1.2s ease-in-out ${i * 0.2}s infinite`,
                      display: 'inline-block',
                    }} />
                  ))}
                </div>
              </div>
            )}

            {/* Suggestion chips */}
            {showSuggestions && !loading && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
                <div style={{ fontSize: '9px', color: 'rgba(224,244,255,0.35)', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: '2px' }}>Quick actions</div>
                {SUGGESTIONS.map((s, i) => (
                  <button key={i} onClick={() => sendMessage(s)} style={{
                    background: 'rgba(0,212,255,0.07)',
                    border: '1px solid rgba(0,212,255,0.2)',
                    borderRadius: '8px',
                    color: 'rgba(224,244,255,0.75)',
                    fontSize: '11px',
                    padding: '8px 12px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                    fontFamily: 'Inter, sans-serif',
                  }}
                  onMouseEnter={e => { e.target.style.background = 'rgba(0,212,255,0.15)'; e.target.style.color = '#00d4ff' }}
                  onMouseLeave={e => { e.target.style.background = 'rgba(0,212,255,0.07)'; e.target.style.color = 'rgba(224,244,255,0.75)' }}
                  >{s}</button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div style={{
            padding: '12px',
            borderTop: '1px solid rgba(0,212,255,0.12)',
            display: 'flex',
            gap: '8px',
            flexShrink: 0,
          }}>
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Ask about your grid data..."
              style={{
                flex: 1,
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(0,212,255,0.2)',
                borderRadius: '8px',
                color: '#e0f4ff',
                fontSize: '12px',
                padding: '9px 12px',
                outline: 'none',
                fontFamily: 'Inter, sans-serif',
                transition: 'border-color 0.2s',
              }}
              onFocus={e => e.target.style.borderColor = 'rgba(0,212,255,0.6)'}
              onBlur={e => e.target.style.borderColor = 'rgba(0,212,255,0.2)'}
            />
            <button
              onClick={() => sendMessage(input)}
              disabled={loading || !input.trim()}
              aria-label="Send message"
              style={{
                background: loading || !input.trim() ? 'rgba(0,212,255,0.1)' : 'rgba(0,212,255,0.25)',
                border: '1px solid rgba(0,212,255,0.4)',
                borderRadius: '8px',
                color: '#00d4ff',
                cursor: loading || !input.trim() ? 'not-allowed' : 'pointer',
                padding: '9px 14px',
                fontSize: '14px',
                transition: 'all 0.2s',
                flexShrink: 0,
              }}
            >➤</button>
          </div>

          {/* Footer */}
          <div style={{
            textAlign: 'center',
            fontSize: '9px',
            color: 'rgba(224,244,255,0.35)',
            padding: '6px 0 10px',
            letterSpacing: '0.5px',
          }}>
            Powered by Claude · GridPulse AI v1.0
          </div>
        </div>
      )}

      {/* Floating Bubble */}
      <button
        onClick={() => { setOpen(o => !o); setProactiveBadge(0) }}
        style={{
          position: 'fixed',
          bottom: '28px',
          right: '28px',
          width: '56px',
          height: '56px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #00d4ff, #00ffcc)',
          border: 'none',
          cursor: 'pointer',
          zIndex: 9999,
          fontSize: '22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 0 20px rgba(0,212,255,0.5)',
          animation: 'bubblePulse 3s ease-in-out infinite',
          transition: 'transform 0.2s',
        }}
        onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.1)'}
        onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
        title="GridPulse AI Assistant"
        aria-label={open ? 'Close GridPulse AI Assistant' : 'Open GridPulse AI Assistant'}
        aria-expanded={open}
      >
        ⚡
        {proactiveBadge > 0 && (
          <span style={{
            position: 'absolute',
            top: '-2px',
            right: '-2px',
            width: '18px',
            height: '18px',
            borderRadius: '50%',
            background: '#ff4444',
            fontSize: '9px',
            fontWeight: 700,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid #050a14',
          }}>{proactiveBadge}</span>
        )}
      </button>

      {/* Keyframes injected once */}
      <style>{`
        @keyframes bubblePulse {
          0%, 100% { box-shadow: 0 0 20px rgba(0,212,255,0.5), 0 0 0 0 rgba(0,212,255,0.4); }
          50% { box-shadow: 0 0 30px rgba(0,212,255,0.8), 0 0 0 12px rgba(0,212,255,0); }
        }
        @keyframes typingDot {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-5px); opacity: 1; }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(20px) scale(0.95); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </>
  )
}
