/**
 * GridPulse AI assistant. Docked as a right-hand panel that pushes content on desktop
 * (≥1440px); a modal sheet with a focus trap on narrower screens. Answers stream in,
 * render as markdown, and dashboard actions arrive as tool calls shown as chips.
 */
import { useEffect, useRef, useState } from 'react'
import { Send, X, Trash2, Square, Sparkles, Cpu, CheckCircle2 } from 'lucide-react'
import { useGridStore } from '../store'
import { mergeSettings } from '../store/uiSlice'
import { isOpen } from '../store/alertSlice'
import { useFocusTrap, IconButton, Badge, cx } from '../components/ui'
import { isAIBackendAvailable, onAIBackendChange, probeAIBackend } from '../utils/aiClient'
import { msToT, viewTime } from '../sim/clock'
import { activeScenarios } from '../sim/scenarios'
import { formatRelative, splitT } from '../sim/clock'
import { HOUSEHOLDS } from '../data/households'
import { dailyKwh, bill } from '../sim/selectors'
import { forecastModel, forecastToday, streamDetectorScores, clustering, billEstimatorScores, peakForecast } from '../ai/models'
import { streamChat } from './aiChat'
import { Markdown } from './Markdown'

const SUGGESTIONS = {
  home: ['How can my home save money?', 'When should I run the washing machine?', 'Trigger a heatwave'],
  city: ['Which meter is drawing the most?', 'Filter to the North zone', 'Replay at 7 pm'],
  stress: ['Show anomalies', 'What is the grid stress?', 'Trigger a feeder fault'],
  analytics: ['How accurate are the models?', 'Explain the clusters', 'What is the forecast for next hour?'],
  household: ['How can this household save money?', 'When should I charge the EV?', 'Open HH-13'],
  community: ['Who is the most efficient?', 'Which household is least efficient?'],
  default: ['How can my home save money?', 'Which household is least efficient?', 'Trigger a heatwave'],
}

let seq = 0
const newMsg = (role, content, extra = {}) => ({ id: `${Date.now().toString(36)}-${++seq}`, role, content, timestamp: new Date().toISOString(), ...extra })

/** Compact, serialisable context the server validates and turns into the system prompt. */
export function buildContext(state) {
  const T = viewTime({ mode: state.timelineMode, replayHour: state.filters.hour, nowMs: state.clockMs })
  return {
    page: state.currentPage,
    T,
    nowT: msToT(state.clockMs),
    dataSource: state.dataSource,
    myHousehold: state.myHousehold,
    budgets: state.plan.budgets,
    monthlyTarget: state.plan.budgets[state.myHousehold],
    selectedHousehold: state.currentPage === 'household' && state.selectedHousehold != null ? `HH-${String(state.selectedHousehold + 1).padStart(2, '0')}` : null,
    filters: { zone: state.filters.zone, type: state.filters.type, city: state.filters.city },
    timeline: state.timelineMode,
    stress: Math.round(state.gridPulse?.stress ?? 0),
    consumedToday: Math.round(state.gridPulse?.consumedToday ?? 0),
    openAlerts: state.alerts.filter(isOpen).slice(0, 6).map(({ hh, type, severity, message }) => ({ hh, type, severity, message })),
    scenarios: state.scenarios,
    activeScenarios: activeScenarios(state.scenarios, msToT(state.clockMs)).map((s) => s.type),
    timeIst: `${formatRelative(T, msToT(state.clockMs))} IST`,
    households: HOUSEHOLDS.map((h, i) => ({ id: h.id, name: h.name, type: h.type, zone: h.zone, city: h.city, kwhPerDay: Math.round(dailyKwh(i)), billPerMonth: bill(i), effScore: h.effScore, tariff: h.tariff, solar: h.solar })),
    models: modelSummary(T, state.scenarios),
  }
}

function modelSummary(T, scenarios) {
  const { day, hour } = splitT(T)
  const f = forecastToday(T, scenarios)
  const next = (hour + 1) % 24
  return {
    forecastMapePct: forecastModel(day).mape,
    nextHourFleetKwh: f.upcoming[next] ?? f.dayAhead[next],
    peakHour: peakForecast(T, scenarios).peakHour,
    anomalyF1: streamDetectorScores().f1,
    silhouette: clustering(day).silhouette,
    billMaeRupees: billEstimatorScores(day).maeRupees,
  }
}

/** Map an assistant tool call to the store's dashboard action. */
export function applyAction(action) {
  const d = useGridStore.getState().dispatchAction
  const i = action.input || {}
  switch (action.name) {
    case 'navigate': return d('navigate', i.page)
    case 'set_filter': return i.key === 'reset' ? d('filter', 'reset') : d('filter', `${i.key}:${i.value}`)
    case 'replay_hour': return i.live ? d('filter', 'live:1') : d('filter', `hour:${i.hour}`)
    case 'open_household': return d('open_household', i.id)
    case 'export_alerts': return d('export', i.format)
    case 'trigger_scenario': return d('scenario', i.type)
    default: return null
  }
}

export default function ChatPanel({ docked }) {
  const open = useGridStore((s) => s.chatOpen)
  const setOpen = useGridStore((s) => s.setChatOpen)
  const history = useGridStore((s) => s.chatHistory)
  const currentPage = useGridStore((s) => s.currentPage)
  const settings = useGridStore((s) => s.settings)
  const prefs = mergeSettings(settings).ai
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [online, setOnline] = useState(null) // null until the one-time probe answers
  const abortRef = useRef(null)
  const endRef = useRef(null)
  const inputRef = useRef(null)
  const trapRef = useFocusTrap(open && !docked, () => setOpen(false), { initialFocus: 'textarea' })

  useEffect(() => {
    let alive = true
    probeAIBackend().then(() => { if (alive) setOnline(isAIBackendAvailable()) })
    const off = onAIBackendChange(setOnline)
    return () => { alive = false; off(); abortRef.current?.abort() }
  }, [])
  useEffect(() => { if (open) endRef.current?.scrollIntoView({ block: 'end' }) }, [history, open])
  useEffect(() => { if (open && docked) inputRef.current?.focus() }, [open, docked])
  useEffect(() => {
    if (!open || !docked) return undefined
    const onKey = (e) => { if (e.key === 'Escape' && !useGridStore.getState().commandPaletteOpen) setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, docked, setOpen])

  async function send(text) {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    const store = useGridStore.getState()
    setInput('')
    const prior = store.chatHistory
    store.addMessage(newMsg('user', trimmed))
    const reply = newMsg('assistant', '', { streaming: true, actions: [] })
    store.addMessage(reply)
    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller
    let content = ''
    const actions = []
    try {
      const source = await streamChat({
        text: trimmed,
        history: prior,
        context: buildContext(store),
        prefs,
        signal: controller.signal,
        onText: (delta) => { content += delta; useGridStore.getState().updateMessage(reply.id, { content }) },
        onAction: (a) => {
          const label = applyAction(a)
          if (label) actions.push(label)
          useGridStore.getState().updateMessage(reply.id, { actions: [...actions] })
        },
      })
      useGridStore.getState().updateMessage(reply.id, { streaming: false, source, content: content || (actions.length ? 'Done.' : '…') })
    } catch {
      useGridStore.getState().updateMessage(reply.id, { streaming: false, content: content || 'Stopped.', source: 'local' })
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }

  if (!open) return null
  const suggestions = SUGGESTIONS[currentPage] || SUGGESTIONS.default
  const hasUser = history.some((m) => m.role === 'user')

  return (
    <>
    {!docked && <div className="gp-overlay" style={{ zIndex: 39 }} aria-hidden="true" onClick={() => setOpen(false)} />}
    <aside
      ref={docked ? undefined : trapRef}
      role={docked ? 'complementary' : 'dialog'}
      aria-modal={docked ? undefined : true}
      aria-label="GridPulse AI assistant"
      className={cx('fixed z-40 flex flex-col bg-raised border-line-strong', docked ? 'top-0 right-0 bottom-0 w-[var(--gp-chat-w)] border-l' : 'inset-y-0 right-0 w-full sm:w-[420px] sm:border-l')}
    >
      <div className="flex items-center justify-between gap-2 px-4 h-11 border-b border-line flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles size={16} aria-hidden="true" className="text-teal" />
          <h2 className="gp-h2">Assistant</h2>
          {online !== null && <Badge tone={online ? 'good' : 'warn'} icon={online ? Sparkles : Cpu} title={online ? 'Answers stream from Claude via the server proxy' : 'Claude isn’t configured here — answering on-device from dashboard data'}>{online ? 'Claude' : 'On-device'}</Badge>}
        </div>
        <div className="flex gap-1">
          {history.length > 0 && <IconButton icon={Trash2} label="Clear conversation" onClick={() => useGridStore.getState().clearChat()} />}
          <IconButton icon={X} label="Close the assistant" onClick={() => setOpen(false)} />
        </div>
      </div>

      <div role="log" aria-live="polite" aria-relevant="additions text" className="flex-1 overflow-y-auto p-4 grid content-start gap-3">
        {!hasUser && (
          <div className="gp-body text-center py-4">Ask about consumption, bills, anomalies or grid stress — or tell me to open a page, filter, replay or trigger a scenario.</div>
        )}
        {history.map((m) => (
          <div key={m.id} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
            <div className={cx('max-w-[88%] rounded-lg px-3 py-2 text-sm leading-relaxed border', m.role === 'user' ? 'bg-cyan/15 border-cyan/40 text-ink' : 'bg-surface border-line text-muted')}>
              {m.role === 'assistant' ? (m.content ? <Markdown text={m.content} /> : <span className="gp-caption">Thinking…</span>) : m.content}
              {m.actions?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {m.actions.map((a) => <Badge key={a} tone="good" icon={CheckCircle2}>{a}</Badge>)}
                </div>
              )}
              {m.role === 'assistant' && !m.streaming && m.source && <div className="gp-caption mt-1">{m.source === 'claude' ? 'Claude' : 'On-device'}</div>}
            </div>
          </div>
        ))}
        {!busy && (
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => <button key={s} type="button" className="gp-chip" onClick={() => send(s)}>{s}</button>)}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form className="flex items-end gap-2 p-3 border-t border-line flex-shrink-0" onSubmit={(e) => { e.preventDefault(); send(input) }}>
        <label htmlFor="gp-chat-input" className="sr-only">Message the assistant</label>
        <textarea
          id="gp-chat-input"
          ref={inputRef}
          rows={1}
          value={input}
          maxLength={1000}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) } }}
          placeholder="Ask about your grid…"
          className="gp-input flex-1 py-2 resize-none max-h-32"
        />
        {busy
          ? <IconButton icon={Square} label="Stop generating" tone="critical" variant="primary" onClick={() => abortRef.current?.abort()} />
          : <IconButton icon={Send} label="Send message" variant="primary" disabled={!input.trim()} type="submit" />}
      </form>
      {prefs.showPoweredBy && online !== null && <div className="gp-caption text-center pb-2">{online ? 'Powered by Claude' : 'On-device answers from dashboard data'}</div>}
    </aside>
    </>
  )
}
