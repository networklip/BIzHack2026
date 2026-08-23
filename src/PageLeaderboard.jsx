/**
 * GridPulse V3 — Page 10: Gamified Efficiency Leaderboard
 * 3D podium, ranked table, achievement badges, live rank updates
 */
import { useState, useEffect, useRef } from 'react'
import { useGridStore } from './store'
import { HOUSEHOLDS } from './data/households'

const WEEKLY_STATS = {
  'HH-01': { weeklyChange: 0,  improved: 0 },
  'HH-02': { weeklyChange: -3, improved: -5 },
  'HH-03': { weeklyChange: -2, improved: -3 },
  'HH-04': { weeklyChange: -2, improved: -2 },
  'HH-05': { weeklyChange: 1,  improved: 2 },
  'HH-06': { weeklyChange: -4, improved: -8 },
  'HH-07': { weeklyChange: 1,  improved: 3 },
  'HH-08': { weeklyChange: 2,  improved: 6 },
  'HH-09': { weeklyChange: 3,  improved: 7 },
  'HH-10': { weeklyChange: -1, improved: -1 },
  'HH-11': { weeklyChange: 1,  improved: 2 },
  'HH-12': { weeklyChange: 3,  improved: 8 },
  'HH-13': { weeklyChange: -3, improved: -6 },
  'HH-14': { weeklyChange: 5,  improved: 5 },
  'HH-15': { weeklyChange: -5, improved: -9 },
}

function scoreToStatus(score) {
  if (score < 40) return 'critical'
  if (score < 55) return 'warning'
  if (score < 65) return 'caution'
  return 'active'
}

const HH = [...HOUSEHOLDS]
  .map((h) => {
    const stats = WEEKLY_STATS[h.id] || { weeklyChange: 0, improved: 0 }
    const estimatedCarbon = Number((h.avgKwh * 0.82).toFixed(1))
    return {
      ...h,
      weeklyChange: stats.weeklyChange,
      improved: stats.improved,
      saved: Number(Math.max(0, (h.effScore - 50) / 20).toFixed(1)),
      carbon: estimatedCarbon,
      status: scoreToStatus(h.effScore),
    }
  })
  .sort((a, b) => b.effScore - a.effScore)

const BADGES = [
  { id:'efficiency_king', icon:'📉', name:'Efficiency King',   desc:'Highest efficiency score overall',    color:'#ffd700', awardedTo:'HH-12', earned:true  },
  { id:'solar_champion',  icon:'🌞', name:'Solar Champion',    desc:'Highest solar generation ratio',      color:'#ff9500', awardedTo:'HH-07', earned:true  },
  { id:'carbon_cutter',   icon:'🌿', name:'Carbon Cutter',     desc:'Lowest CO₂ output in zone',           color:'#00cc44', awardedTo:'HH-12', earned:true  },
  { id:'most_improved',   icon:'🚀', name:'Most Improved',     desc:'Biggest score improvement this week', color:'#00d4ff', awardedTo:'HH-14', earned:true  },
  { id:'peak_shifter',    icon:'⚡', name:'Peak Shifter',      desc:'>20% load shifted to off-peak',       color:'#8855ff', awardedTo:'HH-04', earned:true  },
  { id:'steady_eddie',    icon:'🔋', name:'Steady Eddie',      desc:'Least consumption variance',          color:'#00bbcc', awardedTo:'HH-01', earned:true  },
  { id:'night_owl',       icon:'🕐', name:'Night Owl',         desc:'Successfully shifted evening usage',  color:'#4488ff', awardedTo:'HH-10', earned:false },
  { id:'anomaly_free',    icon:'🛡️', name:'Anomaly Free',      desc:'Zero anomalies in past 30 days',      color:'#44ff88', awardedTo:'HH-07', earned:true  },
  { id:'bill_buster',     icon:'💰', name:'Bill Buster',       desc:'Lowest bill relative to size',        color:'#ffcc00', awardedTo:'HH-14', earned:false },
  { id:'zone_leader',     icon:'🏙️', name:'Zone Leader',       desc:'Top efficiency in their zone',        color:'#ff55aa', awardedTo:'HH-12', earned:true  },
]

const METRICS = [
  { key: 'effScore',     label: 'Efficiency Score' },
  { key: 'saved',        label: 'Most kWh Saved'   },
  { key: 'improved',     label: 'Most Improved'    },
  { key: 'carbonInv',    label: 'Lowest Carbon'    },
]

const TABLE_COLUMNS = [
  { key: 'rank',         label: 'Rank' },
  { key: 'name',         label: 'Household' },
  { key: 'type',         label: 'Type' },
  { key: 'zone',         label: 'Zone' },
  { key: 'effScore',     label: 'Score' },
  { key: 'weeklyChange', label: 'Weekly Δ' },
  { key: 'carbon',       label: 'Carbon (kg)' },
  { key: 'status',       label: 'Status' },
]

function PodiumBlock({ rank, household, animating }) {
  const heights = { 1: 120, 2: 88, 3: 64 }
  const colors = { 1: '#ffd700', 2: '#c0c0c0', 3: '#cd7f32' }
  const medals = { 1: '🥇', 2: '🥈', 3: '🥉' }
  const h = heights[rank]
  const c = colors[rank]
  const [displayScore, setDisplayScore] = useState(0)

  useEffect(() => {
    if (animating) { setDisplayScore(0); return }
    let start = 0
    const target = household?.effScore || 0
    const step = target / 40
    const timer = setInterval(() => {
      start = Math.min(start + step, target)
      setDisplayScore(Math.round(start))
      if (start >= target) clearInterval(timer)
    }, 30)
    return () => clearInterval(timer)
  }, [household, animating])

  if (!household) return <div style={{ width: 140 }} />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 140 }}>
      {/* Crown for 1st */}
      {rank === 1 && (
        <div style={{ fontSize: 28, animation: 'crownBob 2s ease-in-out infinite', marginBottom: 4 }}>👑</div>
      )}
      {/* Household info */}
      <div style={{ textAlign: 'center', marginBottom: 8 }}>
        <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 11, fontWeight: 700, color: c, letterSpacing: 0.5 }}>
          {household.name}
        </div>
        <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 18, fontWeight: 900, color: c, textShadow: `0 0 16px ${c}88`, marginTop: 2 }}>
          {displayScore}
        </div>
        <div style={{ fontSize: 8, color: 'rgba(224,244,255,0.4)', letterSpacing: 1 }}>SCORE</div>
      </div>

      {/* Podium block */}
      <div style={{
        width: 110, height: animating ? 0 : h,
        background: `linear-gradient(180deg, ${c}33 0%, ${c}11 100%)`,
        border: `1px solid ${c}66`,
        borderBottom: 'none',
        borderRadius: '4px 4px 0 0',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 28, boxShadow: `0 0 20px ${c}33, inset 0 1px 0 ${c}44`,
        transition: animating ? 'height 0.2s ease-in' : 'height 0.6s cubic-bezier(0.34,1.56,0.64,1)',
        overflow: 'hidden',
      }}>
        <span style={{ opacity: 0.8 }}>{medals[rank]}</span>
      </div>

      {/* Base plate */}
      <div style={{
        width: 120, height: 12, background: `${c}22`, border: `1px solid ${c}44`,
        borderRadius: '0 0 4px 4px', boxShadow: `0 0 12px ${c}22`,
      }} />
    </div>
  )
}

export default function PageLeaderboard() {
  const liveReadings = useGridStore(s => s.liveReadings)
  const [metric, setMetric] = useState('effScore')
  const [animating, setAnimating] = useState(false)
  const [sortCol, setSortCol] = useState('effScore')
  const [sortDir, setSortDir] = useState(-1)
  const [activeTab, setActiveTab] = useState('table') // table | badges
  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)

  // Compute sorted data
  const sorted = [...HH].sort((a, b) => {
    const statusOrder = { active: 4, caution: 3, warning: 2, critical: 1 }
    let av
    let bv

    switch (sortCol) {
      case 'rank':
      case 'effScore':
        av = a.effScore
        bv = b.effScore
        break
      case 'weeklyChange':
        av = a.weeklyChange
        bv = b.weeklyChange
        break
      case 'carbon':
        av = a.carbon
        bv = b.carbon
        break
      case 'name':
      case 'type':
      case 'zone':
        av = String(a[sortCol]).toLowerCase()
        bv = String(b[sortCol]).toLowerCase()
        break
      case 'status':
        av = statusOrder[a.status] || 0
        bv = statusOrder[b.status] || 0
        break
      case 'saved':
      case 'improved':
        av = a[sortCol]
        bv = b[sortCol]
        break
      default:
        av = a.effScore
        bv = b.effScore
    }

    if (typeof av === 'string' || typeof bv === 'string') {
      return av.localeCompare(bv) * sortDir
    }

    return (av - bv) * sortDir
  })

  const top3 = (() => {
    const byEff = [...HH].sort((a, b) => b.effScore - a.effScore)
    return [byEff[1], byEff[0], byEff[2]] // 2nd, 1st, 3rd for visual podium layout
  })()

  function switchMetric(m) {
    setAnimating(true)
    setTimeout(() => {
      setMetric(m)
      setSortDir(-1)
      setSortCol(m === 'carbonInv' ? 'carbon' : m)
      setAnimating(false)
    }, 300)
  }

  function handleSort(col) {
    if (sortCol === col) setSortDir(d => -d)
    else { setSortCol(col); setSortDir(-1) }
  }

  // Simulate live rank updates
  useEffect(() => {
    if (!liveReadings) return
    const timer = setInterval(() => {
      const hh = sorted[Math.floor(Math.random() * 5) + 1]
      if (!hh) return
      const dir = Math.random() > 0.5 ? 'up' : 'down'
      const newRank = sorted.findIndex(h => h.id === hh.id) + (dir === 'up' ? 0 : 2)
      if (newRank <= 0 || newRank > sorted.length) return
      setToast(`🏆 ${hh.name} moved ${dir === 'up' ? 'up to' : 'down to'} rank ${newRank}!`)
      clearTimeout(toastTimer.current)
      toastTimer.current = setTimeout(() => setToast(null), 3500)
    }, 12000)
    return () => clearInterval(timer)
  }, [liveReadings])

  const scoreColor = s => s >= 80 ? '#00ff88' : s >= 60 ? '#00d4ff' : s >= 40 ? '#ffaa00' : '#ff4444'
  const champion = HH.find(h => h.id === 'HH-12')

  return (
    <div style={{ padding: 16, minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 18, fontWeight: 900, color: '#ffd700', letterSpacing: 2 }}>
          🏆 EFFICIENCY LEADERBOARD
        </div>
        <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.4)', letterSpacing: 1 }}>GAMIFIED · LIVE RANKINGS · 15 HOUSEHOLDS</div>
      </div>

      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', top: 72, right: 20, zIndex: 999,
          background: 'rgba(255,215,0,0.15)', border: '1px solid #ffd700',
          borderRadius: 8, padding: '10px 16px', fontSize: 12, color: '#ffd700',
          fontWeight: 600, backdropFilter: 'blur(10px)', animation: 'slideInRight 0.3s ease',
        }}>
          {toast}
        </div>
      )}

      {/* Metric Selector */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 20, flexWrap: 'wrap' }}>
        {METRICS.map(m => (
          <button
            key={m.key}
            onClick={() => switchMetric(m.key)}
            style={{
              padding: '6px 14px', borderRadius: 4, cursor: 'pointer',
              fontFamily: 'Orbitron,monospace', fontSize: 9, fontWeight: 700, letterSpacing: 1,
              background: metric === m.key ? 'rgba(255,215,0,0.15)' : 'rgba(0,0,0,0.3)',
              border: `1px solid ${metric === m.key ? '#ffd700' : 'rgba(255,215,0,0.2)'}`,
              color: metric === m.key ? '#ffd700' : 'rgba(224,244,255,0.5)',
              transition: 'all 0.2s',
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Podium */}
      <div style={{
        display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 0,
        padding: '20px 0 0', marginBottom: 24, position: 'relative', overflow: 'hidden',
      }}>
        {/* Confetti for 1st */}
        {!animating && Array.from({ length: 30 }).map((_, i) => (
          <div key={i} style={{
            position: 'absolute',
            left: `${45 + (Math.sin(i * 137.5) * 15)}%`,
            top: `-${Math.random() * 20}%`,
            width: 6, height: 6,
            background: ['#ffd700', '#00d4ff', '#ff55aa', '#00ff88', '#ff4444'][i % 5],
            borderRadius: i % 3 === 0 ? '50%' : 0,
            animation: `confettiFall ${2 + (i % 3) * 0.5}s linear ${(i * 0.12) % 2}s infinite`,
            opacity: 0.8,
          }} />
        ))}
        <PodiumBlock rank={2} household={top3[0]} animating={animating} />
        <PodiumBlock rank={1} household={top3[1]} animating={animating} />
        <PodiumBlock rank={3} household={top3[2]} animating={animating} />
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 16 }}>
        {[{ key: 'table', label: '📊 Rankings' }, { key: 'badges', label: '🏅 Achievements' }].map(t => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            style={{
              padding: '7px 16px', borderRadius: 4, cursor: 'pointer',
              fontFamily: 'Orbitron,monospace', fontSize: 9, fontWeight: 700, letterSpacing: 1,
              background: activeTab === t.key ? 'rgba(255,215,0,0.12)' : 'rgba(0,0,0,0.2)',
              border: `1px solid ${activeTab === t.key ? '#ffd700' : 'rgba(255,215,0,0.15)'}`,
              color: activeTab === t.key ? '#ffd700' : 'rgba(224,244,255,0.4)',
              transition: 'all 0.2s',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Rankings Table */}
      {activeTab === 'table' && (
        <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,215,0,0.15)', borderRadius: 10, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'rgba(255,215,0,0.06)', borderBottom: '1px solid rgba(255,215,0,0.15)' }}>
                  {TABLE_COLUMNS.map((col) => (
                    <th
                      key={col.key}
                      onClick={() => handleSort(col.key)}
                      style={{
                        padding: '10px 14px', textAlign: 'left', fontSize: 8, fontWeight: 700,
                        color: '#ffd700', letterSpacing: 1.5, textTransform: 'uppercase',
                        cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap',
                        fontFamily: 'Orbitron,monospace',
                      }}
                    >
                      {col.label} {sortCol === col.key ? (sortDir === -1 ? '▼' : '▲') : ''}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map((hh, i) => {
                  const rank = i + 1
                  const sc = scoreColor(hh.effScore)
                  const statusColors = { active: '#00ff88', caution: '#ffaa00', warning: '#ff8800', critical: '#ff4444' }
                  const sc2 = statusColors[hh.status] || '#00ff88'
                  return (
                    <tr
                      key={hh.id}
                      style={{
                        borderBottom: '1px solid rgba(255,215,0,0.05)',
                        transition: 'background 0.2s, box-shadow 0.2s',
                        cursor: 'pointer',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,215,0,0.04)'; e.currentTarget.style.boxShadow = '0 0 0 1px rgba(255,215,0,0.15) inset' }}
                      onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.boxShadow = 'none' }}
                    >
                      <td style={{ padding: '9px 14px', fontFamily: 'Orbitron,monospace', fontSize: 14, fontWeight: 900 }}>
                        {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : <span style={{ color: 'rgba(224,244,255,0.4)' }}>{rank}</span>}
                      </td>
                      <td style={{ padding: '9px 14px', fontSize: 12, fontWeight: 500, color: 'rgba(224,244,255,0.9)' }}>
                        {hh.name}
                        {hh.solar && <span style={{ marginLeft: 6, fontSize: 10, color: '#ffcc00' }}>☀️</span>}
                      </td>
                      <td style={{ padding: '9px 14px', fontSize: 10, color: 'rgba(224,244,255,0.5)' }}>{hh.type}</td>
                      <td style={{ padding: '9px 14px', fontSize: 10, color: 'rgba(224,244,255,0.5)' }}>{hh.zone}</td>
                      <td style={{ padding: '9px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {/* Mini arc gauge */}
                          <svg width={36} height={36} viewBox="0 0 36 36">
                            <circle cx={18} cy={18} r={14} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={3} />
                            <circle cx={18} cy={18} r={14} fill="none" stroke={sc} strokeWidth={3}
                              strokeDasharray={`${(hh.effScore / 100) * 88} 88`}
                              strokeLinecap="round" transform="rotate(-90 18 18)"
                              style={{ filter: `drop-shadow(0 0 3px ${sc})` }}
                            />
                            <text x={18} y={22} textAnchor="middle" fontSize={8} fill={sc} fontFamily="Orbitron,monospace" fontWeight="700">{hh.effScore}</text>
                          </svg>
                        </div>
                      </td>
                      <td style={{ padding: '9px 14px', fontFamily: 'Orbitron,monospace', fontSize: 11, fontWeight: 700, color: hh.weeklyChange > 0 ? '#00ff88' : hh.weeklyChange < 0 ? '#ff4444' : 'rgba(224,244,255,0.4)' }}>
                        {hh.weeklyChange > 0 ? `+${hh.weeklyChange} ▲` : hh.weeklyChange < 0 ? `${hh.weeklyChange} ▼` : '— '}
                      </td>
                      <td style={{ padding: '9px 14px', fontFamily: 'Orbitron,monospace', fontSize: 11, color: hh.carbon < 3 ? '#00ff88' : hh.carbon < 7 ? '#ffaa00' : '#ff4444' }}>
                        {hh.carbon.toFixed(1)}
                      </td>
                      <td style={{ padding: '9px 14px' }}>
                        <span style={{
                          display: 'inline-block', padding: '2px 8px', borderRadius: 3,
                          fontSize: 8, fontWeight: 700, letterSpacing: 1, fontFamily: 'Orbitron,monospace',
                          color: sc2, background: `${sc2}18`, border: `1px solid ${sc2}44`,
                        }}>
                          {hh.status.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Badges */}
      {activeTab === 'badges' && (
        <div>
          {/* Champion hero */}
          <div style={{
            background: 'linear-gradient(135deg, rgba(255,215,0,0.12), rgba(255,170,0,0.06))',
            border: '1px solid rgba(255,215,0,0.4)', borderRadius: 12, padding: 20, marginBottom: 20,
            position: 'relative', overflow: 'hidden',
            animation: 'goldShimmer 3s ease-in-out infinite',
          }}>
            <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 9, letterSpacing: 2, color: '#ffd700', marginBottom: 8 }}>
              ⭐ THIS WEEK'S CHAMPION
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ fontSize: 48, filter: 'drop-shadow(0 0 12px rgba(255,215,0,0.6))' }}>👑</div>
              <div>
                <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 20, fontWeight: 900, color: '#ffd700', textShadow: '0 0 20px rgba(255,215,0,0.5)' }}>
                  {champion?.name}
                </div>
                <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.6)', marginTop: 4 }}>
                  Efficiency Score: <strong style={{ color: '#00ff88' }}>91</strong> · Zone: West · Solar: ✗ · Rank: #1
                </div>
                <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.4)', marginTop: 2 }}>
                  4 badges earned · Carbon: 1.8 kg/day · Perfect consistency streak: 12 days
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
            {BADGES.map(badge => (
              <div
                key={badge.id}
                style={{
                  background: badge.earned ? `${badge.color}0d` : 'rgba(0,0,0,0.25)',
                  border: `1px solid ${badge.earned ? badge.color + '55' : 'rgba(255,255,255,0.08)'}`,
                  borderRadius: 10, padding: 16, textAlign: 'center',
                  opacity: badge.earned ? 1 : 0.4,
                  position: 'relative', overflow: 'hidden',
                  boxShadow: badge.earned ? `0 0 16px ${badge.color}22` : 'none',
                  transition: 'transform 0.2s, box-shadow 0.2s',
                  cursor: 'pointer',
                }}
                onMouseEnter={e => { if (badge.earned) { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 4px 20px ${badge.color}33` }}}
                onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = badge.earned ? `0 0 16px ${badge.color}22` : 'none' }}
              >
                {!badge.earned && (
                  <div style={{ position: 'absolute', top: 8, right: 8, fontSize: 12, opacity: 0.4 }}>🔒</div>
                )}
                <div style={{ fontSize: 32, marginBottom: 8, filter: badge.earned ? `drop-shadow(0 0 8px ${badge.color}88)` : 'grayscale(1)' }}>
                  {badge.icon}
                </div>
                <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 10, fontWeight: 700, color: badge.earned ? badge.color : 'rgba(224,244,255,0.3)', marginBottom: 4 }}>
                  {badge.name}
                </div>
                <div style={{ fontSize: 9, color: 'rgba(224,244,255,0.45)', lineHeight: 1.4, marginBottom: 8 }}>
                  {badge.desc}
                </div>
                {badge.earned && (
                  <div style={{ fontSize: 9, color: badge.color, fontWeight: 600 }}>
                    Awarded to: {HH.find(h => h.id === badge.awardedTo)?.name || badge.awardedTo}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <style>{`
        @keyframes crownBob { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-5px)} }
        @keyframes confettiFall { 0%{transform:translateY(-20px) rotate(0deg);opacity:1} 100%{transform:translateY(300px) rotate(360deg);opacity:0} }
        @keyframes slideInRight { from{opacity:0;transform:translateX(20px)} to{opacity:1;transform:translateX(0)} }
        @keyframes goldShimmer { 0%,100%{box-shadow:0 0 20px rgba(255,215,0,0.1)} 50%{box-shadow:0 0 40px rgba(255,215,0,0.25)} }
      `}</style>
    </div>
  )
}
