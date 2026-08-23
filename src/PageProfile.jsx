/**
 * GridPulse — Profile & Settings Page (Page 9)
 */
import { useState } from 'react'
import { useGridStore } from './store'
import { toast as globalToast } from './hooks/useToast'

function Toggle({ value, onChange }) {
  return (
    <div
      onClick={() => onChange(!value)}
      style={{
        width: 40, height: 22, borderRadius: 11,
        background: value ? '#00d4ff' : 'rgba(255,255,255,0.12)',
        border: `1px solid ${value ? '#00d4ff' : 'rgba(0,212,255,0.2)'}`,
        cursor: 'pointer', position: 'relative', transition: 'all 0.2s',
        flexShrink: 0,
      }}
    >
      <div style={{
        position: 'absolute', top: 2, left: value ? 20 : 2,
        width: 16, height: 16, borderRadius: '50%', background: '#fff',
        transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
      }} />
    </div>
  )
}

function SettingRow({ label, children, desc }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '11px 0', borderBottom: '1px solid rgba(0,212,255,0.06)',
    }}>
      <div>
        <div style={{ fontSize: 12, color: 'rgba(224,244,255,0.85)' }}>{label}</div>
        {desc && <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.4)', marginTop: 2 }}>{desc}</div>}
      </div>
      {children}
    </div>
  )
}

function Section({ title, icon, children }) {
  const [open, setOpen] = useState(true)
  return (
    <div style={{
      background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(0,212,255,0.12)',
      borderRadius: 8, marginBottom: 10, overflow: 'hidden',
    }}>
      <div onClick={() => setOpen(o => !o)} style={{
        padding: '12px 16px', display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', cursor: 'pointer',
        borderBottom: open ? '1px solid rgba(0,212,255,0.08)' : 'none',
      }}>
        <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, fontWeight: 700, color: '#00ffcc', letterSpacing: 1 }}>
          {icon} {title}
        </div>
        <span style={{ color: 'rgba(224,244,255,0.4)', fontSize: 14 }}>{open ? '▲' : '▼'}</span>
      </div>
      {open && <div style={{ padding: '4px 16px 12px' }}>{children}</div>}
    </div>
  )
}

function Toast({ msg }) {
  if (!msg) return null
  return (
    <div style={{
      position: 'fixed', bottom: 100, right: 100,
      background: 'rgba(0,255,136,0.15)', border: '1px solid rgba(0,255,136,0.4)',
      borderRadius: 8, padding: '10px 18px', color: '#00ff88',
      fontSize: 12, fontWeight: 600, zIndex: 9990,
      animation: 'slideInRight 0.3s ease, fadeOut 0.5s ease 2s forwards',
    }}>✓ {msg}</div>
  )
}

export default function PageProfile() {
  const settings = useGridStore(s => s.settings)
  const updateSettings = useGridStore(s => s.updateSettings)
  const clearChat = useGridStore(s => s.clearChat)
  const theme = useGridStore(s => s.theme)
  const toggleTheme = useGridStore(s => s.toggleTheme)
  const chatHistory = useGridStore(s => s.chatHistory)
  const [toast, setToast] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [profileName, setProfileName] = useState('Grid Administrator')

  function showToast(msg) { setToast(msg); setTimeout(() => setToast(''), 2500) }

  const s = (path) => {
    const parts = path.split('.')
    let obj = settings
    for (const p of parts) obj = obj?.[p]
    return obj
  }

  const u = (path, val) => { updateSettings(path, val); showToast('Settings saved'); globalToast.success('Settings saved') }

  const selectStyle = {
    background: 'rgba(0,212,255,0.08)', border: '1px solid rgba(0,212,255,0.2)',
    color: '#e0f4ff', fontSize: 11, padding: '4px 8px', borderRadius: 4, outline: 'none',
  }

  return (
    <div style={{ padding: 16 }}>
      <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 11, fontWeight: 700, letterSpacing: 2, color: '#00ffcc', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: 3, height: 14, background: '#00ffcc', borderRadius: 2, display: 'inline-block' }} />
        PROFILE & SETTINGS
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 16 }}>
        {/* Left: Profile Card */}
        <div style={{ position: 'sticky', top: 70, alignSelf: 'flex-start' }}>
          <div style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(0,212,255,0.2)', borderRadius: 10, padding: 20, textAlign: 'center' }}>
            {/* Avatar */}
            <div style={{
              width: 64, height: 64, borderRadius: '50%', margin: '0 auto 12px',
              background: 'linear-gradient(135deg, rgba(0,212,255,0.3), rgba(0,255,204,0.2))',
              border: '2px solid #00d4ff', display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: 'Orbitron, monospace', fontSize: 20, fontWeight: 900, color: '#00d4ff',
              boxShadow: '0 0 20px rgba(0,212,255,0.3)',
            }}>GA</div>

            {editMode ? (
              <input value={profileName} onChange={e => setProfileName(e.target.value)}
                style={{ ...selectStyle, textAlign: 'center', marginBottom: 6, width: '100%' }} />
            ) : (
              <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 12, fontWeight: 700, color: '#e0f4ff', marginBottom: 4 }}>{profileName}</div>
            )}

            <div style={{ fontSize: 9, padding: '2px 8px', borderRadius: 10, display: 'inline-block', background: 'rgba(0,212,255,0.15)', color: '#00d4ff', border: '1px solid rgba(0,212,255,0.3)', letterSpacing: 1, marginBottom: 8 }}>ADMIN</div>
            <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.5)', marginBottom: 4 }}>admin@gridpulse.com</div>
            <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.4)', marginBottom: 12 }}>Member since Jan 2025</div>

            <button onClick={() => { setEditMode(e => !e); if (editMode) showToast('Profile updated') }}
              style={{ background: 'rgba(0,212,255,0.12)', border: '1px solid rgba(0,212,255,0.3)', color: '#00d4ff', fontSize: 10, padding: '6px 14px', borderRadius: 4, cursor: 'pointer', width: '100%' }}>
              {editMode ? '✓ Save Profile' : '✎ Edit Profile'}
            </button>

            {/* Mini stats */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 14 }}>
              {[['Sessions', '47'], ['Reports', '12'], ['Alerts Resolved', '31'], ['Anomalies Flagged', '8']].map(([l, v]) => (
                <div key={l} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 6, padding: '8px 6px', textAlign: 'center' }}>
                  <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 13, fontWeight: 700, color: '#00d4ff' }}>{v}</div>
                  <div style={{ fontSize: 8, color: 'rgba(224,244,255,0.4)', marginTop: 1 }}>{l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Settings sections */}
        <div>
          <Section title="DASHBOARD PREFERENCES" icon="📊">
            <SettingRow label="Default page on login">
              <select value={s('defaultPage')} onChange={e => u('defaultPage', e.target.value)} style={selectStyle}>
                {['hero','city','analytics','heatmap','comparison','detail','efficiency','stress'].map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </SettingRow>
            <SettingRow label="Default zone filter">
              <select value={s('defaultZone')} onChange={e => u('defaultZone', e.target.value)} style={selectStyle}>
                {['all','North','South','East','West'].map(z => <option key={z} value={z}>{z}</option>)}
              </select>
            </SettingRow>
            <SettingRow label="Auto-rotate city view" desc="City 3D canvas auto-rotates on load">
              <Toggle value={s('autoRotateCity')} onChange={v => u('autoRotateCity', v)} />
            </SettingRow>
          </Section>

          <Section title="NOTIFICATIONS" icon="🔔">
            <SettingRow label="Enable notifications">
              <Toggle value={s('notifications.enabled')} onChange={v => u('notifications.enabled', v)} />
            </SettingRow>
            <SettingRow label="Critical alerts" desc="Voltage spikes, grid overload">
              <Toggle value={s('notifications.critical')} onChange={v => u('notifications.critical', v)} />
            </SettingRow>
            <SettingRow label="Warnings" desc="Overconsumption, bill thresholds">
              <Toggle value={s('notifications.warnings')} onChange={v => u('notifications.warnings', v)} />
            </SettingRow>
            <SettingRow label="Informational" desc="Efficiency tips, tariff changes">
              <Toggle value={s('notifications.info')} onChange={v => u('notifications.info', v)} />
            </SettingRow>
            <SettingRow label="Sound alerts" desc="200ms chime on critical (Web Audio)">
              <Toggle value={s('notifications.sound')} onChange={v => u('notifications.sound', v)} />
            </SettingRow>
          </Section>

          <Section title="AI ASSISTANT" icon="🤖">
            <SettingRow label="AI verbosity">
              <select value={s('ai.verbosity')} onChange={e => u('ai.verbosity', e.target.value)} style={selectStyle}>
                <option value="concise">Concise</option>
                <option value="detailed">Detailed</option>
              </select>
            </SettingRow>
            <SettingRow label="Language mode">
              <select value={s('ai.languageMode')} onChange={e => u('ai.languageMode', e.target.value)} style={selectStyle}>
                <option value="technical">Technical (kWh, kVAR, PF)</option>
                <option value="simple">Simple (cost, usage)</option>
              </select>
            </SettingRow>
            <SettingRow label="Proactive alerts" desc="AI speaks first on critical conditions">
              <Toggle value={s('ai.proactiveAlerts')} onChange={v => u('ai.proactiveAlerts', v)} />
            </SettingRow>
            <SettingRow label="Show 'Powered by Claude'" >
              <Toggle value={s('ai.showPoweredBy')} onChange={v => u('ai.showPoweredBy', v)} />
            </SettingRow>
            <SettingRow label="Clear chat history" desc={`${chatHistory.length} messages stored`}>
              {confirmClear ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => { clearChat(); setConfirmClear(false); showToast('Chat cleared') }}
                    style={{ background: 'rgba(255,68,68,0.2)', border: '1px solid #ff4444', color: '#ff4444', fontSize: 9, padding: '4px 10px', borderRadius: 4, cursor: 'pointer' }}>CONFIRM</button>
                  <button onClick={() => setConfirmClear(false)}
                    style={{ background: 'transparent', border: '1px solid rgba(224,244,255,0.2)', color: 'rgba(224,244,255,0.5)', fontSize: 9, padding: '4px 10px', borderRadius: 4, cursor: 'pointer' }}>Cancel</button>
                </div>
              ) : (
                <button onClick={() => setConfirmClear(true)}
                  style={{ background: 'rgba(255,68,68,0.1)', border: '1px solid rgba(255,68,68,0.3)', color: '#ff4444', fontSize: 9, padding: '4px 10px', borderRadius: 4, cursor: 'pointer' }}>Clear</button>
              )}
            </SettingRow>
          </Section>

          <Section title="VISUAL" icon="🎨">
            <SettingRow label="Theme">
              <button onClick={toggleTheme} style={{
                background: theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,102,204,0.15)',
                border: '1px solid rgba(0,212,255,0.3)', color: '#00d4ff', fontSize: 10,
                padding: '4px 12px', borderRadius: 4, cursor: 'pointer',
              }}>{theme === 'dark' ? '🌙 Dark' : '☀️ Light'}</button>
            </SettingRow>
            <SettingRow label="Bloom intensity" desc={`Current: ${s('visual.bloomIntensity')}`}>
              <input type="range" min={0.5} max={3} step={0.1}
                value={s('visual.bloomIntensity')}
                onChange={e => u('visual.bloomIntensity', parseFloat(e.target.value))}
                style={{ width: 100, accentColor: '#00d4ff' }} />
            </SettingRow>
            <SettingRow label="Particle speed" desc={`Current: ${s('visual.particleSpeed')}×`}>
              <input type="range" min={0.1} max={3} step={0.1}
                value={s('visual.particleSpeed')}
                onChange={e => u('visual.particleSpeed', parseFloat(e.target.value))}
                style={{ width: 100, accentColor: '#00d4ff' }} />
            </SettingRow>
            <SettingRow label="Scanline CRT overlay">
              <Toggle value={s('visual.scanlines')} onChange={v => u('visual.scanlines', v)} />
            </SettingRow>
            <SettingRow label="Reduced motion" desc="Disables all animations">
              <Toggle value={s('visual.reducedMotion')} onChange={v => u('visual.reducedMotion', v)} />
            </SettingRow>
          </Section>

          <Section title="DATA & EXPORT" icon="📁">
            <SettingRow label="Default export format">
              <select value={s('export.format')} onChange={e => u('export.format', e.target.value)} style={selectStyle}>
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
              </select>
            </SettingRow>
            <SettingRow label="Date range (days)">
              <select value={s('export.dateRange')} onChange={e => u('export.dateRange', parseInt(e.target.value))} style={selectStyle}>
                {[7, 30, 60].map(d => <option key={d} value={d}>{d} days</option>)}
              </select>
            </SettingRow>
            <SettingRow label="Include anomalies in export">
              <Toggle value={s('export.includeAnomalies')} onChange={v => u('export.includeAnomalies', v)} />
            </SettingRow>
            <SettingRow label="PDF report branding name">
              <input value={s('export.brandingName')} onChange={e => u('export.brandingName', e.target.value)}
                style={{ ...selectStyle, width: 120 }} />
            </SettingRow>
          </Section>

          <Section title="ACCOUNT" icon="👤">
            <SettingRow label="Session timeout">
              <select style={selectStyle}>
                <option>30 min</option><option>1 hour</option><option selected>4 hours</option><option>Never</option>
              </select>
            </SettingRow>
            <SettingRow label="Sign out of all devices">
              <button onClick={() => showToast('All sessions terminated')}
                style={{ background: 'rgba(255,170,0,0.1)', border: '1px solid rgba(255,170,0,0.3)', color: '#ffaa00', fontSize: 9, padding: '4px 10px', borderRadius: 4, cursor: 'pointer' }}>Sign Out All</button>
            </SettingRow>
            <SettingRow label="Delete account" desc="Permanently remove all data">
              <button onClick={() => showToast('Contact support to delete account')}
                style={{ background: 'rgba(255,68,68,0.08)', border: '1px solid rgba(255,68,68,0.2)', color: '#ff4444', fontSize: 9, padding: '4px 10px', borderRadius: 4, cursor: 'pointer' }}>Delete</button>
            </SettingRow>
          </Section>
        </div>
      </div>

      <Toast msg={toast} />
      <style>{`@keyframes slideInRight{from{transform:translateX(100%);opacity:0}to{transform:translateX(0);opacity:1}} @keyframes fadeOut{to{opacity:0}}`}</style>
    </div>
  )
}
