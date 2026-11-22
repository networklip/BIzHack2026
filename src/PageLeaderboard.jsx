/**
 * GridPulse V3 — Page 10: Gamified Efficiency Leaderboard
 * Metric-aware podium, live-nudged rankings, data-derived achievement badges.
 */
import { useState, useEffect, useMemo, useRef } from 'react'
import { useGridStore } from './store'
import { HOUSEHOLDS } from './data/households'
import { EMISSION_FACTOR } from './constants'
import { getHourly, getIstHour, profileShare, monthlyBill, effColor } from './utils/gridMath'
import { efficiencyBand } from './sim/status'
import { Chip } from './components/ui/Chip'

const WEEKLY_STATS = {
  'HH-01': { weeklyChange: 0, improved: 0 },
  'HH-02': { weeklyChange: -3, improved: -5 },
  'HH-03': { weeklyChange: -2, improved: -3 },
  'HH-04': { weeklyChange: -2, improved: -2 },
  'HH-05': { weeklyChange: 1, improved: 2 },
  'HH-06': { weeklyChange: -4, improved: -8 },
  'HH-07': { weeklyChange: 1, improved: 3 },
  'HH-08': { weeklyChange: 2, improved: 6 },
  'HH-09': { weeklyChange: 3, improved: 7 },
  'HH-10': { weeklyChange: -1, improved: -1 },
  'HH-11': { weeklyChange: 1, improved: 2 },
  'HH-12': { weeklyChange: 3, improved: 8 },
  'HH-13': { weeklyChange: -3, improved: -6 },
  'HH-14': { weeklyChange: 5, improved: 5 },
  'HH-15': { weeklyChange: -5, improved: -9 },
}

// One efficiency scale (src/sim/status.js); the leaderboard maps its bands to status chips.
function scoreToStatus(score) {
  return { good: 'active', fair: 'caution', poor: 'critical' }[efficiencyBand(score).key]
}

const HH = HOUSEHOLDS.map((h, idx) => {
  const stats = WEEKLY_STATS[h.id] || { weeklyChange: 0, improved: 0 }
  return {
    ...h,
    idx,
    weeklyChange: stats.weeklyChange,
    improved: stats.improved,
    saved: Number(Math.max(0, (h.effScore - 50) / 20).toFixed(1)),
    carbon: Number((h.avgKwh * EMISSION_FACTOR).toFixed(1)),
    status: scoreToStatus(h.effScore),
  }
})

// ── Badges — awarded from the data, so they never drift from the rankings ──
const byScore = [...HH].sort((a, b) => b.effScore - a.effScore)
const zoneLeaders = ['North', 'South', 'East', 'West'].map(z => HH.filter(h => h.zone === z).sort((a, b) => b.effScore - a.effScore)[0]?.id).filter(Boolean)
const steadiest = HH.map(h => {
  const vals = Array.from({ length: 24 }, (_, hr) => getHourly(h.idx, hr))
  const mean = vals.reduce((a, b) => a + b, 0) / 24
  return { id: h.id, cv: Math.sqrt(vals.reduce((a, v) => a + (v - mean) ** 2, 0) / 24) / mean }
}).sort((a, b) => a.cv - b.cv)[0]
const peakShifter = HH.filter(h => h.type === 'Residential').map(h => ({ id: h.id, share: profileShare(h.idx, 17, 22) })).sort((a, b) => a.share - b.share)[0]
const billBuster = HH.map(h => ({ id: h.id, rate: monthlyBill(h.idx) / (h.avgKwh * 24 * 30) })).sort((a, b) => a.rate - b.rate)[0]

const BADGES = [
  { id: 'efficiency_king', icon: '📉', name: 'Efficiency King', desc: 'Highest efficiency score overall', color: '#ffd700', awardedTo: [byScore[0].id] },
  { id: 'solar_champion', icon: '🌞', name: 'Solar Champion', desc: 'Most efficient solar household', color: '#ff9500', awardedTo: [byScore.find(h => h.solar)?.id].filter(Boolean) },
  { id: 'carbon_cutter', icon: '🌿', name: 'Carbon Cutter', desc: 'Lowest hourly CO₂ output', color: '#00cc44', awardedTo: [[...HH].sort((a, b) => a.carbon - b.carbon)[0].id] },
  { id: 'most_improved', icon: '🚀', name: 'Most Improved', desc: 'Biggest score gain this week', color: '#00d4ff', awardedTo: [[...HH].sort((a, b) => b.improved - a.improved)[0].id] },
  { id: 'peak_shifter', icon: '⚡', name: 'Peak Shifter', desc: 'Smallest share of use in the 17–22h peak', color: '#8855ff', awardedTo: [peakShifter.id] },
  { id: 'steady_eddie', icon: '🔋', name: 'Steady Eddie', desc: 'Least hour-to-hour variance', color: '#00bbcc', awardedTo: [steadiest.id] },
  { id: 'bill_buster', icon: '💰', name: 'Bill Buster', desc: 'Lowest effective ₹ per kWh', color: '#ffcc00', awardedTo: [billBuster.id] },
  { id: 'zone_leader', icon: '🏙️', name: 'Zone Leader', desc: 'Top efficiency in their zone', color: '#ff55aa', awardedTo: zoneLeaders },
  { id: 'night_owl', icon: '🕐', name: 'Night Owl', desc: 'Shift 30% of evening use past 22:00', color: '#4488ff', awardedTo: [] },
  { id: 'anomaly_free', icon: '🛡️', name: 'Anomaly Free', desc: 'Zero anomalies in 30 days', color: '#44ff88', awardedTo: [] },
].map(b => ({ ...b, earned: b.awardedTo.length > 0 }))

// Each metric: which column it ranks by, the direction, and how its value reads on the podium.
const METRICS = [
  { key: 'effScore', label: 'Efficiency Score', col: 'effScore', dir: -1, value: h => h.liveScore, unit: 'LIVE SCORE' },
  { key: 'saved', label: 'Most kWh Saved', col: 'saved', dir: -1, value: h => h.saved, unit: 'kWh/h SAVED' },
  { key: 'improved', label: 'Most Improved', col: 'improved', dir: -1, value: h => (h.improved > 0 ? `+${h.improved}` : h.improved), unit: 'PTS THIS WEEK' },
  { key: 'carbon', label: 'Lowest Carbon', col: 'carbon', dir: 1, value: h => h.carbon, unit: 'kg CO₂ / h' },
]

const TABLE_COLUMNS = [
  { key: 'rank', label: 'Rank' },
  { key: 'name', label: 'Household' },
  { key: 'type', label: 'Type' },
  { key: 'zone', label: 'Zone' },
  { key: 'effScore', label: 'Score' },
  { key: 'weeklyChange', label: 'Weekly Δ' },
  { key: 'carbon', label: 'Carbon (kg/h)' },
  { key: 'status', label: 'Status' },
]
const STATUS_ORDER = { active: 4, caution: 3, warning: 2, critical: 1 }
const STATUS_COLORS = { active: '#00ff88', caution: '#ffaa00', warning: '#ff8800', critical: '#ff4444' }

function sortRows(rows, col, dir) {
  const val = (h) => (col === 'rank' || col === 'effScore' ? h.liveScore : col === 'status' ? STATUS_ORDER[h.status] || 0 : h[col])
  return [...rows].sort((a, b) => {
    const av = val(a)
    const bv = val(b)
    if (typeof av === 'string') return av.toLowerCase().localeCompare(String(bv).toLowerCase()) * dir
    return ((av - bv) * dir) || (b.effScore - a.effScore)
  })
}

const scoreColor = s => effColor(s)

function PodiumBlock({ rank, household, animating, value, unit }) {
  const heights = { 1: 120, 2: 88, 3: 64 }
  const colors = { 1: '#ffd700', 2: '#c0c0c0', 3: '#cd7f32' }
  const medals = { 1: '🥇', 2: '🥈', 3: '🥉' }
  const h = heights[rank]
  const c = colors[rank]

  if (!household) return <div style={{ width: 140, flexShrink: 0 }} />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 140, flexShrink: 0 }}>
      {rank === 1 && <div aria-hidden="true" style={{ fontSize: 28, animation: 'crownBob 2s ease-in-out infinite', marginBottom: 4 }}>👑</div>}
      <div style={{ textAlign: 'center', marginBottom: 8, opacity: animating ? 0 : 1, transition: 'opacity 0.2s' }}>
        <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 11, fontWeight: 700, color: c, letterSpacing: 0.5 }}>{household.name}</div>
        <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 18, fontWeight: 900, color: c, textShadow: `0 0 16px ${c}88`, marginTop: 2 }}>{value}</div>
        <div style={{ fontSize: 9, color: 'rgba(224,244,255,0.5)', letterSpacing: 1 }}>{unit}</div>
      </div>
      <div style={{
        width: 110, height: animating ? 0 : h,
        background: `linear-gradient(180deg, ${c}33 0%, ${c}11 100%)`,
        border: `1px solid ${c}66`, borderBottom: 'none', borderRadius: '4px 4px 0 0',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 28, boxShadow: `0 0 20px ${c}33, inset 0 1px 0 ${c}44`,
        transition: animating ? 'height 0.2s ease-in' : 'height 0.6s cubic-bezier(0.22,1,0.36,1)',
        overflow: 'hidden',
      }}>
        <span aria-hidden="true" style={{ opacity: 0.8 }}>{medals[rank]}</span>
      </div>
      <div style={{ width: 120, height: 12, background: `${c}22`, border: `1px solid ${c}44`, borderRadius: '0 0 4px 4px', boxShadow: `0 0 12px ${c}22` }} />
    </div>
  )
}

export default function PageLeaderboard() {
  const liveReadings = useGridStore(s => s.liveReadings)
  const openHousehold = useGridStore(s => s.openHousehold)
  const [metric, setMetric] = useState('effScore')
  const [animating, setAnimating] = useState(false)
  const [sortCol, setSortCol] = useState('effScore')
  const [sortDir, setSortDir] = useState(-1)
  const [activeTab, setActiveTab] = useState('table')
  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)
  const prevRanks = useRef(null)
  const lastToastAt = useRef(0)

  // Live score: static efficiency nudged ±4 by how the latest meter reading compares
  // with the modelled load for this hour — so rank changes are real, not random.
  const rows = useMemo(() => {
    const hour = getIstHour()
    return HH.map(h => {
      const r = liveReadings?.[h.idx + 1]
      const latest = r?.length ? r[r.length - 1].kwh : null
      const expected = getHourly(h.idx, hour)
      const nudge = latest === null ? 0 : Math.max(-4, Math.min(4, Math.round(((expected - latest) / expected) * 10)))
      return { ...h, liveScore: Math.max(0, Math.min(100, h.effScore + nudge)), nudge }
    })
  }, [liveReadings])

  const metricDef = METRICS.find(m => m.key === metric) || METRICS[0]
  const sorted = useMemo(() => sortRows(rows, sortCol, sortDir), [rows, sortCol, sortDir])
  const ranked = useMemo(() => sortRows(rows, metricDef.col, metricDef.dir), [rows, metricDef])
  const top3 = [ranked[1], ranked[0], ranked[2]] // 2nd, 1st, 3rd for the visual layout
  const champion = byScore[0]
  const championBadges = BADGES.filter(b => b.awardedTo.includes(champion.id))

  function switchMetric(m) {
    const def = METRICS.find(x => x.key === m)
    setAnimating(true)
    setTimeout(() => {
      setMetric(m)
      setSortCol(def.col)
      setSortDir(def.dir)
      setAnimating(false)
    }, 250)
  }

  function handleSort(col) {
    if (sortCol === col) setSortDir(d => -d)
    else { setSortCol(col); setSortDir(['name', 'type', 'zone'].includes(col) ? 1 : -1) }
  }

  // Announce real top-5 rank changes on the live score (at most one toast per 10s).
  useEffect(() => {
    const byLive = sortRows(rows, 'effScore', -1)
    const ranks = Object.fromEntries(byLive.map((h, i) => [h.id, i + 1]))
    const prev = prevRanks.current
    prevRanks.current = ranks
    if (!prev || Date.now() - lastToastAt.current < 10000) return
    const mover = byLive.find(h => prev[h.id] !== ranks[h.id] && ranks[h.id] <= 5)
    if (!mover) return
    lastToastAt.current = Date.now()
    const up = ranks[mover.id] < prev[mover.id]
    setToast(`${up ? '🚀' : '🔻'} ${mover.name} moved ${up ? 'up' : 'down'} to #${ranks[mover.id]} · live score ${mover.liveScore}`)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 3500)
  }, [rows])
  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const confetti = useMemo(() => Array.from({ length: 30 }, (_, i) => ({
    left: 45 + Math.sin(i * 137.5) * 15,
    top: -(((i * 53) % 100) / 100) * 20,
    color: ['#ffd700', '#00d4ff', '#ff55aa', '#00ff88', '#ff4444'][i % 5],
    round: i % 3 === 0,
    duration: 2 + (i % 3) * 0.5,
    delay: (i * 0.12) % 2,
  })), [])

  const tabBtn = (active) => ({
    padding: '7px 16px', borderRadius: 4, cursor: 'pointer', minHeight: 30,
    fontFamily: 'Orbitron,monospace', fontSize: 9, fontWeight: 700, letterSpacing: 1,
    background: active ? 'rgba(255,215,0,0.12)' : 'rgba(0,0,0,0.2)',
    border: `1px solid ${active ? '#ffd700' : 'rgba(255,215,0,0.15)'}`,
    color: active ? '#ffd700' : 'rgba(224,244,255,0.55)',
  })

  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <h1 style={{ fontFamily: 'Orbitron,monospace', fontSize: 18, fontWeight: 900, color: '#ffd700', letterSpacing: 2, margin: 0 }}>🏆 EFFICIENCY LEADERBOARD</h1>
        <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.5)', letterSpacing: 1 }}>GAMIFIED · LIVE RANKINGS · {HH.length} HOUSEHOLDS</div>
      </div>

      {toast && (
        <div role="status" aria-live="polite" style={{ position: 'fixed', top: 72, right: 20, zIndex: 999, background: 'rgba(30,24,0,0.92)', border: '1px solid #ffd700', borderRadius: 8, padding: '10px 16px', fontSize: 12, color: '#ffd700', fontWeight: 600, backdropFilter: 'blur(10px)', animation: 'slideInRight 0.3s ease', maxWidth: 'calc(100vw - 40px)' }}>
          {toast}
        </div>
      )}

      <div role="group" aria-label="Ranking metric" style={{ display: 'flex', gap: 6, marginBottom: 20, flexWrap: 'wrap' }}>
        {METRICS.map(m => <Chip key={m.key} size="md" color="#ffd700" active={metric === m.key} onClick={() => switchMetric(m.key)}>{m.label}</Chip>)}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', padding: '20px 0 0', marginBottom: 24, position: 'relative', overflowX: 'auto', overflowY: 'hidden' }} aria-label={`Top three by ${metricDef.label}`}>
        {!animating && confetti.map((c, i) => (
          <div key={i} aria-hidden="true" style={{ position: 'absolute', left: `${c.left}%`, top: `${c.top}%`, width: 6, height: 6, background: c.color, borderRadius: c.round ? '50%' : 0, animation: `confettiFall ${c.duration}s linear ${c.delay}s infinite`, opacity: 0.8 }} />
        ))}
        {[[2, top3[0]], [1, top3[1]], [3, top3[2]]].map(([rank, h]) => (
          <PodiumBlock key={rank} rank={rank} household={h} animating={animating} value={h ? metricDef.value(h) : ''} unit={metricDef.unit} />
        ))}
      </div>

      <div role="tablist" style={{ display: 'flex', gap: 4, marginBottom: 16 }}>
        {[{ key: 'table', label: '📊 Rankings' }, { key: 'badges', label: `🏅 Achievements (${BADGES.filter(b => b.earned).length}/${BADGES.length})` }].map(t => (
          <button key={t.key} role="tab" aria-selected={activeTab === t.key} onClick={() => setActiveTab(t.key)} style={tabBtn(activeTab === t.key)}>{t.label}</button>
        ))}
      </div>

      {activeTab === 'table' && (
        <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,215,0,0.15)', borderRadius: 8, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
              <caption className="sr-only">Household rankings — click a row to open its detail</caption>
              <thead>
                <tr style={{ background: 'rgba(255,215,0,0.06)', borderBottom: '1px solid rgba(255,215,0,0.15)' }}>
                  {TABLE_COLUMNS.map((col) => (
                    <th key={col.key} scope="col" aria-sort={sortCol === col.key ? (sortDir === 1 ? 'ascending' : 'descending') : 'none'} style={{ padding: '10px 14px', textAlign: 'left' }}>
                      <button onClick={() => handleSort(col.key)} style={{ background: 'none', border: 'none', padding: 0, fontSize: 9, fontWeight: 700, color: '#ffd700', letterSpacing: 1.5, textTransform: 'uppercase', cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'Orbitron,monospace' }}>
                        {col.label} {sortCol === col.key ? (sortDir === -1 ? '▼' : '▲') : ''}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map((hh, i) => {
                  const rank = i + 1
                  const sc = scoreColor(hh.liveScore)
                  const sc2 = STATUS_COLORS[hh.status] || '#00ff88'
                  return (
                    <tr key={hh.id} className="gp-row" onClick={() => openHousehold(hh.idx)} style={{ borderBottom: '1px solid rgba(255,215,0,0.05)', cursor: 'pointer' }}>
                      <td style={{ padding: '9px 14px', fontFamily: 'Orbitron,monospace', fontSize: 14, fontWeight: 900 }}>
                        {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : <span style={{ color: 'rgba(224,244,255,0.5)' }}>{rank}</span>}
                      </td>
                      <td style={{ padding: '9px 14px', fontSize: 12, fontWeight: 500, color: 'rgba(224,244,255,0.9)' }}>
                        <button onClick={(e) => { e.stopPropagation(); openHousehold(hh.idx) }} style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', font: 'inherit', cursor: 'pointer', textAlign: 'left' }} aria-label={`Open ${hh.id} ${hh.name}`}>
                          {hh.name}
                        </button>
                        {hh.solar && <span title="Rooftop solar" style={{ marginLeft: 6, fontSize: 10 }}>☀️</span>}
                      </td>
                      <td style={{ padding: '9px 14px', fontSize: 11, color: 'rgba(224,244,255,0.6)' }}>{hh.type}</td>
                      <td style={{ padding: '9px 14px', fontSize: 11, color: 'rgba(224,244,255,0.6)' }}>{hh.zone}</td>
                      <td style={{ padding: '9px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <svg width={36} height={36} viewBox="0 0 36 36" aria-hidden="true">
                            <circle cx={18} cy={18} r={14} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={3} />
                            <circle cx={18} cy={18} r={14} fill="none" stroke={sc} strokeWidth={3} strokeDasharray={`${(hh.liveScore / 100) * 88} 88`} strokeLinecap="round" transform="rotate(-90 18 18)" style={{ filter: `drop-shadow(0 0 3px ${sc})`, transition: 'stroke-dasharray 0.6s ease' }} />
                            <text x={18} y={22} textAnchor="middle" fontSize={9} fill={sc} fontFamily="Orbitron,monospace" fontWeight="700">{hh.liveScore}</text>
                          </svg>
                          {hh.nudge !== 0 && <span title="Live adjustment from the latest meter reading" style={{ fontSize: 10, color: hh.nudge > 0 ? '#00ff88' : '#ff6666' }}>{hh.nudge > 0 ? `+${hh.nudge}` : hh.nudge}</span>}
                        </div>
                      </td>
                      <td style={{ padding: '9px 14px', fontFamily: 'Orbitron,monospace', fontSize: 11, fontWeight: 700, color: hh.weeklyChange > 0 ? '#00ff88' : hh.weeklyChange < 0 ? '#ff6666' : 'rgba(224,244,255,0.5)' }}>
                        {hh.weeklyChange > 0 ? `+${hh.weeklyChange} ▲` : hh.weeklyChange < 0 ? `${hh.weeklyChange} ▼` : '—'}
                      </td>
                      <td style={{ padding: '9px 14px', fontFamily: 'Orbitron,monospace', fontSize: 11, color: hh.carbon < 3 ? '#00ff88' : hh.carbon < 7 ? '#ffaa00' : '#ff6666' }}>{hh.carbon.toFixed(1)}</td>
                      <td style={{ padding: '9px 14px' }}>
                        <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 3, fontSize: 9, fontWeight: 700, letterSpacing: 1, fontFamily: 'Orbitron,monospace', color: sc2, background: `${sc2}18`, border: `1px solid ${sc2}44` }}>{hh.status.toUpperCase()}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'badges' && (
        <div>
          <div style={{ background: 'linear-gradient(135deg, rgba(255,215,0,0.12), rgba(255,170,0,0.06))', border: '1px solid rgba(255,215,0,0.4)', borderRadius: 8, padding: 20, marginBottom: 20, position: 'relative', overflow: 'hidden', animation: 'goldShimmer 3s ease-in-out infinite' }}>
            <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 9, letterSpacing: 2, color: '#ffd700', marginBottom: 8 }}>⭐ THIS WEEK'S CHAMPION</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <div aria-hidden="true" style={{ fontSize: 48, filter: 'drop-shadow(0 0 12px rgba(255,215,0,0.6))' }}>👑</div>
              <div>
                <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 20, fontWeight: 900, color: '#ffd700', textShadow: '0 0 20px rgba(255,215,0,0.5)' }}>{champion.name}</div>
                <div style={{ fontSize: 12, color: 'rgba(224,244,255,0.7)', marginTop: 4 }}>
                  Efficiency score <strong style={{ color: '#00ff88' }}>{champion.effScore}</strong> · {champion.zone} zone · {champion.city} · Solar {champion.solar ? '✓' : '✗'}
                </div>
                <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.55)', marginTop: 2 }}>
                  {championBadges.length} badge{championBadges.length === 1 ? '' : 's'} earned ({championBadges.map(b => b.name).join(', ')}) · {(champion.avgKwh * 24 * EMISSION_FACTOR).toFixed(1)} kg CO₂/day
                </div>
              </div>
              <button onClick={() => openHousehold(champion.idx)} style={{ marginLeft: 'auto', background: 'rgba(255,215,0,0.12)', border: '1px solid #ffd700', color: '#ffd700', fontSize: 10, fontWeight: 700, padding: '7px 12px', borderRadius: 4, cursor: 'pointer' }}>View household →</button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
            {BADGES.map(badge => (
              <div key={badge.id} style={{ background: badge.earned ? `${badge.color}0d` : 'rgba(0,0,0,0.25)', border: `1px solid ${badge.earned ? badge.color + '55' : 'rgba(255,255,255,0.08)'}`, borderRadius: 8, padding: 16, textAlign: 'center', opacity: badge.earned ? 1 : 0.55, position: 'relative', overflow: 'hidden', boxShadow: badge.earned ? `0 0 16px ${badge.color}22` : 'none' }}>
                {!badge.earned && <div aria-label="Locked" style={{ position: 'absolute', top: 8, right: 8, fontSize: 12, opacity: 0.6 }}>🔒</div>}
                <div aria-hidden="true" style={{ fontSize: 32, marginBottom: 8, filter: badge.earned ? `drop-shadow(0 0 8px ${badge.color}88)` : 'grayscale(1)' }}>{badge.icon}</div>
                <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 10, fontWeight: 700, color: badge.earned ? badge.color : 'rgba(224,244,255,0.5)', marginBottom: 4 }}>{badge.name}</div>
                <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.55)', lineHeight: 1.4, marginBottom: 8 }}>{badge.desc}</div>
                <div style={{ fontSize: 10, color: badge.earned ? badge.color : 'rgba(224,244,255,0.45)', fontWeight: 600 }}>
                  {badge.earned ? `Awarded to: ${badge.awardedTo.map(id => HH.find(h => h.id === id)?.name || id).join(', ')}` : 'Not yet earned — open challenge'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <style>{`
        @keyframes crownBob { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-5px)} }
        @keyframes confettiFall { 0%{transform:translateY(-20px) rotate(0deg);opacity:1} 100%{transform:translateY(300px) rotate(360deg);opacity:0} }
        @keyframes goldShimmer { 0%,100%{box-shadow:0 0 20px rgba(255,215,0,0.1)} 50%{box-shadow:0 0 40px rgba(255,215,0,0.25)} }
      `}</style>
    </div>
  )
}
