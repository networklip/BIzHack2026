/**
 * GridPulse — Profile & Settings
 * Every control here is wired: settings persist in the store and are read by the
 * notification pipeline, AI assistant, 3D scenes, export and startup routing.
 */
import { useState } from 'react'
import { useGridStore } from './store'
import { useViewport } from './hooks/useViewport'
import { toast } from './hooks/useToast'
import { PAGE_LABELS } from './constants'
import { profileInitials } from './components/AppNav'
import { ghostButtonStyle } from './components/ui/Chip'

function Toggle({ value, onChange, label, disabled = false }) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!value)}
      role="switch"
      aria-checked={!!value}
      aria-label={label}
      disabled={disabled}
      style={{
        width: 40, height: 22, borderRadius: 11, padding: 0,
        background: value ? '#00d4ff' : 'rgba(255,255,255,0.12)',
        border: `1px solid ${value ? '#00d4ff' : 'rgba(0,212,255,0.2)'}`,
        cursor: disabled ? 'not-allowed' : 'pointer', position: 'relative', transition: 'background 0.2s',
        flexShrink: 0, opacity: disabled ? 0.4 : 1,
      }}
    >
      <span aria-hidden="true" style={{
        position: 'absolute', top: 2, left: value ? 20 : 2,
        width: 16, height: 16, borderRadius: '50%', background: '#fff',
        transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(2,10,20,0.4)',
      }} />
    </button>
  )
}

function SettingRow({ label, children, desc, htmlFor }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '11px 0', borderBottom: '1px solid rgba(0,212,255,0.06)' }}>
      <div style={{ minWidth: 0 }}>
        {htmlFor ? <label htmlFor={htmlFor} style={{ fontSize: 12, color: 'rgba(224,244,255,0.88)' }}>{label}</label> : <div style={{ fontSize: 12, color: 'rgba(224,244,255,0.88)' }}>{label}</div>}
        {desc && <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.5)', marginTop: 2 }}>{desc}</div>}
      </div>
      {children}
    </div>
  )
}

function Section({ title, icon, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(0,212,255,0.12)', borderRadius: 8, marginBottom: 10, overflow: 'hidden' }}>
      <h2 style={{ margin: 0 }}>
        <button onClick={() => setOpen(o => !o)} aria-expanded={open} style={{ width: '100%', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', background: 'none', border: 'none', borderBottom: open ? '1px solid rgba(0,212,255,0.08)' : 'none' }}>
          <span style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, fontWeight: 700, color: '#00ffcc', letterSpacing: 1 }}>{icon} {title}</span>
          <span aria-hidden="true" style={{ color: 'rgba(224,244,255,0.5)', fontSize: 12 }}>{open ? '▲' : '▼'}</span>
        </button>
      </h2>
      {open && <div style={{ padding: '4px 16px 12px' }}>{children}</div>}
    </section>
  )
}

export default function PageProfile() {
  const { isMobile } = useViewport()
  const settings = useGridStore(s => s.settings)
  const updateSettings = useGridStore(s => s.updateSettings)
  const clearChat = useGridStore(s => s.clearChat)
  const chatHistory = useGridStore(s => s.chatHistory)
  const alerts = useGridStore(s => s.alerts)
  const reportsGenerated = useGridStore(s => s.reportsGenerated)
  const joinedChallenges = useGridStore(s => s.joinedChallenges)
  const exportData = useGridStore(s => s.exportData)
  const replayOnboarding = useGridStore(s => s.replayOnboarding)
  const dataSource = useGridStore(s => s.dataSource)
  const [confirm, setConfirm] = useState(null) // 'chat' | 'reset'
  const [editingName, setEditingName] = useState(false)
  const [draftName, setDraftName] = useState('')

  const get = (path) => path.split('.').reduce((obj, p) => obj?.[p], settings)
  const save = (path, val) => { updateSettings(path, val); toast.success('Settings saved') }
  // Continuous controls (sliders, typing) update silently — a toast per tick would spam the screen.
  const saveSilent = (path, val) => updateSettings(path, val)

  const profileName = get('profile.name') || 'Grid Administrator'
  const notificationsOn = get('notifications.enabled') !== false

  function startEdit() {
    setDraftName(profileName)
    setEditingName(true)
  }
  function commitName() {
    const name = draftName.trim()
    if (name && name !== profileName) save('profile.name', name.slice(0, 40))
    setEditingName(false)
  }

  function resetDemo() {
    useGridStore.persist.clearStorage()
    window.location.assign('/')
  }

  const selectStyle = { background: 'rgba(0,212,255,0.08)', border: '1px solid rgba(0,212,255,0.25)', color: '#e0f4ff', fontSize: 11, padding: '5px 8px', borderRadius: 4, outline: 'none' }
  const stats = [
    ['Alerts resolved', alerts.filter(a => a.status === 'resolved').length],
    ['Anomalies logged', alerts.filter(a => a.type === 'ANOMALY').length],
    ['Reports generated', reportsGenerated],
    ['Challenges joined', joinedChallenges.length],
  ]

  return (
    <div style={{ padding: 16 }}>
      <h1 style={{ fontFamily: 'Orbitron, monospace', fontSize: 11, fontWeight: 700, letterSpacing: 2, color: '#00ffcc', margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <span aria-hidden="true" style={{ width: 3, height: 14, background: '#00ffcc', borderRadius: 2, display: 'inline-block' }} />
        PROFILE & SETTINGS
      </h1>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '260px minmax(0,1fr)', gap: 16 }}>
        <div style={isMobile ? {} : { position: 'sticky', top: 70, alignSelf: 'flex-start' }}>
          <div style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(0,212,255,0.2)', borderRadius: 8, padding: 20, textAlign: 'center' }}>
            <div aria-hidden="true" style={{ width: 64, height: 64, borderRadius: '50%', margin: '0 auto 12px', background: 'linear-gradient(135deg, rgba(0,212,255,0.3), rgba(0,255,204,0.2))', border: '2px solid #00d4ff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Orbitron, monospace', fontSize: 20, fontWeight: 900, color: '#00d4ff', boxShadow: '0 0 20px rgba(0,212,255,0.3)' }}>
              {profileInitials(editingName ? draftName : profileName)}
            </div>

            {editingName ? (
              <input
                autoFocus
                aria-label="Display name"
                value={draftName}
                maxLength={40}
                onChange={e => setDraftName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') commitName(); if (e.key === 'Escape') setEditingName(false) }}
                style={{ ...selectStyle, textAlign: 'center', marginBottom: 6, width: '100%', fontSize: 12 }}
              />
            ) : (
              <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 12, fontWeight: 700, color: '#e0f4ff', marginBottom: 4, overflowWrap: 'anywhere' }}>{profileName}</div>
            )}

            <div style={{ fontSize: 9, padding: '2px 8px', borderRadius: 3, display: 'inline-block', background: 'rgba(0,212,255,0.15)', color: '#00d4ff', border: '1px solid rgba(0,212,255,0.3)', letterSpacing: 1, margin: '4px 0 8px' }}>OPERATOR · DEMO WORKSPACE</div>
            <div style={{ fontSize: 11, color: dataSource === 'live' ? '#00ff88' : '#ffaa00', marginBottom: 12 }}>
              {dataSource === 'live' ? '● Connected to live meter backend' : '◌ Simulated meter feed (no backend)'}
            </div>

            <button onClick={editingName ? commitName : startEdit} style={{ ...ghostButtonStyle('#00d4ff'), width: '100%', justifyContent: 'center' }}>
              {editingName ? '✓ Save name' : '✎ Edit name'}
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 14 }}>
              {stats.map(([l, v]) => (
                <div key={l} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 6, padding: '8px 6px', textAlign: 'center' }}>
                  <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 14, fontWeight: 700, color: '#00d4ff' }}>{v}</div>
                  <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.5)', marginTop: 1 }}>{l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          <Section title="DASHBOARD PREFERENCES" icon="📊">
            <SettingRow label="Start page" desc="Where GridPulse opens when you visit the home URL" htmlFor="set-default-page">
              <select id="set-default-page" value={get('defaultPage')} onChange={e => save('defaultPage', e.target.value)} style={selectStyle}>
                {Object.entries(PAGE_LABELS).filter(([p]) => p !== 'profile').map(([p, label]) => <option key={p} value={p}>{label}</option>)}
              </select>
            </SettingRow>
            <SettingRow label="Default zone filter" desc="Applied when a page loads without a zone in the URL" htmlFor="set-default-zone">
              <select id="set-default-zone" value={get('defaultZone')} onChange={e => save('defaultZone', e.target.value)} style={selectStyle}>
                {['all', 'North', 'South', 'East', 'West'].map(z => <option key={z} value={z}>{z === 'all' ? 'All zones' : z}</option>)}
              </select>
            </SettingRow>
            <SettingRow label="Auto-rotate city view" desc="City 3D canvas orbits until you interact">
              <Toggle label="Auto-rotate city view" value={get('autoRotateCity')} onChange={v => save('autoRotateCity', v)} />
            </SettingRow>
            <SettingRow label="Compact header" desc="Collapse the operator briefing and timeline into one line">
              <Toggle label="Compact header" value={get('layout.briefingCollapsed')} onChange={v => save('layout.briefingCollapsed', v)} />
            </SettingRow>
          </Section>

          <Section title="NOTIFICATIONS" icon="🔔">
            <SettingRow label="Enable notifications" desc="Master switch for the bell feed">
              <Toggle label="Enable notifications" value={notificationsOn} onChange={v => save('notifications.enabled', v)} />
            </SettingRow>
            <SettingRow label="Critical alerts" desc="Voltage spikes, grid overload">
              <Toggle label="Critical alerts" disabled={!notificationsOn} value={get('notifications.critical')} onChange={v => save('notifications.critical', v)} />
            </SettingRow>
            <SettingRow label="Warnings" desc="Overconsumption, bill thresholds">
              <Toggle label="Warnings" disabled={!notificationsOn} value={get('notifications.warnings')} onChange={v => save('notifications.warnings', v)} />
            </SettingRow>
            <SettingRow label="Informational" desc="Efficiency tips, challenge results">
              <Toggle label="Informational" disabled={!notificationsOn} value={get('notifications.info')} onChange={v => save('notifications.info', v)} />
            </SettingRow>
            <SettingRow label="Sound on critical" desc="Short chime when a critical alert arrives">
              <Toggle label="Sound on critical" disabled={!notificationsOn} value={get('notifications.sound')} onChange={v => save('notifications.sound', v)} />
            </SettingRow>
          </Section>

          <Section title="AI ASSISTANT" icon="🤖">
            <SettingRow label="Answer length" htmlFor="set-ai-verbosity">
              <select id="set-ai-verbosity" value={get('ai.verbosity')} onChange={e => save('ai.verbosity', e.target.value)} style={selectStyle}>
                <option value="concise">Concise</option>
                <option value="detailed">Detailed</option>
              </select>
            </SettingRow>
            <SettingRow label="Language" htmlFor="set-ai-language">
              <select id="set-ai-language" value={get('ai.languageMode')} onChange={e => save('ai.languageMode', e.target.value)} style={selectStyle}>
                <option value="technical">Technical (kWh, kVAR, PF)</option>
                <option value="simple">Simple (cost, usage)</option>
              </select>
            </SettingRow>
            <SettingRow label="Proactive alerts" desc="The assistant speaks first on critical conditions">
              <Toggle label="Proactive alerts" value={get('ai.proactiveAlerts')} onChange={v => save('ai.proactiveAlerts', v)} />
            </SettingRow>
            <SettingRow label="Show source footer" desc="“Powered by Claude” / on-device note under the chat">
              <Toggle label="Show source footer" value={get('ai.showPoweredBy')} onChange={v => save('ai.showPoweredBy', v)} />
            </SettingRow>
            <SettingRow label="Clear chat history" desc={`${chatHistory.length} message${chatHistory.length === 1 ? '' : 's'} stored`}>
              {confirm === 'chat' ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => { clearChat(); setConfirm(null); toast.success('Chat cleared') }} style={ghostButtonStyle('#ff4444')}>Confirm</button>
                  <button onClick={() => setConfirm(null)} style={ghostButtonStyle('#a0b4c4')}>Cancel</button>
                </div>
              ) : (
                <button disabled={!chatHistory.length} onClick={() => setConfirm('chat')} style={{ ...ghostButtonStyle('#ff4444'), opacity: chatHistory.length ? 1 : 0.4 }}>Clear</button>
              )}
            </SettingRow>
          </Section>

          <Section title="VISUAL" icon="🎨">
            <SettingRow label="Bloom intensity" desc={`Glow on 3D scenes · ${Number(get('visual.bloomIntensity')).toFixed(1)}×`} htmlFor="set-bloom">
              <input id="set-bloom" type="range" min={0} max={3} step={0.1} value={get('visual.bloomIntensity')} onChange={e => saveSilent('visual.bloomIntensity', parseFloat(e.target.value))} style={{ width: 120, accentColor: '#00d4ff' }} />
            </SettingRow>
            <SettingRow label="Particle speed" desc={`Background particles · ${Number(get('visual.particleSpeed')).toFixed(1)}×`} htmlFor="set-particles">
              <input id="set-particles" type="range" min={0.1} max={3} step={0.1} value={get('visual.particleSpeed')} onChange={e => saveSilent('visual.particleSpeed', parseFloat(e.target.value))} style={{ width: 120, accentColor: '#00d4ff' }} />
            </SettingRow>
            <SettingRow label="Scanline CRT overlay">
              <Toggle label="Scanline CRT overlay" value={get('visual.scanlines')} onChange={v => save('visual.scanlines', v)} />
            </SettingRow>
            <SettingRow label="Reduced motion" desc="Stops ambient animation, transitions and auto-rotation">
              <Toggle label="Reduced motion" value={get('visual.reducedMotion')} onChange={v => save('visual.reducedMotion', v)} />
            </SettingRow>
          </Section>

          <Section title="DATA & EXPORT" icon="📁">
            <SettingRow label="Export format" htmlFor="set-export-format">
              <select id="set-export-format" value={get('export.format')} onChange={e => save('export.format', e.target.value)} style={selectStyle}>
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
              </select>
            </SettingRow>
            <SettingRow label="Date range" desc="Only alerts created in this window are exported" htmlFor="set-export-range">
              <select id="set-export-range" value={get('export.dateRange')} onChange={e => save('export.dateRange', parseInt(e.target.value, 10))} style={selectStyle}>
                {[1, 7, 30, 60].map(d => <option key={d} value={d}>{d === 1 ? 'Last 24 hours' : `Last ${d} days`}</option>)}
              </select>
            </SettingRow>
            <SettingRow label="Include anomalies">
              <Toggle label="Include anomalies in export" value={get('export.includeAnomalies')} onChange={v => save('export.includeAnomalies', v)} />
            </SettingRow>
            <SettingRow label="Report branding name" desc="Used in PDF report headers and export filenames" htmlFor="set-branding">
              <input id="set-branding" value={get('export.brandingName')} maxLength={32} onChange={e => saveSilent('export.brandingName', e.target.value)} onBlur={e => { if (!e.target.value.trim()) saveSilent('export.brandingName', 'GridPulse') }} style={{ ...selectStyle, width: 140 }} />
            </SettingRow>
            <SettingRow label="Export alerts now">
              <button onClick={() => { const n = exportData(); toast.success(`Exported ${n} alert${n === 1 ? '' : 's'}`) }} style={ghostButtonStyle('#00ffcc')}>⤓ {String(get('export.format')).toUpperCase()}</button>
            </SettingRow>
          </Section>

          <Section title="DEMO WORKSPACE" icon="🧪">
            <SettingRow label="Quick-start guide" desc="Walk through the four-step intro again">
              <button onClick={replayOnboarding} style={ghostButtonStyle('#00d4ff')}>Replay guide</button>
            </SettingRow>
            <SettingRow label="Reset demo data" desc="Restores default settings, alerts, notifications, chat and challenge progress">
              {confirm === 'reset' ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={resetDemo} style={ghostButtonStyle('#ff4444')}>Reset everything</button>
                  <button onClick={() => setConfirm(null)} style={ghostButtonStyle('#a0b4c4')}>Cancel</button>
                </div>
              ) : (
                <button onClick={() => setConfirm('reset')} style={ghostButtonStyle('#ffaa00')}>Reset…</button>
              )}
            </SettingRow>
          </Section>
        </div>
      </div>
    </div>
  )
}
