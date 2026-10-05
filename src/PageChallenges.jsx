/**
 * GridPulse V3 — Page 11: Energy Saving Challenge System
 * Live countdowns, collective progress, gamified competitions
 */
import { useState, useEffect, useRef } from 'react'
import { useGridStore } from './store'
import { HOUSEHOLDS } from './data/households'

const now = Date.now()
const CHALLENGES = [
  {
    id: 1, icon: '⚡', name: 'Peak Hour Pledge', type: 'individual',
    desc: 'Reduce consumption between 6pm–10pm by 15%',
    reward: '"Peak Shifter" badge + efficiency +5 pts',
    rewardColor: '#8855ff',
    endsAt: now + 48 * 3600 * 1000,
    participants: ['HH-01','HH-04','HH-06','HH-07','HH-08','HH-10','HH-12','HH-14'],
    progress: [
      { hh:'HH-12', val:18, target:15, done:true },
      { hh:'HH-07', val:14, target:15, done:false },
      { hh:'HH-04', val:12, target:15, done:false },
      { hh:'HH-14', val:17, target:15, done:true },
      { hh:'HH-01', val:9,  target:15, done:false },
      { hh:'HH-08', val:7,  target:15, done:false },
      { hh:'HH-10', val:11, target:15, done:false },
      { hh:'HH-06', val:5,  target:15, done:false },
    ],
    overallPct: 62,
  },
  {
    id: 2, icon: '🛡️', name: 'Zero Anomaly Week', type: 'individual',
    desc: 'No anomaly readings for 7 consecutive days',
    reward: '"Anomaly Free" badge',
    rewardColor: '#44ff88',
    endsAt: now + 5 * 24 * 3600 * 1000,
    participants: ['HH-07','HH-12','HH-04','HH-14','HH-01','HH-10'],
    progress: [
      { hh:'HH-07', val:6, target:7, streak:'6 days', done:false },
      { hh:'HH-12', val:7, target:7, streak:'7 days', done:true  },
      { hh:'HH-04', val:5, target:7, streak:'5 days', done:false },
      { hh:'HH-14', val:4, target:7, streak:'4 days', done:false },
      { hh:'HH-01', val:3, target:7, streak:'3 days', done:false },
      { hh:'HH-10', val:2, target:7, streak:'2 days', done:false },
    ],
    overallPct: 46,
  },
  {
    id: 3, icon: '🌿', name: 'Carbon Crunch', type: 'zone',
    desc: 'Zone West reduces total CO₂ by 50kg this week',
    reward: '"Carbon Cutter" badge for entire zone',
    rewardColor: '#00cc44',
    endsAt: now + 72 * 3600 * 1000,
    participants: ['HH-04','HH-08','HH-12'],
    progress: [
      { hh:'HH-12', val:18, target:17, done:true  },
      { hh:'HH-04', val:16, target:17, done:false },
      { hh:'HH-08', val:5,  target:16, done:false },
    ],
    collectiveVal: 39, collectiveTarget: 50,
    overallPct: 78,
  },
  {
    id: 4, icon: '📈', name: 'Efficiency Sprint', type: 'individual',
    desc: 'Any household reaches efficiency score 85+',
    reward: '"Efficiency King" badge + leaderboard crown',
    rewardColor: '#ffd700',
    endsAt: now + 24 * 3600 * 1000,
    participants: ['HH-07','HH-04','HH-14','HH-01','HH-10'],
    progress: [
      { hh:'HH-07', val:87, target:85, done:true  },
      { hh:'HH-04', val:81, target:85, done:false },
      { hh:'HH-14', val:75, target:85, done:false },
      { hh:'HH-01', val:72, target:85, done:false },
      { hh:'HH-10', val:68, target:85, done:false },
    ],
    overallPct: 90,
  },
  {
    id: 5, icon: '🌙', name: 'Off-Peak Champion', type: 'individual',
    desc: 'Highest % of consumption during off-peak hours',
    reward: '₹200 bill credit (simulated)',
    rewardColor: '#00d4ff',
    endsAt: now + 14 * 24 * 3600 * 1000,
    participants: ['HH-12','HH-07','HH-04','HH-14','HH-01','HH-08','HH-10','HH-06'],
    progress: [
      { hh:'HH-12', val:74, target:100, done:false },
      { hh:'HH-07', val:71, target:100, done:false },
      { hh:'HH-14', val:68, target:100, done:false },
      { hh:'HH-04', val:65, target:100, done:false },
      { hh:'HH-01', val:60, target:100, done:false },
      { hh:'HH-08', val:55, target:100, done:false },
      { hh:'HH-10', val:52, target:100, done:false },
      { hh:'HH-06', val:44, target:100, done:false },
    ],
    overallPct: 74,
  },
]

const LIVE_EVENTS = [
  { icon:'✅', msg:'HH-12 completed Zero Anomaly Week goal!', ts: now - 2 * 60000, color:'#00ff88' },
  { icon:'⚡', msg:'HH-07 is now leading Efficiency Sprint', ts: now - 5 * 60000, color:'#ffd700' },
  { icon:'🔴', msg:'HH-06 had an anomaly — Peak streak reset', ts: now - 12 * 60000, color:'#ff4444' },
  { icon:'🏆', msg:'Zone West is 78% toward Carbon Crunch!', ts: now - 18 * 60000, color:'#00cc44' },
  { icon:'🚀', msg:'HH-14 moved up to rank 4 on Off-Peak!', ts: now - 25 * 60000, color:'#00d4ff' },
  { icon:'⚠️', msg:'HH-01 behind on Peak Hour Pledge (9%/15%)', ts: now - 31 * 60000, color:'#ffaa00' },
]

function timeAgo(ts) {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (s < 45) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)}m ago`
  return `${Math.round(s / 3600)}h ago`
}

const SIM_EVENTS = [
  (hh) => ({ icon: '⚡', msg: `${hh} cut evening peak usage by ${6 + Math.floor(Math.random() * 8)}%`, color: '#8855ff' }),
  (hh) => ({ icon: '📈', msg: `${hh} efficiency score ticked up to ${70 + Math.floor(Math.random() * 20)}`, color: '#ffd700' }),
  () => ({ icon: '🌿', msg: `Zone West CO₂ reduction: ${39 + Math.floor(Math.random() * 6)}kg so far`, color: '#00cc44' }),
  (hh) => ({ icon: '🛡️', msg: `${hh} extended its zero-anomaly streak`, color: '#44ff88' }),
]

function useCountdown(endsAt) {
  const [remaining, setRemaining] = useState(Math.max(0, endsAt - Date.now()))
  useEffect(() => {
    const t = setInterval(() => setRemaining(Math.max(0, endsAt - Date.now())), 1000)
    return () => clearInterval(t)
  }, [endsAt])
  const h = Math.floor(remaining / 3600000)
  const m = Math.floor((remaining % 3600000) / 60000)
  const s = Math.floor((remaining % 60000) / 1000)
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
}

function ChallengeCard({ challenge, isActive, onClick, joined }) {
  const countdown = useCountdown(challenge.endsAt)
  const pct = challenge.overallPct
  const expired = countdown === '00:00:00'

  return (
    <div
      onClick={onClick}
      tabIndex={0}
      role="button"
      aria-label={`${challenge.name} — ${pct}% complete${expired ? ', expired' : ''}${joined ? ', joined' : ''}`}
      aria-pressed={isActive}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } }}
      style={{
        background: isActive ? `${challenge.rewardColor}0e` : 'rgba(0,0,0,0.25)',
        border: `1px solid ${isActive ? challenge.rewardColor + '55' : 'rgba(0,212,255,0.15)'}`,
        borderRadius: 8, padding: '14px 16px', cursor: 'pointer',
        transition: 'all 0.25s', marginBottom: 8,
        boxShadow: isActive ? `0 0 20px ${challenge.rewardColor}22` : 'none',
      }}
      onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'rgba(0,212,255,0.05)' }}
      onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'rgba(0,0,0,0.25)' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: 20, marginBottom: 4 }}>{challenge.icon}</div>
          <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 11, fontWeight: 700, color: isActive ? challenge.rewardColor : '#00d4ff' }}>
            {challenge.name}
            {joined && <span style={{ marginLeft: 8, fontSize: 8, padding: '1px 6px', borderRadius: 3, border: `1px solid ${challenge.rewardColor}`, color: challenge.rewardColor, verticalAlign: 'middle' }}>JOINED</span>}
          </div>
          <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.55)', marginTop: 2 }}>{challenge.desc}</div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 14, fontWeight: 700, color: expired ? '#ff4444' : '#00ffcc' }}>
            {expired ? 'ENDED' : countdown}
          </div>
          <div style={{ fontSize: 8, color: 'rgba(224,244,255,0.3)', letterSpacing: 1 }}>{expired ? 'CHALLENGE CLOSED' : 'REMAINING'}</div>
        </div>
      </div>
      <div style={{ marginTop: 10, height: 4, background: 'rgba(255,255,255,0.08)', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{
          width: `${pct}%`, height: '100%', borderRadius: 2,
          background: `linear-gradient(90deg, ${challenge.rewardColor}99, ${challenge.rewardColor})`,
          transition: 'width 0.8s ease',
        }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
        <div style={{ fontSize: 9, color: 'rgba(224,244,255,0.4)' }}>{challenge.participants.length} participants</div>
        <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 9, color: challenge.rewardColor, fontWeight: 700 }}>{pct}%</div>
      </div>
    </div>
  )
}

function CollectiveRing({ challenge }) {
  const canvasRef = useRef(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const W = canvas.width, H = canvas.height
    const cx = W / 2, cy = H / 2, R = 90

    let pct = 0
    const target = challenge.overallPct / 100
    const colors = ['#00d4ff', '#00ffcc', '#8855ff', '#ffd700']

    function draw() {
      ctx.clearRect(0, 0, W, H)
      // Background ring
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(255,255,255,0.06)'
      ctx.lineWidth = 14
      ctx.stroke()

      // Progress arc
      const angle = pct * Math.PI * 2 - Math.PI / 2
      const grad = ctx.createLinearGradient(cx - R, cy, cx + R, cy)
      grad.addColorStop(0, challenge.rewardColor + 'aa')
      grad.addColorStop(1, challenge.rewardColor)
      ctx.beginPath()
      ctx.arc(cx, cy, R, -Math.PI / 2, angle)
      ctx.strokeStyle = grad
      ctx.lineWidth = 14
      ctx.lineCap = 'round'
      ctx.stroke()

      // Glow
      ctx.beginPath()
      ctx.arc(cx, cy, R, -Math.PI / 2, angle)
      ctx.strokeStyle = challenge.rewardColor + '44'
      ctx.lineWidth = 22
      ctx.lineCap = 'round'
      ctx.stroke()

      // Per-household segments
      if (challenge.progress) {
        const step = (Math.PI * 2) / challenge.progress.length
        challenge.progress.forEach((p, i) => {
          const startA = -Math.PI / 2 + i * step + 0.05
          const endA = startA + step - 0.1
          ctx.beginPath()
          ctx.arc(cx, cy, R + 18, startA, endA)
          ctx.strokeStyle = p.done ? '#00ff88' : colors[i % colors.length] + '66'
          ctx.lineWidth = 6
          ctx.lineCap = 'butt'
          ctx.stroke()
        })
      }

      // Center text
      ctx.fillStyle = challenge.rewardColor
      ctx.font = `bold 28px "Orbitron", monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.shadowColor = challenge.rewardColor
      ctx.shadowBlur = 10
      ctx.fillText(`${Math.round(pct * 100)}%`, cx, cy - 6)
      ctx.shadowBlur = 0
      ctx.font = '10px "Inter", sans-serif'
      ctx.fillStyle = 'rgba(224,244,255,0.4)'
      ctx.fillText('COMPLETE', cx, cy + 18)
      ctx.textBaseline = 'alphabetic'
    }

    let raf
    function animate() {
      pct = Math.min(pct + 0.012, target)
      draw()
      if (pct < target) raf = requestAnimationFrame(animate)
    }
    animate()
    return () => cancelAnimationFrame(raf)
  }, [challenge])

  return (
    <canvas ref={canvasRef} width={240} height={240}
      role="img" aria-label={`Collective progress ring — ${challenge.overallPct}% complete`}
      style={{ display: 'block', margin: '0 auto', maxWidth: '100%', height: 'auto' }} />
  )
}

export default function PageChallenges() {
  const challengeEvents = useGridStore(s => s.challengeEvents)
  const joinedChallenges = useGridStore(s => s.joinedChallenges)
  const toggleChallenge = useGridStore(s => s.toggleChallenge)
  const openHousehold = useGridStore(s => s.openHousehold)
  const [activeChallenge, setActiveChallenge] = useState(CHALLENGES[0])
  const [carouselIdx, setCarouselIdx] = useState(0)
  const [carouselPaused, setCarouselPaused] = useState(false)
  const [liveEvents, setLiveEvents] = useState(LIVE_EVENTS)
  const [activeTab, setActiveTab] = useState('active') // active | history
  const [, forceTick] = useState(0)

  // Auto-advance carousel (pauses on hover/focus or once the user picks a challenge)
  useEffect(() => {
    if (carouselPaused) return
    const t = setInterval(() => setCarouselIdx(i => (i + 1) % CHALLENGES.length), 6000)
    return () => clearInterval(t)
  }, [carouselPaused])

  // Simulated participant activity — a stable interval, independent of the meter feed.
  useEffect(() => {
    const participants = [...new Set(CHALLENGES.flatMap(c => c.participants))]
    const t = setInterval(() => {
      if (document.hidden) return
      const hh = participants[Math.floor(Math.random() * participants.length)]
      const ev = SIM_EVENTS[Math.floor(Math.random() * SIM_EVENTS.length)](hh)
      setLiveEvents(evs => [{ ...ev, ts: Date.now() }, ...evs.slice(0, 11)])
    }, 15000)
    const tick = setInterval(() => forceTick(n => n + 1), 30000) // refresh "x ago" labels
    return () => { clearInterval(t); clearInterval(tick) }
  }, [])

  // Real challenge_update events from the backend, when one is connected.
  const feed = [
    ...challengeEvents.map(ev => ({ icon: ev.type === 'challenge_completed' ? '🏆' : '⚡', msg: ev.message || 'Challenge update', ts: Date.parse(ev.timestamp) || Date.now(), color: '#00ffcc', live: true })),
    ...liveEvents,
  ].sort((a, b) => b.ts - a.ts).slice(0, 12)
  const isJoined = (id) => joinedChallenges.includes(id)

  function selectChallenge(c, idx) {
    setActiveChallenge(c)
    if (idx !== undefined) setCarouselIdx(idx)
    setCarouselPaused(true)
  }


  const carouselChallenge = CHALLENGES[carouselIdx]
  const CarouselCountdown = useCountdown(carouselChallenge.endsAt)

  const weeksAgo = (w) => new Date(now - w * 7 * 24 * 3600 * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  const HISTORY = [
    { name:'Peak Hour Pledge', winner:'HH-12 Iyer Apartment', date: weeksAgo(1), prize:'"Peak Shifter" badge' },
    { name:'Efficiency Sprint', winner:'HH-07 Reddy Bungalow', date: weeksAgo(2), prize:'"Efficiency King" badge' },
    { name:'Carbon Crunch', winner:'Zone West', date: weeksAgo(3), prize:'"Carbon Cutter" badge (zone)' },
    { name:'Zero Anomaly Week', winner:'HH-04 Sharma Villa', date: weeksAgo(4), prize:'"Anomaly Free" badge' },
  ]

  return (
    <div style={{ padding: 16, minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 18, fontWeight: 900, color: '#00ffcc', letterSpacing: 2 }}>
          🎯 ENERGY CHALLENGES
        </div>
        <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.4)', letterSpacing: 1 }}>LIVE COMPETITIONS · {CHALLENGES.length} ACTIVE · {joinedChallenges.length} JOINED</div>
      </div>

      {/* Hero Carousel Banner */}
      <div style={{
        background: `linear-gradient(135deg, ${carouselChallenge.rewardColor}10, rgba(0,0,0,0.4))`,
        border: `1px solid ${carouselChallenge.rewardColor}44`,
        borderRadius: 8, padding: 24, marginBottom: 20, textAlign: 'center',
        position: 'relative', overflow: 'hidden', minHeight: 180,
        transition: 'background 0.5s, border-color 0.5s',
      }} onMouseEnter={() => setCarouselPaused(true)} onFocus={() => setCarouselPaused(true)} aria-roledescription="carousel" aria-label="Featured challenges">
        {/* Rotating glow */}
        <div style={{
          position: 'absolute', top: -60, right: -60, width: 200, height: 200,
          borderRadius: '50%', background: `${carouselChallenge.rewardColor}15`,
          filter: 'blur(40px)', pointerEvents: 'none',
        }} />

        <div style={{ fontSize: 36, marginBottom: 8, filter: `drop-shadow(0 0 12px ${carouselChallenge.rewardColor})` }}>
          {carouselChallenge.icon}
        </div>
        <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 20, fontWeight: 900, color: carouselChallenge.rewardColor, marginBottom: 6 }}>
          {carouselChallenge.name}
        </div>
        <div style={{ fontSize: 12, color: 'rgba(224,244,255,0.6)', marginBottom: 16 }}>{carouselChallenge.desc}</div>

        {/* Countdown */}
        <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 32, fontWeight: 900, color: CarouselCountdown === '00:00:00' ? '#ff4444' : '#00ffcc', letterSpacing: 4, marginBottom: 16 }}>
          {CarouselCountdown === '00:00:00' ? 'CHALLENGE ENDED' : CarouselCountdown}
        </div>

        {/* Progress */}
        <div style={{ maxWidth: 400, margin: '0 auto', marginBottom: 12 }}>
          <div style={{ height: 6, background: 'rgba(255,255,255,0.08)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{
              width: `${carouselChallenge.overallPct}%`, height: '100%',
              background: `linear-gradient(90deg, ${carouselChallenge.rewardColor}88, ${carouselChallenge.rewardColor})`,
              borderRadius: 3, transition: 'width 1s ease',
            }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: 9, color: 'rgba(224,244,255,0.4)' }}>
            <span>0%</span>
            <span style={{ color: carouselChallenge.rewardColor, fontWeight: 700 }}>{carouselChallenge.overallPct}% complete</span>
            <span>100%</span>
          </div>
        </div>

        <button
          onClick={() => toggleChallenge(carouselChallenge.id)}
          aria-pressed={isJoined(carouselChallenge.id)}
          style={{ marginBottom: 14, padding: '8px 18px', borderRadius: 4, cursor: 'pointer', fontFamily: 'Orbitron,monospace', fontSize: 10, fontWeight: 700, letterSpacing: 1, border: `1px solid ${carouselChallenge.rewardColor}`, background: isJoined(carouselChallenge.id) ? `${carouselChallenge.rewardColor}33` : 'transparent', color: carouselChallenge.rewardColor }}
        >
          {isJoined(carouselChallenge.id) ? '✓ JOINED — LEAVE' : '+ JOIN CHALLENGE'}
        </button>

        {/* Carousel dots */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
          {CHALLENGES.map((_, i) => (
            <button
              key={i}
              onClick={() => selectChallenge(CHALLENGES[i], i)}
              aria-label={`Show ${CHALLENGES[i].name}`}
              aria-current={i === carouselIdx ? 'true' : undefined}
              style={{
                width: 10, height: 10, borderRadius: '50%', border: 'none', cursor: 'pointer', padding: 0,
                background: i === carouselIdx ? CHALLENGES[i].rewardColor : 'rgba(255,255,255,0.2)',
                transition: 'all 0.3s',
              }}
            />
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 16 }}>
        {[{ key:'active', label:'🔴 Active Challenges' }, { key:'history', label:'📜 History' }].map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key)} style={{
            padding: '7px 16px', borderRadius: 4, cursor: 'pointer',
            fontFamily: 'Orbitron,monospace', fontSize: 9, fontWeight: 700, letterSpacing: 1,
            background: activeTab === t.key ? 'rgba(0,255,204,0.12)' : 'rgba(0,0,0,0.2)',
            border: `1px solid ${activeTab === t.key ? '#00ffcc' : 'rgba(0,255,204,0.15)'}`,
            color: activeTab === t.key ? '#00ffcc' : 'rgba(224,244,255,0.4)',
            transition: 'all 0.2s',
          }}>{t.label}</button>
        ))}
      </div>

      {activeTab === 'active' && (
        <div className="challenges-active-layout" style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 16, alignItems: 'start' }}>
          {/* Left: Challenge list + Detail */}
          <div>
            <div style={{ marginBottom: 16 }}>
              {CHALLENGES.map(c => (
                <ChallengeCard
                  key={c.id}
                  challenge={c}
                  isActive={activeChallenge.id === c.id}
                  joined={isJoined(c.id)}
                  onClick={() => selectChallenge(c, CHALLENGES.indexOf(c))}
                />
              ))}
            </div>

            {/* Challenge Detail */}
            <div style={{
              background: `${activeChallenge.rewardColor}08`,
              border: `1px solid ${activeChallenge.rewardColor}33`,
              borderRadius: 8, overflow: 'hidden',
              animation: 'fadeIn 0.3s ease',
            }}>
              <div style={{
                padding: '12px 16px', borderBottom: `1px solid ${activeChallenge.rewardColor}22`,
                fontFamily: 'Orbitron,monospace', fontSize: 11, color: activeChallenge.rewardColor, fontWeight: 700,
              }}>
                <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span>{activeChallenge.icon} {activeChallenge.name} — PARTICIPANT LEADERBOARD</span>
                  <button onClick={() => toggleChallenge(activeChallenge.id)} aria-pressed={isJoined(activeChallenge.id)} style={{ fontSize: 9, fontWeight: 700, padding: '4px 10px', borderRadius: 4, cursor: 'pointer', border: `1px solid ${activeChallenge.rewardColor}`, background: isJoined(activeChallenge.id) ? `${activeChallenge.rewardColor}33` : 'transparent', color: activeChallenge.rewardColor }}>
                    {isJoined(activeChallenge.id) ? '✓ Joined' : '+ Join'}
                  </button>
                </span>
              </div>

              {/* Collective ring for zone challenges */}
              {activeChallenge.type === 'zone' && (
                <div style={{ padding: 20, textAlign: 'center' }}>
                  <CollectiveRing challenge={activeChallenge} />
                  <div style={{ marginTop: 8, fontSize: 12, color: 'rgba(224,244,255,0.6)' }}>
                    Collective: {activeChallenge.collectiveVal}kg / {activeChallenge.collectiveTarget}kg CO₂ reduced
                  </div>
                </div>
              )}

              <div style={{ padding: '0 0 8px' }}>
                {activeChallenge.progress.map((p, i) => {
                  const hh = HOUSEHOLDS.find(h => h.id === p.hh)
                  const pct = Math.min((p.val / p.target) * 100, 100)
                  const unit = activeChallenge.id === 2 ? 'd' : activeChallenge.id === 4 ? '' : '%'
                  return (
                    <div key={p.hh} style={{ padding: '8px 16px', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 12, width: 20, color: 'rgba(224,244,255,0.3)', fontFamily: 'Orbitron,monospace' }}>#{i + 1}</span>
                          <span style={{ fontSize: 11, color: p.done ? '#00ff88' : 'rgba(224,244,255,0.8)' }}>{hh?.name || p.hh}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{
                            fontSize: 9, padding: '2px 6px', borderRadius: 3, fontWeight: 700,
                            background: p.done ? 'rgba(0,255,136,0.15)' : 'rgba(255,170,0,0.12)',
                            color: p.done ? '#00ff88' : '#ffaa00',
                            border: `1px solid ${p.done ? '#00ff8833' : '#ffaa0033'}`,
                          }}>
                            {p.done ? '✅ Done' : '⚠️ Behind'}
                          </span>
                          <span style={{ fontFamily: 'Orbitron,monospace', fontSize: 10, color: activeChallenge.rewardColor }}>
                            {p.val}{unit} / {p.target}{unit}
                          </span>
                        </div>
                      </div>
                      <div style={{ height: 3, background: 'rgba(255,255,255,0.07)', borderRadius: 2, overflow: 'hidden' }}>
                        <div style={{
                          width: `${pct}%`, height: '100%', borderRadius: 2,
                          background: p.done ? '#00ff88' : activeChallenge.rewardColor,
                          transition: 'width 0.8s ease',
                        }} />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div style={{ padding: '12px 16px', background: 'rgba(0,0,0,0.2)', fontSize: 10, color: 'rgba(224,244,255,0.5)' }}>
                🏆 Reward: <span style={{ color: activeChallenge.rewardColor, fontWeight: 600 }}>{activeChallenge.reward}</span>
              </div>
            </div>
          </div>

          {/* Right: Live Progress Feed */}
          <div>
            <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(0,212,255,0.15)', borderRadius: 8, overflow: 'hidden' }}>
              <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(0,212,255,0.1)', fontFamily: 'Orbitron,monospace', fontSize: 9, letterSpacing: 1.5, color: '#00ffcc' }}>
                ⚡ LIVE CHALLENGE FEED
              </div>
              <div style={{ maxHeight: 480, overflowY: 'auto' }} aria-live="polite">
                {feed.map((ev, i) => (
                  <div key={`${ev.ts}-${i}`} style={{
                    display: 'flex', gap: 10, padding: '10px 14px',
                    borderBottom: '1px solid rgba(0,212,255,0.05)',
                    animation: i === 0 ? 'slideInRight 0.4s ease' : undefined,
                    background: i === 0 ? 'rgba(0,212,255,0.04)' : 'transparent',
                  }}>
                    <div style={{ fontSize: 16, flexShrink: 0 }}>{ev.icon}</div>
                    <div>
                      <div style={{ fontSize: 11, color: ev.color, fontWeight: 500, lineHeight: 1.3 }}>{ev.msg}</div>
                      <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.45)', marginTop: 2 }}>{timeAgo(ev.ts)}{ev.live ? ' · live' : ''}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(0,212,255,0.15)', borderRadius: 10, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'rgba(0,212,255,0.06)', borderBottom: '1px solid rgba(0,212,255,0.15)' }}>
                {['Challenge', 'Winner', 'Date', 'Prize Awarded'].map(h => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 8, color: '#00ffcc', letterSpacing: 1.5, fontFamily: 'Orbitron,monospace', fontWeight: 700 }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {HISTORY.map((row, i) => (
                <tr key={i} style={{ borderBottom: '1px solid rgba(0,212,255,0.05)', background: i === 0 ? 'rgba(255,215,0,0.04)' : 'transparent' }}>
                  <td style={{ padding: '10px 16px', fontSize: 12, color: 'rgba(224,244,255,0.8)' }}>{row.name}</td>
                  <td style={{ padding: '10px 16px', fontSize: 11, color: '#ffd700', fontWeight: 600 }}>🏆 {row.winner}</td>
                  <td style={{ padding: '10px 16px', fontSize: 10, color: 'rgba(224,244,255,0.5)' }}>{row.date}</td>
                  <td style={{ padding: '10px 16px', fontSize: 10, color: '#00ff88' }}>{row.prize}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <style>{`
        @keyframes fadeIn { from{opacity:0;transform:translateY(4px)} to{opacity:1;transform:translateY(0)} }
        @keyframes slideInRight { from{opacity:0;transform:translateX(16px)} to{opacity:1;transform:translateX(0)} }
        @media (max-width: 900px) {
          .challenges-active-layout { grid-template-columns: minmax(0, 1fr) !important; }
        }
      `}</style>
    </div>
  )
}
