/**
 * Profile & settings — my household, dashboard preferences, notifications, the assistant,
 * visuals, export and the demo workspace. Every control writes to the persisted store.
 */
import { useState } from 'react'
import { Pencil, Check, Download, PlayCircle, RotateCcw, Trash2, House } from 'lucide-react'
import { useGridStore, eraseSavedState } from '../store'
import { HOUSEHOLDS as HH } from '../data/households'
import { NAV_ITEMS } from '../shell/nav'
import { normalizeJoined } from '../store/uiSlice'
import { dailyKwh, bill } from '../sim/selectors'
import { PageHeader, Panel, PanelHeader, Field, Switch, Select, Button, Badge, Stat, Dialog, toast } from '../components/ui'
import { num } from '../utils/format'

const initials = (name) => String(name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'GA'
const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`

export default function PageProfile() {
  const settings = useGridStore((s) => s.settings)
  const update = useGridStore((s) => s.updateSettings)
  const myHousehold = useGridStore((s) => s.myHousehold)
  const setMyHousehold = useGridStore((s) => s.setMyHousehold)
  const chatHistory = useGridStore((s) => s.chatHistory)
  const alerts = useGridStore((s) => s.alerts)
  const reports = useGridStore((s) => s.reportsGenerated)
  const joined = normalizeJoined(useGridStore((s) => s.joinedChallenges))
  const dataSource = useGridStore((s) => s.dataSource)
  const st = useGridStore.getState
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [confirm, setConfirm] = useState(null)

  const get = (path) => path.split('.').reduce((o, p) => o?.[p], settings)
  const save = (path, v) => { update(path, v); toast.success('Saved') }
  const name = get('profile.name') || 'Grid Administrator'
  const notifOn = get('notifications.enabled') !== false
  const me = HH.findIndex((h) => h.id === myHousehold)

  function commitName() {
    const v = draft.trim().slice(0, 40)
    if (v && v !== name) save('profile.name', v)
    setEditing(false)
  }

  return (
    <div>
      <PageHeader title="Profile" description="Your household, preferences and the demo workspace. Settings are saved in this browser." />
      <div className="grid lg:grid-cols-[300px_minmax(0,1fr)] gap-4">
        <div className="grid gap-4 content-start lg:sticky lg:top-16 self-start">
          <Panel className="text-center">
            <div aria-hidden="true" className="w-16 h-16 rounded-full mx-auto mb-3 grid place-items-center border-2 border-cyan bg-cyan/10 text-lg font-semibold text-cyan">{initials(editing ? draft : name)}</div>
            {editing ? (
              <input autoFocus aria-label="Display name" className="gp-input w-full text-center mb-2" value={draft} maxLength={40} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') commitName(); if (e.key === 'Escape') setEditing(false) }} />
            ) : <div className="text-md text-ink font-semibold break-words">{name}</div>}
            <div className="flex justify-center gap-2 my-2 flex-wrap">
              <Badge tone="cyan">Operator · demo</Badge>
              <Badge tone={dataSource === 'live' ? 'good' : 'warn'} dot>{dataSource === 'live' ? 'Live feed' : 'Simulated'}</Badge>
            </div>
            <Button block variant="ghost" icon={editing ? Check : Pencil} onClick={editing ? commitName : () => { setDraft(name); setEditing(true) }}>{editing ? 'Save name' : 'Edit name'}</Button>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {[['Alerts resolved', alerts.filter((a) => a.status === 'resolved').length], ['Reports', reports], ['Challenges', Object.keys(joined).length], ['Chat messages', chatHistory.length]].map(([l, v]) => (
                <div key={l} className="rounded-md bg-void p-2"><div className="gp-num text-ink">{v}</div><div className="gp-caption">{l}</div></div>
              ))}
            </div>
          </Panel>
          <Panel>
            <PanelHeader title="My home" description="Home, Community and the assistant personalise to this household." />
            <label htmlFor="pf-my-home" className="sr-only">My household</label>
            <Select id="pf-my-home" className="w-full" value={myHousehold} onChange={(v) => { setMyHousehold(v); toast.success(`${v} is now your home`) }} options={HH.map((h) => ({ value: h.id, label: `${h.id} · ${h.name}` }))} />
            <div className="grid grid-cols-2 gap-2 mt-3">
              <Stat label="Typical day" value={`${num(dailyKwh(me))} kWh`} />
              <Stat label="Bill / month" value={rupees(bill(me))} tone="teal" />
            </div>
            <Button className="mt-3" block variant="ghost" icon={House} onClick={() => st().openHousehold(myHousehold)}>Open my household</Button>
          </Panel>
        </div>

        <div className="grid gap-4">
          <Panel>
            <PanelHeader title="Dashboard" />
            <Field label="Start page" description="Where GridPulse opens from the home URL" htmlFor="pf-start">
              <Select id="pf-start" value={get('defaultPage')} onChange={(v) => save('defaultPage', v)} options={NAV_ITEMS.map((i) => ({ value: i.page, label: i.label }))} />
            </Field>
            <Field label="Default zone filter" description="Applied when a link has no zone" htmlFor="pf-zone">
              <Select id="pf-zone" value={get('defaultZone')} onChange={(v) => save('defaultZone', v)} options={['all', 'North', 'South', 'East', 'West'].map((z) => ({ value: z, label: z === 'all' ? 'All zones' : z }))} />
            </Field>
            <Field label="Auto-rotate the 3D city" description="Orbits until you interact; always off with reduced motion">
              <Switch checked={get('autoRotateCity') !== false} onChange={(v) => save('autoRotateCity', v)} label="Auto-rotate the 3D city" />
            </Field>
          </Panel>

          <Panel>
            <PanelHeader title="Notifications" />
            <Field label="Enable notifications" description="Master switch for the bell"><Switch checked={notifOn} onChange={(v) => save('notifications.enabled', v)} label="Enable notifications" /></Field>
            {[['critical', 'Critical alerts', 'Faults, outages, grid above 90%'], ['warnings', 'Warnings', 'Surges and drops on a meter'], ['info', 'Informational', 'Challenge results and tips'], ['sound', 'Sound on critical', 'A short chime']].map(([k, l, d]) => (
              <Field key={k} label={l} description={d}><Switch checked={Boolean(get(`notifications.${k}`))} disabled={!notifOn} onChange={(v) => save(`notifications.${k}`, v)} label={l} /></Field>
            ))}
          </Panel>

          <Panel>
            <PanelHeader title="Assistant" />
            <Field label="Answer length" htmlFor="pf-verb"><Select id="pf-verb" value={get('ai.verbosity')} onChange={(v) => save('ai.verbosity', v)} options={[{ value: 'concise', label: 'Concise' }, { value: 'detailed', label: 'Detailed' }]} /></Field>
            <Field label="Language" htmlFor="pf-lang"><Select id="pf-lang" value={get('ai.languageMode')} onChange={(v) => save('ai.languageMode', v)} options={[{ value: 'technical', label: 'Technical (kWh, MAPE)' }, { value: 'simple', label: 'Plain (cost, usage)' }]} /></Field>
            <Field label="Show source footer" description="“Powered by Claude” or the on-device note"><Switch checked={get('ai.showPoweredBy') !== false} onChange={(v) => save('ai.showPoweredBy', v)} label="Show source footer" /></Field>
            <Field label="Clear chat history" description={`${chatHistory.length} message${chatHistory.length === 1 ? '' : 's'} stored`}>
              <Button size="sm" variant="danger" icon={Trash2} disabled={!chatHistory.length} onClick={() => setConfirm('chat')}>Clear</Button>
            </Field>
          </Panel>

          <Panel>
            <PanelHeader title="Visual" />
            <Field label={`Bloom on 3D scenes · ${Number(get('visual.bloomIntensity')).toFixed(1)}×`} htmlFor="pf-bloom" inline={false}>
              <input id="pf-bloom" type="range" className="gp-range" min={0} max={3} step={0.1} value={get('visual.bloomIntensity')} onChange={(e) => update('visual.bloomIntensity', parseFloat(e.target.value))} />
            </Field>
            <Field label="Reduced motion" description="Stops animation, transitions and auto-rotation (also follows your OS setting)"><Switch checked={Boolean(get('visual.reducedMotion'))} onChange={(v) => save('visual.reducedMotion', v)} label="Reduced motion" /></Field>
          </Panel>

          <Panel>
            <PanelHeader title="Data & export" />
            <Field label="Export format" htmlFor="pf-fmt"><Select id="pf-fmt" value={get('export.format')} onChange={(v) => save('export.format', v)} options={[{ value: 'csv', label: 'CSV' }, { value: 'json', label: 'JSON' }]} /></Field>
            <Field label="Date range" description="Only alerts created in this window are exported" htmlFor="pf-range"><Select id="pf-range" value={String(get('export.dateRange'))} onChange={(v) => save('export.dateRange', parseInt(v, 10))} options={[1, 7, 30, 60].map((d) => ({ value: String(d), label: d === 1 ? 'Last 24 hours' : `Last ${d} days` }))} /></Field>
            <Field label="Include anomalies"><Switch checked={get('export.includeAnomalies') !== false} onChange={(v) => save('export.includeAnomalies', v)} label="Include anomalies in export" /></Field>
            <Field label="Report branding" description="PDF headers and export filenames" htmlFor="pf-brand">
              <input id="pf-brand" className="gp-input w-44" value={get('export.brandingName')} maxLength={32} onChange={(e) => update('export.brandingName', e.target.value)} onBlur={(e) => { if (!e.target.value.trim()) update('export.brandingName', 'GridPulse') }} />
            </Field>
            <Field label="Export alerts now"><Button size="sm" variant="ghost" icon={Download} onClick={() => { const n = st().exportData(); if (n) toast.success(`Exported ${n} alert${n === 1 ? '' : 's'}`); else toast.info('No alerts to export in this date range') }}>{String(get('export.format')).toUpperCase()}</Button></Field>
          </Panel>

          <Panel>
            <PanelHeader title="Demo workspace" />
            <Field label="Guided tour" description="Eight stops, about a minute"><Button size="sm" variant="ghost" icon={PlayCircle} onClick={() => st().toggleDemoMode()}>Start tour</Button></Field>
            <Field label="Reset demo data" description="Clears settings, My home, bill targets, savings plans, alerts, events, chat and challenges"><Button size="sm" variant="danger" icon={RotateCcw} onClick={() => setConfirm('reset')}>Reset…</Button></Field>
          </Panel>
        </div>
      </div>

      <Dialog open={confirm === 'chat'} onClose={() => setConfirm(null)} title="Clear chat history?" description="This removes every stored assistant message from this browser."
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" onClick={() => { st().clearChat(); setConfirm(null); toast.success('Chat cleared') }}>Clear chat</Button></>} />
      <Dialog open={confirm === 'reset'} onClose={() => setConfirm(null)} title="Reset the demo?" description="Settings, your chosen home, bill targets, savings plans, alerts, events, chat history and joined challenges are all cleared. This can’t be undone. The page reloads."
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" onClick={() => { eraseSavedState(); window.location.assign('/') }}>Reset everything</Button></>} />
    </div>
  )
}
