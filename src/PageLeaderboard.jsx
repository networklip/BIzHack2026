/**
 * GridPulse V3 — Page 10: Gamified Efficiency Leaderboard
 * 3D podium, ranked table, achievement badges, live rank updates
 */
import { useState, useEffect, useRef } from 'react'
import { useGridStore } from './store'

const HH = [
  { id:'HH-12', name:'Iyer Apartment',     type:'Residential', zone:'West',  effScore:91, solar:false, weeklyChange:+3,  carbon:1.8, saved:2.2,  improved:8,  status:'active'   },
  { id:'HH-07', name:'Reddy Bungalow',     type:'Residential', zone:'East',  effScore:87, solar:true,  weeklyChange:+1,  carbon:2.1, saved:1.9,  improved:3,  status:'active'   },
  { id:'HH-04', name:'Sharma Villa',       type:'Residential', zone:'West',  effScore:81, solar:true,  weeklyChange:-2,  carbon:2.3, saved:1.5,  improved:-2, status:'active'   },
  { id:'HH-14', name:'Patel Farm',         type:'Residential', zone:'South', effScore:75, solar:false, weeklyChange:+5,  carbon:2.4, saved:1.3,  improved:5,  status:'active'   },
  { id:'HH-01', name:'Rao Residence',      type:'Residential', zone:'North', effScore:72, solar:false, weeklyChange:0,   carbon:2.6, saved:1.1,  improved:0,  status:'active'   },
  { id:'HH-10', name:'Prasad Household',   type:'Residential', zone:'South', effScore:68, solar:false, weeklyChange:-1,  carbon:2.9, saved:0.9,  improved:-1, status:'active'   },
  { id:'HH-08', name:'Sunrise Apartments', type:'Residential', zone:'West',  effScore:63, solar:false, weeklyChange:+2,  carbon:3.1, saved:0.7,  improved:6,  status:'caution'  },
  { id:'HH-02', name:'Mehta Commercial',   type:'Commercial',  zone:'South', effScore:61, solar:false, weeklyChange:-3,  carbon:6.9, saved:0.5,  improved:-5, status:'active'   },
  { id:'HH-05', name:'TechPark Block A',   type:'Commercial',  zone:'North', effScore:58, solar:false, weeklyChange:+1,  carbon:7.5, saved:0.4,  improved:2,  status:'caution'  },
  { id:'HH-06', name:'Kumar Family',       type:'Residential', zone:'South', effScore:55, solar:false, weeklyChange:-4,  carbon:3.4, saved:0.2,  improved:-8, status:'warning'  },
  { id:'HH-09', name:'City Mall',          type:'Commercial',  zone:'North', effScore:49, solar:true,  weeklyChange:+3,  carbon:9.2, saved:0.1,  improved:7,  status:'warning'  },
  { id:'HH-03', name:'Vizag Steel Works',  type:'Industrial',  zone:'East',  effScore:45, solar:false, weeklyChange:-2,  carbon:10.2,saved:0,    improved:-3, status:'warning'  },
  { id:'HH-11', name:'DataCenter Hyd',     type:'Commercial',  zone:'East',  effScore:42, solar:false, weeklyChange:+1,  carbon:8.9, saved:0,    improved:2,  status:'warning'  },
  { id:'HH-15', name:'AutoParts Factory',  type:'Industrial',  zone:'East',  effScore:38, solar:false, weeklyChange:-5,  carbon:10.7,saved:0,    improved:-9, status:'critical' },
  { id:'HH-13', name:'Heavy Forge Ltd',    type:'Industrial',  zone:'North', effScore:34, solar:false, weeklyChange:-3,  carbon:12.1,saved:0,    improved:-6, status:'critical' },
]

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
  const { liveReadings } = useGridStore()
  const [metric, setMetric] = useState('effScore')
  const [animating, setAnimating] = useState(false)
  const [sortCol, setSortCol] = useState('effScore')
  const [sortDir, setSortDir] = useState(-1)
  const [activeTab, setActiveTab] = useState('table') // table | badges
  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)

  // Compute sorted data
  const sorted = [...HH].sort((a, b) => {
    const av = metric === 'carbonInv' ? -a.carbon : a[metric]
    const bv = metric === 'carbonInv' ? -b.carbon : b[metric]
    return (bv - av) * sortDir
  })

  const top3 = (() => {
    const byEff = [...HH].sort((a, b) => b.effScore - a.effScore)
    return [byEff[1], byEff[0], byEff[2]] // 2nd, 1st, 3rd for visual podium layout
  })()

  function switchMetric(m) {
    setAnimating(true)
    setTimeout(() => { setMetric(m); setAnimating(false) }, 300)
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
                  {['Rank', 'Household', 'Type', 'Zone', 'Score', 'Weekly Δ', 'Carbon (kg)', 'Status'].map(col => (
                    <th
                      key={col}
                      onClick={() => handleSort(col.toLowerCase().replace(' ', ''))}
                      style={{
                        padding: '10px 14px', textAlign: 'left', fontSize: 8, fontWeight: 700,
                        color: '#ffd700', letterSpacing: 1.5, textTransform: 'uppercase',
                        cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap',
                        fontFamily: 'Orbitron,monospace',
                      }}
                    >
                      {col} {sortCol === col.toLowerCase().replace(' ', '') ? (sortDir === -1 ? '▼' : '▲') : ''}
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
