/**
 * GridPulse V3 — Main Application Entry
 * 11 pages · Live WebSocket · Notifications · Demo Mode · PDF Reports
 * AI Insights · Theme System · Settings · India 3D Globe · Leaderboard · Challenges
 */
import { useEffect, useRef, useState, lazy, Suspense, memo } from 'react'
import { useGridStore } from './store'
import { useLiveData } from './hooks/useLiveData'
import AIChatBubble from './AIChatBubble'
import { NotificationBell } from './NotificationCenter'
import { DemoModeTour } from './DemoMode'
import { PDFProgressOverlay, usePDFReport } from './PDFOverlay'
import { ErrorBoundary, Skeleton } from './components/ErrorBoundary'
import { ToastContainer } from './hooks/useToast'
import { PARTICLE_CAPS, TARIFF_RATES } from './constants'
import { HOUSEHOLDS as HH } from './data/households'
import { Line, Bar, Doughnut, Bubble } from 'react-chartjs-2'
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, BubbleController, Title, Tooltip, Legend, Filler,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, BubbleController, Title, Tooltip, Legend, Filler)

const CityCanvas3D   = lazy(() => import('./CityCanvas3D'))
const HeatmapTerrain = lazy(() => import('./HeatmapTerrain'))
const AIInsightFeed  = lazy(() => import('./AIInsightFeed'))
const PageProfile    = lazy(() => import('./PageProfile'))
const PageGlobe      = lazy(() => import('./PageGlobe'))
const PageLeaderboard = lazy(() => import('./PageLeaderboard'))
const PageChallenges = lazy(() => import('./PageChallenges'))

function sr(s, i) { return Math.abs(Math.sin(s*9301+i*49297+233995))*0.5+0.5 }
function getHourly(idx, h) {
  const hh=HH[idx]; let b
  if(hh.type==='Industrial') b=9+Math.sin(h*0.5)*2+(h===6||h===14||h===22?3:0)
  else if(hh.type==='Commercial') b=h<8||h>20?0.5:h<10?(h-8)*2.5:h<=16?5+sr(idx,h)*3:Math.max(0.5,(20-h)*0.9)
  else b=1<=h&&h<=5?0.3+sr(idx,h)*0.5:7<=h&&h<=9?2.5+sr(idx,h)*1.5:12<=h&&h<=14?1.5+sr(idx,h):18<=h&&h<=22?3+sr(idx,h)*2.5:1+sr(idx,h)
  if(hh.solar&&9<=h&&h<=17) b*=0.8
  return Math.max(0.1,parseFloat((b*(0.9+sr(idx*100+h,0)*0.2)).toFixed(2)))
}

const CD = {
  scales:{x:{ticks:{color:'#445566',font:{size:9}},grid:{color:'rgba(0,212,255,0.05)'}},y:{ticks:{color:'#445566',font:{size:9}},grid:{color:'rgba(0,212,255,0.05)'}}},
  plugins:{legend:{display:false}}, responsive:true, maintainAspectRatio:false, animation:{duration:600},
}

const DEFAULT_KPIS = { total_kwh: 847.3, active_alerts: 0, avg_efficiency: 58.4, grid_stress: 68, carbon_kg: 694 }
const DEFAULT_VISUAL_SETTINGS = { bloomIntensity: 1.5, particleSpeed: 1.0, scanlines: true, reducedMotion: false }

function toFiniteNumber(value, fallback = 0) {
  const numeric = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

function normalizeKpis(kpis) {
  const source = kpis && typeof kpis === 'object' ? kpis : {}
  return {
    total_kwh: toFiniteNumber(source.total_kwh, DEFAULT_KPIS.total_kwh),
    active_alerts: toFiniteNumber(source.active_alerts, DEFAULT_KPIS.active_alerts),
    avg_efficiency: toFiniteNumber(source.avg_efficiency, DEFAULT_KPIS.avg_efficiency),
    grid_stress: toFiniteNumber(source.grid_stress, DEFAULT_KPIS.grid_stress),
    carbon_kg: toFiniteNumber(source.carbon_kg, DEFAULT_KPIS.carbon_kg),
  }
}

function normalizeGridPulse(gridPulse) {
  if (!gridPulse || typeof gridPulse !== 'object') return null
  return {
    total_kwh_now: toFiniteNumber(gridPulse.total_kwh_now, DEFAULT_KPIS.total_kwh),
    grid_stress_pct: toFiniteNumber(gridPulse.grid_stress_pct, DEFAULT_KPIS.grid_stress),
    active_anomalies: toFiniteNumber(gridPulse.active_anomalies, 0),
    peak_household_id: toFiniteNumber(gridPulse.peak_household_id, 0),
  }
}

function normalizeVisualSettings(settings) {
  const visual = settings && typeof settings === 'object' && settings.visual && typeof settings.visual === 'object'
    ? settings.visual
    : {}
  return {
    ...DEFAULT_VISUAL_SETTINGS,
    ...visual,
    particleSpeed: toFiniteNumber(visual.particleSpeed, DEFAULT_VISUAL_SETTINGS.particleSpeed),
    bloomIntensity: toFiniteNumber(visual.bloomIntensity, DEFAULT_VISUAL_SETTINGS.bloomIntensity),
  }
}

function polarToCartesian(cx, cy, radius, angleDeg) {
  const angle = (angleDeg - 90) * Math.PI / 180
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  }
}

function describeArc(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, endAngle)
  const end = polarToCartesian(cx, cy, radius, startAngle)
  const largeArcFlag = endAngle - startAngle <= 180 ? 0 : 1
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`
}

// ─── Shared UI ───────────────────────────────────────────────────────────────

function Stat({ label, value, unit, color='#00d4ff', live=false }) {
  const prev = useRef(value)
  const [flash, setFlash] = useState(false)
  useEffect(() => {
    if (live && prev.current !== value) { setFlash(true); setTimeout(()=>setFlash(false),700) }
    prev.current = value
  }, [value, live])
  return (
    <div style={{
      background: flash
        ? `linear-gradient(135deg, ${color}18, ${color}08)`
        : 'linear-gradient(135deg, rgba(0,30,60,0.55), rgba(0,15,35,0.45))',
      border: `1px solid ${flash ? color : 'rgba(0,180,255,0.18)'}`,
      borderRadius: 12,
      padding: '16px 14px',
      textAlign: 'center',
      transition: 'all 700ms cubic-bezier(0.34,1.56,0.64,1)',
      boxShadow: flash ? `0 0 22px ${color}44, inset 0 0 14px ${color}12` : '0 2px 16px rgba(0,0,0,0.35)',
      backdropFilter: 'blur(10px)',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Top edge glow line */}
      <div style={{position:'absolute',top:0,left:'15%',right:'15%',height:'1px',background:`linear-gradient(90deg,transparent,${color}66,transparent)`,opacity: flash?1:0.4}}/>
      <div style={{fontSize:8,fontWeight:700,letterSpacing:'2px',textTransform:'uppercase',color:'rgba(160,210,255,0.45)',marginBottom:8,fontFamily:'Space Mono,monospace'}}>{label}</div>
      <div style={{fontFamily:'Orbitron,monospace',fontSize:22,fontWeight:900,color,textShadow:`0 0 18px ${color}88`,transition:'color 0.3s',lineHeight:1}}>{value}</div>
      {unit && <div style={{fontSize:10,color:'rgba(140,190,255,0.4)',marginTop:5,letterSpacing:'0.5px'}}>{unit}</div>}
    </div>
  )
}

function ST({ children }) {
  return (
    <div style={{fontFamily:'Orbitron,monospace',fontSize:11,fontWeight:900,letterSpacing:'2.5px',color:'#00d4ff',textTransform:'uppercase',marginBottom:14,display:'flex',alignItems:'center',gap:10}}>
      <span style={{
        width:2,height:16,
        background:'linear-gradient(180deg,#00d4ff,#0055ff)',
        borderRadius:2,
        boxShadow:'0 0 10px #00d4ff88',
        display:'inline-block',
        flexShrink:0,
      }}/>
      {children}
      <span style={{flex:1,height:'1px',background:'linear-gradient(90deg,rgba(0,212,255,0.25),transparent)',marginLeft:4}}/>
    </div>
  )
}

function Panel({ children, style={} }) {
  return (
    <div style={{
      background:'linear-gradient(135deg,rgba(0,25,55,0.6),rgba(0,10,30,0.5))',
      border:'1px solid rgba(0,180,255,0.18)',
      borderRadius:12,
      backdropFilter:'blur(12px)',
      boxShadow:'0 4px 24px rgba(0,0,0,0.3), inset 0 1px 0 rgba(0,200,255,0.08)',
      ...style,
    }}>{children}</div>
  )
}


// ─── Ambient particles ────────────────────────────────────────────────────────
const AmbientParticles = memo(function AmbientParticles({ speed=1 }) {
  const ref = useRef()
  useEffect(() => {
    const c=ref.current; if(!c)return
    const ctx=c.getContext('2d')
    if(!ctx) return
    const COUNT = PARTICLE_CAPS.ambient
    const pts=Array.from({length:COUNT},()=>({x:Math.random()*window.innerWidth,y:Math.random()*window.innerHeight,vx:(Math.random()-0.5)*0.25*speed,vy:(Math.random()-0.5)*0.25*speed,r:Math.random()*1.5+0.5,o:Math.random()*0.07+0.02}))
    let frame
    const draw=()=>{
      c.width=window.innerWidth;c.height=window.innerHeight
      ctx.clearRect(0,0,c.width,c.height)
      pts.forEach(p=>{p.x+=p.vx;p.y+=p.vy;if(p.x<0)p.x=c.width;if(p.x>c.width)p.x=0;if(p.y<0)p.y=c.height;if(p.y>c.height)p.y=0;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=`rgba(0,212,255,${p.o})`;ctx.fill()})
      frame=requestAnimationFrame(draw)
    }
    draw()
    return ()=>cancelAnimationFrame(frame)
  },[speed])
  return <canvas ref={ref} style={{position:'fixed',inset:0,pointerEvents:'none',zIndex:1,width:'100%',height:'100%'}}/>
})

// ─── Floating Electrons (Hero) — vivid blue particle storm ────────────────────
const ElectronOrbitals = memo(function ElectronOrbitals() {
  const ref = useRef()
  useEffect(() => {
    const c = ref.current; if (!c) return
    const ctx = c.getContext('2d'); if (!ctx) return

    let W = 0, H = 0, cx = 0, cy = 0

    // 80 freely floating electrons across the whole hero — pixel-space coords
    const FLOAT_COUNT = 80
    let floaters = []

    const initFloaters = (w, h) => {
      floaters = Array.from({ length: FLOAT_COUNT }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.7,   // pixel/frame — actually moves!
        vy: (Math.random() - 0.5) * 0.5,
        r: Math.random() * 3.5 + 1.2,       // bigger: 1.2–4.7px
        baseAlpha: Math.random() * 0.6 + 0.35, // much brighter: 0.35–0.95
        pulseOffset: Math.random() * Math.PI * 2,
        pulseSpeed: 0.02 + Math.random() * 0.04,
        hue: 195 + Math.floor(Math.random() * 35), // 195–230 (cyan→electric blue)
        glowRadius: Math.random() * 18 + 8,   // px
        hasHalo: Math.random() > 0.55,         // ~45% get a visible halo
      }))
    }

    // 4 large orbital electrons on visible rings
    const orbitals = [
      { orbit: 90,  angle: 0,    speed: 0.032,  r: 5, color: '#00d4ff', rgb:'0,212,255', glow: 18 },
      { orbit: 130, angle: 2.09, speed: -0.022, r: 4, color: '#1a8fff', rgb:'26,143,255', glow: 15 },
      { orbit: 170, angle: 4.19, speed: 0.016,  r: 3.5, color: '#0055ff', rgb:'0,85,255', glow: 14 },
    ]
    const TRAIL = 30
    const trails = orbitals.map(() => [])

    let frame, t = 0
    const draw = () => {
      const parent = c.parentElement
      if (!parent) { frame = requestAnimationFrame(draw); return }
      const nW = parent.clientWidth || 900
      const nH = parent.clientHeight || 440
      if (nW !== W || nH !== H) {
        W = nW; H = nH; c.width = W; c.height = H
        cx = W / 2; cy = H / 2
        initFloaters(W, H)
      }
      ctx.clearRect(0, 0, W, H)
      t += 0.018

      // ── Floating electrons ──────────────────────────────────────────
      floaters.forEach(e => {
        e.x += e.vx
        e.y += e.vy
        // Wrap with soft margin
        if (e.x < -20)  e.x = W + 20
        if (e.x > W+20) e.x = -20
        if (e.y < -20)  e.y = H + 20
        if (e.y > H+20) e.y = -20

        const pulse = Math.sin(t * e.pulseSpeed * 60 + e.pulseOffset) * 0.5 + 0.5
        const alpha = e.baseAlpha * (0.6 + pulse * 0.4)
        const r = e.r * (0.88 + pulse * 0.22)

        // Outer halo (soft glow cloud)
        if (e.hasHalo) {
          const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.glowRadius)
          g.addColorStop(0, `hsla(${e.hue},100%,70%,${(alpha * 0.45).toFixed(3)})`)
          g.addColorStop(0.5, `hsla(${e.hue},100%,60%,${(alpha * 0.12).toFixed(3)})`)
          g.addColorStop(1, `hsla(${e.hue},100%,60%,0)`)
          ctx.beginPath(); ctx.arc(e.x, e.y, e.glowRadius, 0, Math.PI * 2)
          ctx.fillStyle = g; ctx.fill()
        }

        // Core dot with shadow glow
        ctx.save()
        ctx.shadowColor = `hsl(${e.hue},100%,65%)`
        ctx.shadowBlur = r * 4
        ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2)
        ctx.fillStyle = `hsla(${e.hue},100%,80%,${alpha.toFixed(3)})`
        ctx.fill()
        ctx.restore()
      })

      // ── Orbital electrons ───────────────────────────────────────────
      orbitals.forEach((e, ei) => {
        e.angle += e.speed
        const tilt = [0.15, -0.12, 0.20][ei]
        const x = cx + Math.cos(e.angle) * e.orbit
        const y = cy + Math.sin(e.angle) * e.orbit * (1 - Math.abs(tilt))

        trails[ei].push({ x, y })
        if (trails[ei].length > TRAIL) trails[ei].shift()

        // Trail fade
        trails[ei].forEach((pt, ti) => {
          const p = ti / TRAIL
          ctx.beginPath()
          ctx.arc(pt.x, pt.y, Math.max(0.4, e.r * p * 0.65), 0, Math.PI * 2)
          ctx.fillStyle = `rgba(${e.rgb},${(p*p*0.7).toFixed(3)})`
          ctx.fill()
        })

        // Outer glow
        ctx.save()
        ctx.shadowColor = e.color
        ctx.shadowBlur = e.glow
        // Halo ring
        const grd = ctx.createRadialGradient(x, y, 0, x, y, e.r * 5)
        grd.addColorStop(0, e.color + 'cc')
        grd.addColorStop(0.4, e.color + '44')
        grd.addColorStop(1, e.color + '00')
        ctx.beginPath(); ctx.arc(x, y, e.r * 5, 0, Math.PI * 2)
        ctx.fillStyle = grd; ctx.fill()
        // Core white hot dot
        ctx.beginPath(); ctx.arc(x, y, e.r, 0, Math.PI * 2)
        ctx.fillStyle = '#ffffff'
        ctx.fill()
        ctx.restore()
      })

      frame = requestAnimationFrame(draw)
    }

    draw()
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <canvas
      ref={ref}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', width: '100%', height: '100%', zIndex: 1 }}
    />
  )
})

// ─── PAGE 1: Hero ─────────────────────────────────────────────────────────────
function PageHero() {
  const { kpis, alerts, setPage } = useGridStore()
  const safeKpis = normalizeKpis(kpis)
  const householdCount = HH.length
  const hourlyReadings = householdCount * 24 * 60
  const activeAlerts = (Array.isArray(alerts) ? alerts : []).filter((a) => a && a.status !== 'resolved').length
  const anomalyRate = `${Math.max(1, Math.round((activeAlerts / Math.max(householdCount, 1)) * 100))}%`
  return (
    <div style={{padding:20}}>
      <div style={{minHeight:430,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',textAlign:'center',position:'relative',overflow:'hidden',borderRadius:16,background:'radial-gradient(ellipse at center, rgba(0,30,80,0.45) 0%, rgba(1,7,18,0) 70%)'}}>
        {/* Orbital rings */}
        {[180,260,340].map((r,i)=>(
          <div key={i} style={{
            position:'absolute',width:r,height:r,borderRadius:'50%',
            border:`1px solid rgba(0,${170-i*30},255,${0.13-i*0.02})`,
            boxShadow:`0 0 ${10+i*5}px rgba(0,${170-i*30},255,0.04) inset`,
            animation:`spin ${18+i*7}s linear infinite`,
            animationDirection:i%2?'reverse':'normal'
          }}/>
        ))}
        <div style={{position:'absolute',width:420,height:420,borderRadius:'50%',border:'1px dashed rgba(0,80,200,0.06)',animation:'spin 60s linear infinite'}}/>

        {/* Floating electrons — fills entire hero area */}
        <ElectronOrbitals />

        <div style={{position:'relative',zIndex:2}}>
          <div style={{
            fontSize:9,letterSpacing:4,color:'#00aaff',marginBottom:14,fontWeight:700,
            fontFamily:'Space Mono,monospace',
            textShadow:'0 0 20px rgba(0,170,255,0.5)',
          }}>⚡ SMART ELECTRICITY ANALYTICS · HYDERABAD</div>

          <div style={{
            fontFamily:'Orbitron,monospace',fontSize:44,fontWeight:900,letterSpacing:8,
            background:'linear-gradient(90deg, #c0e8ff 0%, #00d4ff 30%, #66eeff 50%, #00d4ff 70%, #c0e8ff 100%)',
            backgroundSize:'200% auto',
            WebkitBackgroundClip:'text',
            WebkitTextFillColor:'transparent',
            backgroundClip:'text',
            animation:'heroTitleShimmer 4s linear infinite',
            marginBottom:10,
            filter:'drop-shadow(0 0 20px rgba(0,180,255,0.35))',
          }}>GRIDPULSE</div>

          <div style={{fontSize:13,color:'rgba(160,210,255,0.5)',letterSpacing:2.5,marginBottom:40,fontFamily:'Space Mono,monospace'}}>
            See the energy your meters never showed you
          </div>

          <div style={{display:'flex',gap:30,justifyContent:'center',flexWrap:'wrap',marginBottom:38}}>
            {[[String(householdCount),'Households','#00d4ff'],[hourlyReadings.toLocaleString('en-IN'),'Hourly Readings','#0099ff'],[anomalyRate,'Anomaly Rate','#0077ff'],['5','AI/ML Models','#00bbff']].map(([n,l,c])=>(
              <div key={l} style={{
                background:`radial-gradient(circle at center, ${c}0c 0%, transparent 70%)`,
                padding:'10px 18px',borderRadius:10,
                border:`1px solid ${c}25`,
              }}>
                <div style={{fontFamily:'Orbitron,monospace',fontSize:28,fontWeight:700,color:c,textShadow:`0 0 18px ${c}77`}}>{n}</div>
                <div style={{fontSize:9,letterSpacing:2,color:'rgba(150,200,255,0.5)',marginTop:4}}>{l}</div>
              </div>
            ))}
          </div>

          <div style={{display:'flex',gap:14,justifyContent:'center'}}>
            {[['⚡ LAUNCH DASHBOARD','city','#00d4ff'],['VIEW ANALYTICS','analytics','#0088ff']].map(([t,p,c])=>(
              <button key={p} onClick={()=>setPage(p)} style={{
                background:`linear-gradient(135deg,${c}20,${c}08)`,
                border:`1px solid ${c}`,color:c,
                fontFamily:'Orbitron,monospace',fontSize:10,fontWeight:700,letterSpacing:2,
                padding:'13px 32px',borderRadius:6,cursor:'pointer',
                transition:'all 0.3s',textTransform:'uppercase',
              }}
                onMouseEnter={e=>{e.currentTarget.style.boxShadow=`0 0 28px ${c}55, inset 0 0 12px ${c}15`;e.currentTarget.style.transform='translateY(-3px) scale(1.03)'}}
                onMouseLeave={e=>{e.currentTarget.style.boxShadow='none';e.currentTarget.style.transform='none'}}
              >{t}</button>
            ))}
          </div>
        </div>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10,marginTop:14}}>
        <Stat label="Total Consumption" value={`${safeKpis.total_kwh}`} unit="kWh today" live />
        <Stat label="Grid Stress" value={`${Math.round(safeKpis.grid_stress)}%`} unit="Current load" color="#ffaa00" live />
        <Stat label="Active Alerts" value={activeAlerts} unit="Requires attention" color="#ff4444" live />
        <Stat label="Carbon Today" value={Math.round(safeKpis.total_kwh*0.82)} unit="kg CO₂ (0.82/kWh)" color="#00ff88" live />
      </div>
    </div>
  )
}

// ─── PAGE 2: City ─────────────────────────────────────────────────────────────
function PageCity() {
  const { filters, setFilter, wsConnected, gridPulse, getLiveKwh } = useGridStore()
  const safeGridPulse = normalizeGridPulse(gridPulse)

  const hotHH = HH.reduce((best,hh,i)=>{
    const k=getLiveKwh(i+1)||hh.avgKwh
    return k>best.kwh?{...hh,kwh:k,idx:i}:best
  },{kwh:0})

  const effHH = [...HH].sort((a,b)=>b.effScore-a.effScore)[0]
  const zoneBreakdown = ['North','South','East','West'].map((z) => {
    const value = HH
      .map((hh, i) => ({ hh, kwh: getLiveKwh(i + 1) || hh.avgKwh }))
      .filter(({ hh }) => hh.zone === z)
      .reduce((sum, item) => sum + item.kwh, 0)
    return [z, Math.round(value * 10) / 10]
  })
  const maxZoneValue = Math.max(1, ...zoneBreakdown.map(([, v]) => v))

  return (
    <div style={{padding:16}}>
      <ST>City Dashboard — Smart Meter Network</ST>
      <div style={{display:'grid',gridTemplateColumns:'1fr 270px',gap:12}}>
        <Panel style={{padding:14}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10,flexWrap:'wrap',gap:6}}>
            <div style={{display:'flex',alignItems:'center',gap:10}}>
              <div style={{fontSize:10,color:'rgba(224,244,255,0.5)'}}>CITY VIEW — <span style={{color:'#00ffcc'}}>{String(filters.hour).padStart(2,'0')}:00 IST</span></div>
              {/* LIVE badge */}
              <div style={{display:'flex',alignItems:'center',gap:4,fontSize:8,fontWeight:700,letterSpacing:1,padding:'2px 7px',borderRadius:3,background:wsConnected?'rgba(0,255,136,0.15)':'rgba(100,100,100,0.15)',border:`1px solid ${wsConnected?'#00ff88':'#666'}`,color:wsConnected?'#00ff88':'#888'}}>
                <span style={{width:5,height:5,borderRadius:'50%',background:wsConnected?'#00ff88':'#666',animation:wsConnected?'wsLivePulse 1.5s ease-in-out infinite':undefined,display:'inline-block'}}/>
                LIVE
              </div>
            </div>
            <div style={{display:'flex',gap:5}}>
              {['all','North','South','East','West'].map(z=>(
                <button key={z} onClick={()=>setFilter('zone',z)} style={{background:filters.zone===z?'rgba(0,212,255,0.12)':'transparent',border:`1px solid ${filters.zone===z?'#00d4ff':'rgba(0,212,255,0.15)'}`,color:filters.zone===z?'#00d4ff':'rgba(224,244,255,0.5)',fontSize:9,padding:'4px 8px',borderRadius:3,cursor:'pointer',transition:'all 0.2s'}}>{z==='all'?'ALL':z}</button>
              ))}
            </div>
          </div>
          <Suspense fallback={<Skeleton h={280}/>}>
            <CityCanvas3D filterZone={filters.zone} hour={filters.hour}/>
          </Suspense>
          <div style={{marginTop:12}}>
            <div style={{display:'flex',justifyContent:'space-between',fontSize:9,color:'rgba(224,244,255,0.4)',marginBottom:4}}>
              {['0:00','6:00','12:00','18:00','24:00'].map(t=><span key={t}>{t}</span>)}
            </div>
            <input type="range" min={0} max={23} value={filters.hour} onChange={e=>setFilter('hour',parseInt(e.target.value))} style={{width:'100%',accentColor:'#00d4ff'}}/>
          </div>
        </Panel>

        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          {/* Live grid pulse stats */}
          <Stat label="Grid Total Now" value={`${safeGridPulse ? safeGridPulse.total_kwh_now.toFixed(1) : 847} kWh`} unit="Live aggregate" live />
          <Stat label="Grid Stress" value={`${safeGridPulse ? Math.round(safeGridPulse.grid_stress_pct) : 68}%`} unit="Real-time" color="#ffaa00" live />

          {/* Hottest household card */}
          <Panel style={{padding:12}}>
            <div style={{fontSize:9,letterSpacing:1,color:'rgba(224,244,255,0.4)',marginBottom:6}}>🔥 HOTTEST RIGHT NOW</div>
            <div style={{fontFamily:'Orbitron,monospace',fontSize:11,color:'#ff4444'}}>{hotHH.id}</div>
            <div style={{fontSize:10,color:'rgba(224,244,255,0.7)',marginTop:2}}>{hotHH.name}</div>
            <div style={{fontFamily:'Orbitron,monospace',fontSize:16,color:'#ff4444',marginTop:4}}>{hotHH.kwh?.toFixed(2)} kWh</div>
          </Panel>

          {/* Most efficient card */}
          <Panel style={{padding:12}}>
            <div style={{fontSize:9,letterSpacing:1,color:'rgba(224,244,255,0.4)',marginBottom:6}}>✅ MOST EFFICIENT TODAY</div>
            <div style={{fontFamily:'Orbitron,monospace',fontSize:11,color:'#00ff88'}}>{effHH.id}</div>
            <div style={{fontSize:10,color:'rgba(224,244,255,0.7)',marginTop:2}}>{effHH.name}</div>
            <div style={{fontFamily:'Orbitron,monospace',fontSize:16,color:'#00ff88',marginTop:4}}>Score: {effHH.effScore}</div>
          </Panel>

          <Panel style={{padding:12}}>
            <div style={{fontSize:9,letterSpacing:1,color:'rgba(224,244,255,0.4)',marginBottom:8}}>ZONE BREAKDOWN</div>
            {zoneBreakdown.map(([z,v])=>(
              <div key={z} style={{marginBottom:8}}>
                <div style={{display:'flex',justifyContent:'space-between',fontSize:10,marginBottom:3}}>
                  <span style={{color:'rgba(224,244,255,0.6)'}}>{z}</span>
                  <span style={{color:'#00d4ff',fontFamily:'Orbitron,monospace',fontSize:9}}>{v} kWh</span>
                </div>
                <div style={{height:4,background:'rgba(255,255,255,0.08)',borderRadius:2}}>
                  <div style={{height:'100%',width:`${v/maxZoneValue*100}%`,background:'#00d4ff',borderRadius:2,transition:'width 0.6s ease'}}/>
                </div>
              </div>
            ))}
          </Panel>
        </div>
      </div>
    </div>
  )
}

// ─── PAGE 3: Analytics ────────────────────────────────────────────────────────
function PageAnalytics() {
  const hours=Array.from({length:24},(_,i)=>`${i}h`)
  let actual=[],forecast=[],upper=[],lower=[]
  for(let i=0;i<24;i++){
    let v=0;HH.forEach((_,hi)=>v+=getHourly(hi,i));v=parseFloat(v.toFixed(1));actual.push(v)
    const f=parseFloat((v+(sr(99,i)-0.5)*4).toFixed(1));forecast.push(f);upper.push(parseFloat((f+3).toFixed(1)));lower.push(Math.max(0,parseFloat((f-3).toFixed(1))))
  }
  const segments=['Night Heavy User','Morning Spiker','Steady Industrial','Efficient Daytime','Weekend Anomaly']
  const segColors=['#00d4ff','#00ffcc','#ffaa00','#00ff88','#ff4444']
  const bubbleDS=segments.map((s,si)=>({label:s,data:HH.filter(h=>h.segment===s).map((h,i)=>({x:h.avgKwh,y:h.effScore,r:7+i*1.5})),backgroundColor:segColors[si]+'44',borderColor:segColors[si],borderWidth:1.5}))

  return (
    <div style={{padding:16}}>
      <ST>Analytics — AI-Powered Energy Intelligence</ST>

      {/* AI explainer banner */}
      <div style={{background:'linear-gradient(135deg,rgba(0,212,255,0.08),rgba(0,255,204,0.05))',border:'1px solid rgba(0,212,255,0.25)',borderRadius:10,padding:'14px 18px',marginBottom:12,display:'flex',gap:16,flexWrap:'wrap'}}>
        <div style={{flex:1,minWidth:200}}>
          <div style={{fontFamily:'Orbitron,monospace',fontSize:10,fontWeight:700,color:'#00ffcc',marginBottom:6,letterSpacing:1}}>🤖 HOW AI WORKS HERE</div>
          <div style={{display:'flex',flexDirection:'column',gap:5}}>
            {[
              ['🔮','Predicts tomorrow\'s electricity demand 24 hours ahead — so the grid never gets surprised'],
              ['🚨','Automatically spots unusual spikes or faults — like a security camera for your meter'],
              ['👥','Groups households by behaviour — night owls, morning users, steady factories'],
              ['⚡','Flags hours likely to overload the grid before they happen'],
              ['💸','Estimates your exact monthly bill and suggests the cheapest tariff plan'],
            ].map(([icon,text])=>(
              <div key={icon} style={{display:'flex',gap:8,alignItems:'flex-start'}}>
                <span style={{fontSize:13,flexShrink:0}}>{icon}</span>
                <span style={{fontSize:10,color:'rgba(224,244,255,0.7)',lineHeight:1.4}}>{text}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,alignSelf:'center'}}>
          {[['94.2%','Overall AI Accuracy','#00ff88'],['1,080','Anomalies Caught (60 days)','#ff4444'],['7.8%','Forecast Error Rate','#ffaa00'],['₹38','Avg Bill Estimate Error','#00d4ff']].map(([v,l,c])=>(
            <div key={l} style={{textAlign:'center',background:'rgba(0,0,0,0.2)',borderRadius:6,padding:'8px 12px'}}>
              <div style={{fontFamily:'Orbitron,monospace',fontSize:18,fontWeight:700,color:c}}>{v}</div>
              <div style={{fontSize:8,color:'rgba(224,244,255,0.4)',marginTop:2,lineHeight:1.3}}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:8,marginBottom:12}}>
        <Stat label="Avg Daily Usage" value="56.4" unit="kWh per household"/>
        <Stat label="Anomalies Flagged" value="1,080" unit="5% of readings" color="#ff4444"/>
        <Stat label="Peak Demand Hour" value="19:00" unit="7–10pm danger zone" color="#ffaa00"/>
        <Stat label="AI Accuracy" value="94.2%" unit="Across all 5 models" color="#00ff88"/>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:12}}>
        <Panel style={{padding:14}}>
          <ST>24-Hour Demand Forecast</ST>
          <div style={{fontSize:9,color:'rgba(224,244,255,0.4)',marginBottom:8}}>AI predicts electricity demand for tomorrow — solid line = actual, dashed = AI forecast</div>
          <div style={{height:150}}>
            <Line data={{labels:hours,datasets:[
              {label:'Actual',data:actual,borderColor:'#00d4ff',borderWidth:2,fill:false,pointRadius:0,tension:0.4},
              {label:'AI Forecast',data:forecast,borderColor:'#00ffcc',borderWidth:1.5,fill:false,pointRadius:0,tension:0.4,borderDash:[4,3]},
              {label:'Upper',data:upper,borderColor:'transparent',fill:'+1',backgroundColor:'rgba(0,255,204,0.08)',pointRadius:0},
              {label:'Lower',data:lower,borderColor:'transparent',fill:false,pointRadius:0},
            ]}} options={{...CD,plugins:{legend:{labels:{color:'#8899aa',font:{size:8},boxWidth:8,padding:4}}}}}/>
          </div>
        </Panel>

        <Panel style={{padding:14}}>
          <ST>Anomaly Detection</ST>
          <div style={{fontSize:9,color:'rgba(224,244,255,0.4)',marginBottom:8}}>Red bars = unusual consumption flagged by AI. Could be equipment fault, theft, or surge.</div>
          <div style={{height:150}}>
            <Bar data={{labels:hours,datasets:[{
              data:actual.map((v,i)=>parseFloat((v+sr(42,i)*3).toFixed(1))),
              backgroundColor:actual.map((v,i)=>(v+sr(42,i)*3)>14?'#ff444488':'rgba(0,212,255,0.3)'),
              borderColor:actual.map((v,i)=>(v+sr(42,i)*3)>14?'#ff4444':'#00d4ff'),borderWidth:1,
            }]}} options={CD}/>
          </div>
        </Panel>

        <Panel style={{padding:14}}>
          <ST>Household Behaviour Groups</ST>
          <div style={{fontSize:9,color:'rgba(224,244,255,0.4)',marginBottom:8}}>AI clusters households by usage patterns. Each bubble = one household. Bigger = higher usage.</div>
          <div style={{height:170}}>
            <Bubble data={{datasets:bubbleDS}} options={{...CD,
              plugins:{legend:{labels:{color:'#8899aa',font:{size:8},boxWidth:8,padding:4}}},
              scales:{x:{...CD.scales.x,title:{display:true,text:'Avg kWh/hour',color:'#445566',font:{size:9}}},y:{...CD.scales.y,title:{display:true,text:'Efficiency Score',color:'#445566',font:{size:9}}}}
            }}/>
          </div>
        </Panel>

        <Panel style={{padding:14}}>
          <ST>AI Models Running Live</ST>
          {[
            ['🔮','Demand Forecasting',   'Predicts next 24hrs of usage',              91.4,'#00ff88'],
            ['🚨','Anomaly Detection',    'Spots faults & unusual spikes',              96.8,'#00ff88'],
            ['👥','Usage Profiling',      'Groups households by behaviour',             89.2,'#ffaa00'],
            ['⚡','Peak Load Prediction', 'Warns before grid overload',                 97.1,'#00ff88'],
            ['💸','Bill Estimation',      'Predicts bill & best tariff plan',           94.5,'#00ff88'],
          ].map(([icon,name,desc,acc,c])=>(
            <div key={name} style={{marginBottom:6,background:'rgba(0,212,255,0.04)',border:'1px solid rgba(0,212,255,0.1)',borderRadius:6,padding:'7px 10px'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:10,fontWeight:600,color:'#e0f4ff',marginBottom:1}}>{icon} {name}</div>
                  <div style={{fontSize:9,color:'rgba(224,244,255,0.45)'}}>{desc}</div>
                </div>
                <div style={{fontFamily:'Orbitron,monospace',fontSize:14,fontWeight:700,color:c,marginLeft:8}}>{acc}%</div>
              </div>
              <div style={{height:3,background:'rgba(255,255,255,0.06)',borderRadius:2,marginTop:5}}>
                <div style={{height:'100%',width:`${acc}%`,background:c,borderRadius:2}}/>
              </div>
            </div>
          ))}
        </Panel>
      </div>

      <Panel style={{padding:14,minHeight:200}}>
        <Suspense fallback={<Skeleton h={140}/>}>
          <AIInsightFeed/>
        </Suspense>
      </Panel>
    </div>
  )
}

// ─── PAGE 4: Heatmap ──────────────────────────────────────────────────────────
function PageHeatmap() {
  const [hhType, setHhType] = useState('Residential')
  const [hasSolar, setHasSolar] = useState(false)
  return (
    <div style={{padding:16}}>
      <ST>Heatmap Explorer — 3D Terrain</ST>
      <div style={{display:'flex',gap:8,marginBottom:12,flexWrap:'wrap',alignItems:'center'}}>
        {['Residential','Commercial','Industrial'].map(t=>(
          <button key={t} onClick={()=>setHhType(t)} style={{background:hhType===t?'rgba(0,212,255,0.15)':'rgba(0,212,255,0.05)',border:`1px solid ${hhType===t?'#00d4ff':'rgba(0,212,255,0.15)'}`,color:hhType===t?'#00d4ff':'rgba(224,244,255,0.5)',fontSize:10,padding:'5px 12px',borderRadius:4,cursor:'pointer',transition:'all 0.2s'}}>{t}</button>
        ))}
        <label style={{fontSize:10,color:'rgba(224,244,255,0.6)',display:'flex',alignItems:'center',gap:6}}>
          <input type="checkbox" checked={hasSolar} onChange={e=>setHasSolar(e.target.checked)} style={{accentColor:'#00ff88'}}/>
          Solar panels
        </label>
      </div>
      <Panel style={{padding:14}}>
        <Suspense fallback={<Skeleton h={360}/>}>
          <HeatmapTerrain hhType={hhType} hasSolar={hasSolar}/>
        </Suspense>
      </Panel>
      <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginTop:12}}>
        <Stat label="Hottest Hour" value="19:00" unit="Fri avg 5.2 kWh" color="#ff4444"/>
        <Stat label="Coolest Hour" value="03:00" unit="Mon avg 0.3 kWh" color="#00d4ff"/>
        <Stat label="Weekend vs Weekday" value="-40%" unit="Commercial reduction" color="#ffaa00"/>
      </div>
    </div>
  )
}

// ─── PAGE 5: Comparison ───────────────────────────────────────────────────────
function PageComparison() {
  const { setPage, setSelectedHousehold } = useGridStore()
  const avg = HH.reduce((a,h)=>a+h.avgKwh,0)/HH.length
  const highestConsumer = HH.reduce((best, hh) => (hh.avgKwh > best.avgKwh ? hh : best), HH[0])
  const mostEfficient = HH.reduce((best, hh) => (hh.effScore > best.effScore ? hh : best), HH[0])
  const solarCount = HH.filter((hh) => hh.solar).length
  return (
    <div style={{padding:16}}>
      <ST>Household Comparison</ST>
      <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:8,marginBottom:12}}>
        <Stat label="Highest Consumer" value={highestConsumer.id} unit={`${highestConsumer.avgKwh.toFixed(1)} kWh avg`} color="#ff4444"/>
        <Stat label="Most Efficient" value={mostEfficient.id} unit={`Score: ${mostEfficient.effScore}`} color="#00ff88"/>
        <Stat label="Solar Households" value={String(solarCount)} unit="15-20% savings" color="#00ffcc"/>
        <Stat label="Network Avg" value={`${avg.toFixed(1)} kWh`} unit="Per hour peak"/>
      </div>
      <Panel style={{padding:14,marginBottom:12}}>
        <div style={{height:220}}>
          <Bar data={{labels:HH.map(h=>h.id),datasets:[
            {label:'Avg kWh',data:HH.map(h=>h.avgKwh),backgroundColor:HH.map(h=>h.type==='Industrial'?'rgba(255,170,0,0.5)':h.type==='Commercial'?'rgba(0,255,204,0.5)':'rgba(0,212,255,0.5)'),borderColor:HH.map(h=>h.type==='Industrial'?'#ffaa00':h.type==='Commercial'?'#00ffcc':'#00d4ff'),borderWidth:1.5},
            {label:'Avg',data:Array(HH.length).fill(avg),type:'line',borderColor:'#ff444499',borderWidth:1,borderDash:[4,3],pointRadius:0,fill:false},
          ]}} options={{...CD,scales:{x:{...CD.scales.x,ticks:{...CD.scales.x.ticks,autoSkip:false,maxRotation:45}},y:CD.scales.y},plugins:{legend:{labels:{color:'#8899aa',font:{size:9},boxWidth:8,padding:8}}}}}/>
        </div>
      </Panel>
      <Panel>
        <table style={{width:'100%',borderCollapse:'collapse',fontSize:11}}>
          <thead>
            <tr>{['ID','Name','Type','Zone','Avg kWh','Eff Score','Tariff','Solar','Segment'].map(h=>(
              <th key={h} style={{fontSize:9,letterSpacing:1,textTransform:'uppercase',color:'rgba(224,244,255,0.35)',padding:'8px 10px',textAlign:'left',borderBottom:'1px solid rgba(0,212,255,0.1)',fontWeight:500}}>{h}</th>
            ))}</tr>
          </thead>
          <tbody>
            {HH.map((hh,i)=>{
              const ec=hh.effScore>=71?'#00ff88':hh.effScore>=40?'#ffaa00':'#ff4444'
              const tc=hh.type==='Industrial'?'#ffaa00':hh.type==='Commercial'?'#00ffcc':'#00d4ff'
              return (
                <tr key={hh.id} onClick={()=>{setSelectedHousehold(i);setPage('detail')}} style={{cursor:'pointer'}} onMouseEnter={e=>e.currentTarget.style.background='rgba(0,212,255,0.04)'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                  <td style={{padding:'8px 10px',fontFamily:'Orbitron,monospace',fontSize:10,color:'#00d4ff',borderBottom:'1px solid rgba(0,212,255,0.04)'}}>{hh.id}</td>
                  <td style={{padding:'8px 10px',borderBottom:'1px solid rgba(0,212,255,0.04)',color:'rgba(224,244,255,0.85)'}}>{hh.name}</td>
                  <td style={{padding:'8px 10px',borderBottom:'1px solid rgba(0,212,255,0.04)'}}><span style={{fontSize:8,padding:'2px 6px',borderRadius:3,background:`${tc}22`,color:tc,border:`1px solid ${tc}44`}}>{hh.type[0]}</span></td>
                  <td style={{padding:'8px 10px',borderBottom:'1px solid rgba(0,212,255,0.04)',color:'rgba(224,244,255,0.6)'}}>{hh.zone}</td>
                  <td style={{padding:'8px 10px',fontFamily:'Orbitron,monospace',fontSize:10,color:'#00d4ff',borderBottom:'1px solid rgba(0,212,255,0.04)'}}>{hh.avgKwh}</td>
                  <td style={{padding:'8px 10px',fontFamily:'Orbitron,monospace',fontSize:10,color:ec,borderBottom:'1px solid rgba(0,212,255,0.04)'}}>{hh.effScore}</td>
                  <td style={{padding:'8px 10px',fontSize:10,color:'rgba(224,244,255,0.5)',borderBottom:'1px solid rgba(0,212,255,0.04)'}}>{hh.tariff}</td>
                  <td style={{padding:'8px 10px',borderBottom:'1px solid rgba(0,212,255,0.04)',color:hh.solar?'#00ff88':'rgba(224,244,255,0.3)'}}>{hh.solar?'✓':'—'}</td>
                  <td style={{padding:'8px 10px',borderBottom:'1px solid rgba(0,212,255,0.04)'}}><span style={{fontSize:8,padding:'2px 6px',borderRadius:3,background:'rgba(0,212,255,0.12)',color:'#00d4ff',border:'1px solid rgba(0,212,255,0.3)'}}>{hh.segment.split(' ')[0]}</span></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Panel>
    </div>
  )
}

// ─── PAGE 6: Detail ───────────────────────────────────────────────────────────
function PageDetail() {
  const { selectedHousehold, setSelectedHousehold, liveReadings } = useGridStore()
  const { generating, progress, step, generate } = usePDFReport()
  const idx = selectedHousehold ?? 0
  const hh = HH[idx]
  const ec = hh.effScore>=71?'#00ff88':hh.effScore>=40?'#ffaa00':'#ff4444'
  const hourData = Array.from({length:24},(_,h)=>getHourly(idx,h))
  const tariffRate = TARIFF_RATES[hh.tariff] || TARIFF_RATES.Standard
  const billEst = Math.round(hh.avgKwh * 24 * 30 * tariffRate)
  const peakProb = Math.round(30+sr(idx,99)*60)

  // Overlay latest live reading for current hour
  const live = liveReadings[idx+1]
  const liveKwh = live?.length ? live[live.length-1].kwh : null

  return (
    <div style={{padding:16}}>
      <PDFProgressOverlay generating={generating} progress={progress} step={step}/>
      <ST>Household Detail — Model Outputs</ST>
      <div style={{display:'flex',gap:12,marginBottom:12,flexWrap:'wrap',alignItems:'center',justifyContent:'space-between'}}>
        <div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'center'}}>
          <select value={idx} onChange={e=>setSelectedHousehold(parseInt(e.target.value))} style={{background:'rgba(0,212,255,0.08)',border:'1px solid rgba(0,212,255,0.2)',color:'#e0f4ff',fontSize:10,padding:'6px 12px',borderRadius:4,minWidth:200}}>
            {HH.map((h,i)=><option key={i} value={i}>{h.id} — {h.name}</option>)}
          </select>
          <span style={{fontSize:10,color:'rgba(224,244,255,0.5)'}}>{hh.type} · {hh.zone} · {hh.tariff}</span>
          {hh.solar&&<span style={{fontSize:9,padding:'2px 7px',background:'rgba(0,255,136,0.12)',color:'#00ff88',border:'1px solid rgba(0,255,136,0.3)',borderRadius:3}}>☀ SOLAR</span>}
          {liveKwh&&<span style={{fontSize:9,padding:'2px 7px',background:'rgba(255,68,68,0.12)',color:'#ff4444',border:'1px solid rgba(255,68,68,0.3)',borderRadius:3,fontFamily:'Orbitron,monospace'}}>LIVE: {liveKwh.toFixed(2)} kWh</span>}
        </div>
        <button onClick={()=>generate(idx)} style={{background:'rgba(0,212,255,0.12)',border:'1px solid rgba(0,212,255,0.4)',color:'#00d4ff',fontSize:10,fontWeight:600,padding:'7px 16px',borderRadius:5,cursor:'pointer',display:'flex',alignItems:'center',gap:6}}>
          📄 Download Report
        </button>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:8,marginBottom:12}}>
        <Stat label="Avg kWh/day" value={Math.round(hh.avgKwh*24)} unit={hh.type}/>
        <Stat label="Efficiency" value={hh.effScore} unit="/100" color={ec}/>
        <Stat label="Monthly Bill" value={`₹${billEst.toLocaleString()}`} unit={`${hh.tariff} tariff`} color="#00ffcc"/>
        <Stat label="Carbon/day" value={Math.round(hh.avgKwh*24*0.82)} unit="kg CO₂" color="#00ff88"/>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
        <Panel style={{padding:14}}>
          <ST>Hourly Consumption Today</ST>
          <div style={{height:160}}>
            <Line data={{labels:Array.from({length:24},(_,i)=>`${i}h`),datasets:[{data:hourData,borderColor:'#00d4ff',backgroundColor:'rgba(0,212,255,0.08)',fill:true,tension:0.4,pointRadius:2,borderWidth:2,pointBackgroundColor:hourData.map(v=>v>4?'#ff4444':'#00d4ff')}]}} options={CD}/>
          </div>
        </Panel>

        <Panel style={{padding:14}}>
          <ST>Appliance Breakdown</ST>
          <div style={{height:160}}>
            <Doughnut data={(() => {
              const apps=hh.type==='Residential'?[['AC',35],['Heating',20],['Lighting',15],['Appliances',18],['Misc',12]]:hh.type==='Commercial'?[['HVAC',42],['Lighting',28],['Equipment',20],['Misc',10]]:[['Machinery',58],['HVAC',18],['Lighting',12],['Office',7],['Misc',5]]
              return {labels:apps.map(a=>a[0]),datasets:[{data:apps.map(a=>a[1]),backgroundColor:['#00d4ff44','#00ffcc44','#ffaa0044','#00ff8844','#ff444444'],borderColor:['#00d4ff','#00ffcc','#ffaa00','#00ff88','#ff4444'],borderWidth:1.5}]}
            })()} options={{...CD,plugins:{legend:{position:'right',labels:{color:'#8899aa',font:{size:9},boxWidth:8,padding:6}}}}}/>
          </div>
        </Panel>

        <Panel style={{padding:14}}>
          <ST>ML Model Predictions</ST>
          {[
            ['DEMAND FORECAST (LSTM)',`Peak: 18:00–20:00 tonight · +${(sr(idx,1)*1.5+0.2).toFixed(1)} kWh vs yesterday`],
            ['PEAK CLASSIFIER (XGBOOST)',`Peak probability: ${peakProb}% · ${peakProb>70?'⚠ HIGH RISK':peakProb>50?'⚡ ELEVATED':'✓ LOW RISK'}`],
            ['BILL ESTIMATOR',`Month estimate: ₹${billEst.toLocaleString()} · ${hh.solar?'Green tariff optimal':hh.avgKwh<4?'Switch to Green tariff':'Current plan optimal'}`],
            ['CUSTOMER SEGMENT',`${hh.segment} · Confidence: 87% · ${hh.zone} Zone`],
          ].map(([name,detail])=>(
            <div key={name} style={{marginBottom:8,background:'rgba(0,212,255,0.04)',border:'1px solid rgba(0,212,255,0.1)',borderRadius:6,padding:'9px 11px'}}>
              <div style={{fontFamily:'Orbitron,monospace',fontSize:8,fontWeight:700,letterSpacing:1,color:'#00ffcc',marginBottom:3}}>{name}</div>
              <div style={{fontSize:10,color:'rgba(224,244,255,0.7)'}}>{detail}</div>
            </div>
          ))}
        </Panel>

        <Panel style={{padding:14}}>
          <ST>Billing History (6M)</ST>
          <div style={{height:160}}>
            <Bar data={{labels:['Oct','Nov','Dec','Jan','Feb','Mar'],datasets:[{data:[0,1,2,3,4,5].map(i=>Math.round(billEst*(0.8+sr(idx,i)*0.4))),backgroundColor:'rgba(0,255,204,0.25)',borderColor:'#00ffcc',borderWidth:1.5}]}} options={{...CD,scales:{x:CD.scales.x,y:{...CD.scales.y,ticks:{...CD.scales.y.ticks,callback:v=>'₹'+v.toLocaleString()}}}}}/>
          </div>
        </Panel>
      </div>
    </div>
  )
}

// ─── PAGE 7: Efficiency ───────────────────────────────────────────────────────
function PageEfficiency() {
  const { setPage, setSelectedHousehold } = useGridStore()
  // Sparkline data per household (7-day scores)
  const getSparkline = (idx) => Array.from({length:7},(_,d)=>HH[idx].effScore+Math.round((sr(idx,d)-0.5)*8))
  const greenCount = HH.filter((hh) => hh.effScore >= 71).length
  const amberCount = HH.filter((hh) => hh.effScore >= 40 && hh.effScore <= 70).length
  const criticalCount = HH.filter((hh) => hh.effScore < 40).length
  const networkAvg = (HH.reduce((sum, hh) => sum + hh.effScore, 0) / HH.length).toFixed(1)
  const mostImproved = HH.reduce((best,hh,i)=>{
    const spark=getSparkline(i)
    const improvement=spark[6]-spark[0]
    return improvement>best.improvement?{...hh,improvement,idx:i}:best
  },{improvement:-Infinity})

  return (
    <div style={{padding:16}}>
      <ST>Efficiency Scorecard — All Households</ST>
      <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:8,marginBottom:14}}>
        <Stat label="Green (71–100)" value={String(greenCount)} unit="Households" color="#00ff88"/>
        <Stat label="Amber (40–70)" value={String(amberCount)} unit="Households" color="#ffaa00"/>
        <Stat label="Critical (0–39)" value={String(criticalCount)} unit="Households" color="#ff4444"/>
        <Stat label="Network Avg" value={networkAvg} unit="Efficiency score"/>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:10}}>
        {HH.map((hh,i)=>{
          const color=hh.effScore>=71?'#00ff88':hh.effScore>=40?'#ffaa00':'#ff4444'
          const r=44,circ=2*Math.PI*r,offset=circ*(1-hh.effScore/100)
          const spark=getSparkline(i)
          const sparkMax=Math.max(...spark),sparkMin=Math.min(...spark)
          const isMostImproved=mostImproved.idx===i
          return (
            <Panel key={hh.id} style={{padding:'12px 8px',display:'flex',flexDirection:'column',alignItems:'center',gap:4,cursor:'pointer',transition:'all 0.3s',position:'relative'}}
              onClick={()=>{setSelectedHousehold(i);setPage('detail')}}
              onMouseEnter={e=>e.currentTarget.style.borderColor=color}
              onMouseLeave={e=>e.currentTarget.style.borderColor='rgba(0,212,255,0.2)'}
            >
              {isMostImproved&&(
                <div style={{position:'absolute',top:-8,left:'50%',transform:'translateX(-50%)',fontSize:9,fontWeight:700,padding:'2px 8px',borderRadius:10,background:'rgba(0,255,136,0.15)',color:'#00ff88',border:'1px solid rgba(0,255,136,0.4)',whiteSpace:'nowrap',letterSpacing:0.5}}>🏆 TOP IMPROVED</div>
              )}
              {/* Arc gauge */}
              <svg viewBox="0 0 100 64" style={{width:90,overflow:'visible'}}>
                <path d="M 10 60 A 44 44 0 1 1 90 60" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={10} strokeLinecap="round"/>
                <path d="M 10 60 A 44 44 0 1 1 90 60" fill="none" stroke={color} strokeWidth={10} strokeLinecap="round"
                  strokeDasharray={circ} strokeDashoffset={offset}
                  style={{filter:`drop-shadow(0 0 5px ${color}88)`,transition:'stroke-dashoffset 0.8s ease'}}/>
                <text x="50" y="46" textAnchor="middle" fontFamily="Orbitron,monospace" fontSize="14" fontWeight="700" fill={color}>{hh.effScore}</text>
              </svg>

              {/* Sparkline 7-day */}
              <svg viewBox={`0 0 60 20`} style={{width:60,height:20}}>
                {spark.map((v,si)=>{
                  if(si===0)return null
                  const x1=(si-1)/6*58+1,y1=18-(spark[si-1]-sparkMin)/(sparkMax-sparkMin+1)*16
                  const x2=si/6*58+1,y2=18-(v-sparkMin)/(sparkMax-sparkMin+1)*16
                  return <line key={si} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={1.2} opacity={0.7}/>
                })}
              </svg>

              <div style={{fontSize:9,color:'rgba(224,244,255,0.5)',textAlign:'center'}}>{hh.id}</div>
              <div style={{fontSize:8,color:'rgba(224,244,255,0.3)',textAlign:'center'}}>{hh.name.split(' ').slice(0,2).join(' ')}</div>
              <span style={{fontSize:8,padding:'1px 5px',borderRadius:3,background:`${color}22`,color,border:`1px solid ${color}44`}}>{hh.type[0]}</span>
            </Panel>
          )
        })}
      </div>

      {/* Fleet benchmark line label */}
      <div style={{marginTop:10,padding:'8px 14px',background:'rgba(0,212,255,0.05)',border:'1px solid rgba(0,212,255,0.1)',borderRadius:6,fontSize:10,color:'rgba(224,244,255,0.6)',display:'flex',alignItems:'center',gap:8}}>
        <div style={{width:20,height:2,background:'#00d4ff',borderRadius:1}}/>
        Fleet benchmark: {networkAvg} average · Click any gauge to open household detail
      </div>
    </div>
  )
}

// ─── PAGE 8: Grid Stress ──────────────────────────────────────────────────────
function PageStress() {
  const { kpis, alerts, gridPulse, acknowledgeAlert, resolveAlert, reopenAlert } = useGridStore()
  const safeKpis = normalizeKpis(kpis)
  const safeGridPulse = normalizeGridPulse(gridPulse)
  const stress = safeGridPulse ? Math.round(safeGridPulse.grid_stress_pct) : Math.round(safeKpis.grid_stress)
  const [simStress, setSimStress] = useState(stress)
  const displayStress = simStress
  const [alertFilter, setAlertFilter] = useState('open')
  const color = displayStress>=90?'#ff4444':displayStress>=75?'#ff8800':displayStress>=50?'#ffaa00':'#00ff88'
  const statusText = displayStress>=90?'CRITICAL — Reduce load immediately':displayStress>=75?'HIGH STRESS — Monitor closely':displayStress>=50?'ELEVATED — Normal operations':'NOMINAL — Grid stable'
  const safeAlerts = (Array.isArray(alerts) ? alerts : []).filter((a) => a && typeof a === 'object')
  const visibleAlerts = safeAlerts.filter((a) => {
    const status = a.status || 'open'
    return alertFilter === 'all' ? true : status === alertFilter
  })

  const stressData=[22,18,15,14,18,32,45,58,65,70,74,72,68,65,70,72,75,80,85,82,78,68,55,40]
  const gaugeStart = -135
  const gaugeRange = 270

  return (
    <div style={{padding:16}}>
      <ST>Grid Stress Monitor</ST>
      <div style={{display:'grid',gridTemplateColumns:'1fr 300px',gap:12}}>
        <div>
          <Panel style={{padding:20,textAlign:'center',marginBottom:12}}>
            <div style={{fontSize:9,letterSpacing:2,color:'rgba(224,244,255,0.4)',marginBottom:8}}>CURRENT GRID STRESS LEVEL</div>
            <div style={{display:'flex',justifyContent:'center'}}>
              <svg viewBox="0 0 320 220" style={{maxWidth:320,width:'100%',height:200,overflow:'visible'}}>
                <path d={describeArc(160, 165, 105, gaugeStart, gaugeStart + gaugeRange)} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="20" strokeLinecap="round" />
                {[
                  [0, 50, '#00ff88'],
                  [50, 75, '#ffaa00'],
                  [75, 90, '#ff8800'],
                  [90, 100, '#ff4444'],
                ].map(([start, end, segmentColor]) => {
                  if (start >= displayStress) return null
                  const segmentEnd = Math.min(end, displayStress)
                  return (
                    <path
                      key={`${start}-${end}`}
                      d={describeArc(160, 165, 105, gaugeStart + (start / 100) * gaugeRange, gaugeStart + (segmentEnd / 100) * gaugeRange)}
                      fill="none"
                      stroke={segmentColor}
                      strokeWidth="20"
                      strokeLinecap="round"
                    />
                  )
                })}
                {Array.from({ length: 11 }, (_, i) => {
                  const angle = gaugeStart + (i / 10) * gaugeRange
                  const inner = polarToCartesian(160, 165, 88, angle)
                  const outer = polarToCartesian(160, 165, 122, angle)
                  const labelPoint = polarToCartesian(160, 165, 138, angle)
                  return (
                    <g key={i}>
                      <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="rgba(224,244,255,0.16)" strokeWidth="1.5" />
                      <text x={labelPoint.x} y={labelPoint.y + 4} textAnchor="middle" fontSize="9" fill="rgba(224,244,255,0.36)">
                        {i * 10}%
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>
            <div style={{fontFamily:'Orbitron,monospace',fontSize:40,fontWeight:900,marginTop:-10,color:color,textShadow:`0 0 20px ${color}66`,transition:'color 0.6s'}}>{displayStress}%</div>
            <div style={{fontSize:11,letterSpacing:1,marginTop:4,color,transition:'color 0.6s'}}>{statusText}</div>
            <input type="range" min={0} max={100} value={simStress} onChange={e=>setSimStress(parseInt(e.target.value))} style={{width:'70%',marginTop:16,accentColor:'#00d4ff'}}/>
            <div style={{fontSize:9,color:'rgba(224,244,255,0.3)',marginTop:4}}>Simulate grid load →</div>
            {safeGridPulse && <div style={{marginTop:8,fontSize:10,color:'rgba(224,244,255,0.5)'}}>Live: {safeGridPulse.active_anomalies} active anomalies · Peak: HH-{String(safeGridPulse.peak_household_id).padStart(2,'0')}</div>}
          </Panel>
          <Panel style={{padding:14}}>
            <ST>24H Stress Trend</ST>
            <div style={{height:100,display:'grid',gridTemplateColumns:'repeat(24,minmax(0,1fr))',gap:4,alignItems:'end'}}>
              {stressData.map((value, index) => {
                const barColor = value >= 90 ? '#ff4444' : value >= 75 ? '#ff8800' : value >= 50 ? '#ffaa00' : '#00ff88'
                return (
                  <div key={`${index}-${value}`} style={{display:'flex',flexDirection:'column',justifyContent:'flex-end',alignItems:'center',height:'100%'}}>
                    <div title={`${index}:00 - ${value}%`} style={{width:'100%',height:`${Math.max(8, value)}%`,borderRadius:'4px 4px 0 0',background:`linear-gradient(180deg,${barColor},${barColor}88)`,boxShadow:`0 0 12px ${barColor}22`,transition:'height 0.3s ease'}} />
                    <div style={{fontSize:8,color:index % 6 === 0 ? 'rgba(224,244,255,0.45)' : 'transparent',marginTop:4}}>{index}h</div>
                  </div>
                )
              })}
            </div>
          </Panel>
        </div>

        <Panel style={{display:'flex',flexDirection:'column',overflow:'hidden'}}>
          <div style={{padding:'12px 14px',borderBottom:'1px solid rgba(0,212,255,0.15)'}}>
            <div style={{fontFamily:'Orbitron,monospace',fontSize:9,letterSpacing:1.5,color:'#00ffcc',marginBottom:8}}>⚡ LIVE ALERT FEED</div>
            <div style={{display:'flex',gap:6}}>
              {[
                ['open', 'Open'],
                ['acknowledged', 'Ack'],
                ['resolved', 'Resolved'],
                ['all', 'All'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setAlertFilter(key)}
                  style={{
                    fontSize: 8,
                    padding: '2px 7px',
                    borderRadius: 3,
                    cursor: 'pointer',
                    background: alertFilter === key ? 'rgba(0,212,255,0.16)' : 'transparent',
                    border: `1px solid ${alertFilter === key ? '#00d4ff' : 'rgba(0,212,255,0.2)'}`,
                    color: alertFilter === key ? '#00d4ff' : 'rgba(224,244,255,0.5)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div style={{overflowY:'auto',flex:1}}>
            {visibleAlerts.map(a=>{
              const severity = a.severity || 'info'
              const status = a.status || 'open'
              const c=severity==='critical'?'#ff4444':severity==='warning'?'#ffaa00':'#00d4ff'
              const statusColor = status === 'resolved' ? '#00ff88' : status === 'acknowledged' ? '#00d4ff' : '#ff8800'
              return (
                <div key={a.id || `${a.hh || 'HH'}-${a.time || 'now'}`} style={{display:'flex',gap:10,padding:'10px 12px',borderBottom:'1px solid rgba(0,212,255,0.05)',opacity:status==='resolved'?0.7:1}}>
                  <div style={{width:6,height:6,borderRadius:'50%',background:c,boxShadow:`0 0 4px ${c}`,marginTop:3,flexShrink:0}}/>
                  <div style={{flex:1}}>
                    <div style={{display:'flex',justifyContent:'space-between',marginBottom:2}}>
                      <span style={{fontSize:9,fontWeight:600,color:c,display:'flex',alignItems:'center',gap:6}}>
                        {a.type || 'ALERT'} · {a.hh || 'UNKNOWN'}
                        <span style={{fontSize:8,padding:'1px 6px',borderRadius:3,background:`${statusColor}22`,border:`1px solid ${statusColor}55`,color:statusColor,textTransform:'uppercase'}}>{status}</span>
                      </span>
                      <span style={{fontSize:9,color:'rgba(224,244,255,0.3)'}}>{a.time || '--:--'}</span>
                    </div>
                    <div style={{fontSize:10,color:'rgba(224,244,255,0.7)'}}>{a.message || 'No message'}</div>
                    <div style={{display:'flex',gap:6,marginTop:6}}>
                      {status === 'open' && (
                        <>
                          <button onClick={() => a.id && acknowledgeAlert(a.id, 'operator')} disabled={!a.id} style={{fontSize:8,padding:'2px 7px',borderRadius:3,cursor:a.id?'pointer':'not-allowed',background:'rgba(0,212,255,0.14)',border:'1px solid rgba(0,212,255,0.35)',color:'#00d4ff',opacity:a.id?1:0.5}}>Acknowledge</button>
                          <button onClick={() => a.id && resolveAlert(a.id, 'operator')} disabled={!a.id} style={{fontSize:8,padding:'2px 7px',borderRadius:3,cursor:a.id?'pointer':'not-allowed',background:'rgba(0,255,136,0.14)',border:'1px solid rgba(0,255,136,0.35)',color:'#00ff88',opacity:a.id?1:0.5}}>Resolve</button>
                        </>
                      )}
                      {status === 'acknowledged' && (
                        <button onClick={() => a.id && resolveAlert(a.id, 'operator')} disabled={!a.id} style={{fontSize:8,padding:'2px 7px',borderRadius:3,cursor:a.id?'pointer':'not-allowed',background:'rgba(0,255,136,0.14)',border:'1px solid rgba(0,255,136,0.35)',color:'#00ff88',opacity:a.id?1:0.5}}>Resolve</button>
                      )}
                      {status === 'resolved' && (
                        <button onClick={() => a.id && reopenAlert(a.id)} disabled={!a.id} style={{fontSize:8,padding:'2px 7px',borderRadius:3,cursor:a.id?'pointer':'not-allowed',background:'rgba(255,170,0,0.12)',border:'1px solid rgba(255,170,0,0.35)',color:'#ffaa00',opacity:a.id?1:0.5}}>Reopen</button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </Panel>
      </div>
    </div>
  )
}

// ─── Navigation ───────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  {page:'hero',label:'HERO',key:'1'},{page:'city',label:'CITY',key:'2'},
  {page:'analytics',label:'ANALYTICS',key:'3'},{page:'heatmap',label:'HEATMAP',key:'4'},
  {page:'comparison',label:'COMPARE',key:'5'},{page:'detail',label:'HOUSEHOLD',key:'6'},
  {page:'efficiency',label:'EFFICIENCY',key:'7'},{page:'stress',label:'GRID STRESS',key:'8'},
  {page:'globe',label:'🌍 GLOBE',key:'9'},
  {page:'leaderboard',label:'🏆 RANK',key:'0'},
  {page:'challenges',label:'🎯 QUESTS',key:'-'},
]

const PAGE_MAP = {
  hero:PageHero, city:PageCity, analytics:PageAnalytics, heatmap:PageHeatmap,
  comparison:PageComparison, detail:PageDetail, efficiency:PageEfficiency,
  stress:PageStress, profile:PageProfile,
  globe:PageGlobe, leaderboard:PageLeaderboard, challenges:PageChallenges,
}

// ─── Root App ─────────────────────────────────────────────────────────────────
export default function App() {
  const {
    currentPage, setPage, pageTransition,
    kpis, alerts, setKpis, sanitizeAlerts, wsConnected, lastWsUpdate,
    theme, toggleTheme,
    demoMode, toggleDemoMode,
    settings,
  } = useGridStore()

  // Start WebSocket live data
  useLiveData()

  const PageComponent = PAGE_MAP[currentPage] || PageHero
  const isDark = theme === 'dark'
  const safeKpis = normalizeKpis(kpis)
  const visualSettings = normalizeVisualSettings(settings)

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e) {
      if (e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||e.target.tagName==='SELECT') return
      
      const key = e.key
      if (key === '1') setPage('hero')
      if (key === '2') setPage('city')
      if (key === '3') setPage('analytics')
      if (key === '4') setPage('heatmap')
      if (key === '5') setPage('comparison')
      if (key === '6') setPage('detail')
      if (key === '7') setPage('efficiency')
      if (key === '8') setPage('stress')
      if (key === '9') setPage('globe')
      if (key === '0') setPage('leaderboard')
      if (key === '-') setPage('challenges')
      if (key === '=') setPage('profile')
      
      if (e.key.toLowerCase()==='d') toggleDemoMode()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setPage, toggleDemoMode])

  // Light mode CSS vars
  const lightVars = !isDark ? `
    :root {
      --bg-primary: #f0f4ff;
      --bg-panel: #ffffff;
      --accent: #0066cc;
      --text-primary: #0a0a1a;
    }
    body { background: #f0f4ff !important; }
    .panel-override { background: rgba(0,0,0,0.04) !important; border-color: rgba(0,102,204,0.2) !important; }
  ` : ''

  // Format live ticker
  const liveKwh = safeKpis.total_kwh.toFixed(1)
  const prevKwhRef = useRef(safeKpis.total_kwh)
  const [kwhDir, setKwhDir] = useState('▲')
  useEffect(() => {
    sanitizeAlerts()
  }, [sanitizeAlerts])

  useEffect(() => {
    const activeCount = (Array.isArray(alerts) ? alerts : []).filter((a) => a && a.status !== 'resolved').length
    if (activeCount !== safeKpis.active_alerts) {
      setKpis({ ...safeKpis, active_alerts: activeCount })
    }
  }, [alerts, safeKpis, setKpis])

  useEffect(() => {
    setKwhDir(safeKpis.total_kwh >= prevKwhRef.current ? '▲' : '▼')
    prevKwhRef.current = safeKpis.total_kwh
  }, [safeKpis.total_kwh])

  return (
    <div style={{ background: isDark?'#050a14':'#f0f4ff', minHeight:'100vh', color: isDark?'#e0f4ff':'#0a0a1a', fontFamily:'Inter,sans-serif', position:'relative', transition:'background 0.3s, color 0.3s' }}>

      {/* Grid background */}
      <div style={{position:'fixed',top:0,left:0,right:0,bottom:0,backgroundImage:'linear-gradient(rgba(0,212,255,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(0,212,255,0.04) 1px,transparent 1px)',backgroundSize:'40px 40px',pointerEvents:'none',zIndex:0,opacity:isDark?1:0.3}}/>

      {/* Scanline CRT overlay */}
      {visualSettings.scanlines && (
        <div style={{position:'fixed',top:0,left:0,width:'100vw',height:'100vh',background:'repeating-linear-gradient(0deg,rgba(0,0,0,0.03) 0px,rgba(0,0,0,0.03) 1px,transparent 1px,transparent 2px)',pointerEvents:'none',zIndex:9996,animation:'scanline 8s linear infinite',opacity:isDark?1:0.3}}/>
      )}

      {/* Ambient floating particles */}
      {!visualSettings.reducedMotion && <AmbientParticles speed={visualSettings.particleSpeed}/>}

      {/* Page transition wipe */}
      {pageTransition && !visualSettings.reducedMotion && (
        <div style={{position:'fixed',inset:0,zIndex:9995,pointerEvents:'none',background:'linear-gradient(90deg,transparent,rgba(0,212,255,0.12),transparent)',animation:'electricWipe 0.45s ease forwards'}}/>
      )}

      {/* Top Nav */}
      <nav style={{
        position:'sticky',top:0,zIndex:200,
        background: isDark
          ? 'linear-gradient(180deg,rgba(2,8,22,0.98),rgba(3,10,26,0.95))'
          : 'rgba(240,244,255,0.97)',
        backdropFilter:'blur(20px)',
        borderBottom:`1px solid ${isDark?'rgba(0,180,255,0.2)':'rgba(0,102,204,0.15)'}`,
        boxShadow: isDark ? '0 4px 32px rgba(0,0,0,0.5), 0 0 1px rgba(0,180,255,0.15)' : '0 2px 20px rgba(0,0,0,0.08)',
        padding:'0 14px',
        display:'flex',alignItems:'center',gap:4,height:54,
        flexWrap:'nowrap',overflowX:'auto',
      }}>

        {/* Logo */}
        <div style={{
          fontFamily:'Orbitron,monospace',fontSize:14,fontWeight:900,
          background:'linear-gradient(90deg,#00d4ff 0%,#0077ff 50%,#00aaff 100%)',
          WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent',
          letterSpacing:2.5,marginRight:10,flexShrink:0,
          filter:'drop-shadow(0 0 12px rgba(0,180,255,0.5))',
        }}>⚡ GRIDPULSE</div>

        {/* Separator */}
        <div style={{width:1,height:20,background:'rgba(0,180,255,0.15)',marginRight:6,flexShrink:0}}/>

        {/* Page buttons */}
        {NAV_ITEMS.map(({page,label,key})=>{
          const active = currentPage === page
          return (
            <button key={page} onClick={()=>setPage(page)} style={{
              position:'relative',
              background: active
                ? 'linear-gradient(135deg,rgba(0,180,255,0.18),rgba(0,100,255,0.08))'
                : 'transparent',
              border: `1px solid ${active ? '#00d4ff' : 'rgba(0,180,255,0.12)'}`,
              color: active ? '#00d4ff' : 'rgba(180,220,255,0.5)',
              fontFamily:'Space Mono,monospace',
              fontSize:9,fontWeight:active?700:400,
              padding:'5px 9px',borderRadius:6,cursor:'pointer',
              transition:'all 0.2s ease',
              whiteSpace:'nowrap',
              boxShadow: active
                ? '0 0 14px rgba(0,212,255,0.25), inset 0 0 8px rgba(0,212,255,0.06)'
                : 'none',
              letterSpacing:'0.5px',
            }}
              onMouseEnter={e=>{if(!active){e.currentTarget.style.borderColor='rgba(0,212,255,0.3)';e.currentTarget.style.color='rgba(200,235,255,0.8)';e.currentTarget.style.background='rgba(0,180,255,0.06)'}}}
              onMouseLeave={e=>{if(!active){e.currentTarget.style.borderColor='rgba(0,180,255,0.12)';e.currentTarget.style.color='rgba(180,220,255,0.5)';e.currentTarget.style.background='transparent'}}}
            >
              {/* Key badge */}
              <span style={{
                display:'inline-flex',alignItems:'center',justifyContent:'center',
                width:14,height:14,borderRadius:3,
                background: active ? 'rgba(0,212,255,0.2)' : 'rgba(255,255,255,0.06)',
                border: active ? '1px solid rgba(0,212,255,0.4)' : '1px solid rgba(255,255,255,0.1)',
                fontSize:7,fontWeight:700,color: active ? '#00d4ff' : 'rgba(180,220,255,0.3)',
                marginRight:5,fontFamily:'monospace',letterSpacing:0,
              }}>{key}</span>
              {label}
              {/* Active underline glow */}
              {active && <div style={{position:'absolute',bottom:-1,left:'10%',right:'10%',height:2,background:'linear-gradient(90deg,transparent,#00d4ff,transparent)',boxShadow:'0 0 6px #00d4ff'}}/>}
            </button>
          )
        })}

        {/* Spacer */}
        <div style={{flex:1}}/>

        {/* Live kWh ticker */}
        <div style={{
          display:'flex',alignItems:'center',gap:6,
          background:'rgba(0,0,0,0.3)',
          border:`1px solid ${kwhDir==='▲'?'rgba(255,68,68,0.3)':'rgba(0,255,136,0.25)'}`,
          borderRadius:6,padding:'4px 10px',flexShrink:0,
          boxShadow:`0 0 10px ${kwhDir==='▲'?'rgba(255,68,68,0.1)':'rgba(0,255,136,0.1)'}`,
        }}>
          <div style={{width:5,height:5,borderRadius:'50%',background:kwhDir==='▲'?'#ff4444':'#00ff88',boxShadow:`0 0 6px ${kwhDir==='▲'?'#ff4444':'#00ff88'}`,animation:'wsLivePulse 1.5s infinite'}}/>
          <span style={{fontSize:10,fontFamily:'Orbitron,monospace',color:kwhDir==='▲'?'#ff6666':'#00ff88',letterSpacing:0.5,fontWeight:700}}>{liveKwh} kWh</span>
          <span style={{fontSize:9,color:kwhDir==='▲'?'#ff4444':'#00ff88'}}>{kwhDir}</span>
        </div>

        {/* WS status pill */}
        <div style={{
          display:'flex',alignItems:'center',gap:5,
          background: wsConnected ? 'rgba(0,255,136,0.07)' : 'rgba(255,68,68,0.07)',
          border: `1px solid ${wsConnected?'rgba(0,255,136,0.3)':'rgba(255,68,68,0.3)'}`,
          borderRadius:20,padding:'4px 10px',flexShrink:0,
        }}>
          <div style={{width:6,height:6,borderRadius:'50%',background:wsConnected?'#00ff88':'#ff4444',boxShadow:`0 0 8px ${wsConnected?'#00ff88':'#ff4444'}`,animation:'wsLivePulse 2s infinite'}}/>
          <span style={{fontSize:8,fontWeight:700,letterSpacing:1,color:wsConnected?'#00ff88':'#ff4444',fontFamily:'Space Mono,monospace'}}>{wsConnected?'LIVE':'OFFLINE'}</span>
        </div>

        {/* Demo toggle — pill style */}
        <button onClick={toggleDemoMode} title="Demo Mode [D]" style={{
          background: demoMode ? 'rgba(255,170,0,0.15)' : 'rgba(255,255,255,0.04)',
          border: `1px solid ${demoMode?'rgba(255,170,0,0.5)':'rgba(255,255,255,0.1)'}`,
          color: demoMode ? '#ffaa00' : 'rgba(180,210,255,0.35)',
          fontSize:9,padding:'5px 10px',borderRadius:6,cursor:'pointer',flexShrink:0,
          fontFamily:'Space Mono,monospace',fontWeight:700,letterSpacing:1,
          transition:'all 0.2s',
          boxShadow: demoMode ? '0 0 12px rgba(255,170,0,0.2)' : 'none',
          animation: demoMode ? 'demoGlow 2s ease-in-out infinite' : 'none',
        }}>
          {demoMode ? '⏹ DEMO' : '▶ DEMO'}
        </button>

        {/* Theme toggle — icon button */}
        <button onClick={toggleTheme} title="Toggle theme" style={{
          background:'rgba(255,255,255,0.05)',
          border:'1px solid rgba(0,180,255,0.15)',
          borderRadius:8,
          width:32,height:32,cursor:'pointer',flexShrink:0,
          display:'flex',alignItems:'center',justifyContent:'center',
          fontSize:15,transition:'all 0.2s',
        }}
          onMouseEnter={e=>{e.currentTarget.style.background='rgba(0,180,255,0.1)';e.currentTarget.style.borderColor='rgba(0,212,255,0.35)'}}
          onMouseLeave={e=>{e.currentTarget.style.background='rgba(255,255,255,0.05)';e.currentTarget.style.borderColor='rgba(0,180,255,0.15)'}}
        >{isDark?'☀️':'🌙'}</button>

        {/* Notification bell */}
        <NotificationBell/>

        {/* Profile avatar */}
        <button onClick={()=>setPage('profile')} title="Profile & Settings [=]" style={{
          width:32,height:32,borderRadius:8,
          background: currentPage==='profile'
            ? 'linear-gradient(135deg,rgba(0,180,255,0.35),rgba(0,80,200,0.2))'
            : 'linear-gradient(135deg,rgba(0,180,255,0.12),rgba(0,80,200,0.08))',
          border: `1px solid ${currentPage==='profile'?'#00d4ff':'rgba(0,180,255,0.3)'}`,
          color:'#00d4ff',fontSize:10,fontFamily:'Orbitron,monospace',fontWeight:900,
          cursor:'pointer',flexShrink:0,
          display:'flex',alignItems:'center',justifyContent:'center',
          boxShadow: currentPage==='profile' ? '0 0 14px rgba(0,212,255,0.3)' : 'none',
          transition:'all 0.2s',letterSpacing:1,
        }}>GA</button>
      </nav>

      {/* Demo mode banner (sits below nav) */}
      <DemoModeTour/>

      {/* Page content — wrapped in error boundary */}
      <main style={{position:'relative',zIndex:2,paddingTop:demoMode?28:0}}>
        <ErrorBoundary key={currentPage} label={currentPage}>
          <Suspense fallback={<div style={{padding:32}}><Skeleton h={400}/></div>}>
            <PageComponent/>
          </Suspense>
        </ErrorBoundary>
      </main>

      {/* AI Chat bubble — isolated error boundary */}
      <ErrorBoundary label="AI Chat">
        <AIChatBubble/>
      </ErrorBoundary>

      {/* Toast notification container */}
      <ToastContainer/>

      {/* Global styles */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Inter:wght@300;400;500;600&family=Space+Mono:wght@400;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }

        /* ── Scrollbar ── */
        ::-webkit-scrollbar { width:4px; height:4px; }
        ::-webkit-scrollbar-track { background:rgba(0,0,0,0.3); }
        ::-webkit-scrollbar-thumb {
          background: linear-gradient(180deg,#00d4ff 0%,#0055ff 100%);
          border-radius:4px;
          box-shadow: 0 0 6px rgba(0,180,255,0.4);
        }
        ::-webkit-scrollbar-thumb:hover { background:#00ffcc; }

        /* ── Range slider — electric blue ── */
        input[type=range] {
          -webkit-appearance: none;
          height: 3px;
          border-radius: 3px;
          background: linear-gradient(90deg, rgba(0,180,255,0.6), rgba(0,80,200,0.3));
          outline: none;
          cursor: pointer;
        }
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 14px; height: 14px;
          border-radius: 50%;
          background: linear-gradient(135deg, #00d4ff, #0055ff);
          border: 2px solid rgba(0,212,255,0.6);
          box-shadow: 0 0 10px rgba(0,180,255,0.6), 0 0 20px rgba(0,100,255,0.3);
          cursor: pointer;
          transition: transform 0.15s, box-shadow 0.15s;
        }
        input[type=range]::-webkit-slider-thumb:hover {
          transform: scale(1.25);
          box-shadow: 0 0 16px rgba(0,212,255,0.9), 0 0 30px rgba(0,100,255,0.5);
        }
        input[type=range]::-moz-range-thumb {
          width:14px;height:14px;border-radius:50%;
          background:linear-gradient(135deg,#00d4ff,#0055ff);
          border:2px solid rgba(0,212,255,0.6);
          box-shadow:0 0 10px rgba(0,180,255,0.6);cursor:pointer;
        }

        /* ── Checkbox ── */
        input[type=checkbox] {
          accent-color: #00d4ff;
          width:14px;height:14px;cursor:pointer;
        }

        /* ── Select dropdowns ── */
        select {
          background: rgba(0,15,40,0.7) !important;
          border: 1px solid rgba(0,180,255,0.25) !important;
          color: #c0e4ff !important;
          border-radius: 6px !important;
          padding: 6px 12px !important;
          font-size: 10px !important;
          font-family: 'Space Mono', monospace !important;
          cursor: pointer;
          outline: none;
          transition: border-color 0.2s;
        }
        select:hover { border-color: rgba(0,212,255,0.5) !important; }
        select:focus { border-color: #00d4ff !important; box-shadow: 0 0 0 2px rgba(0,212,255,0.15); }
        option { background: #020c20; color: #c0e4ff; }

        /* ── Table rows ── */
        tbody tr { transition: background 0.15s; }
        tbody tr:hover { background: rgba(0,180,255,0.05) !important; }

        /* ── Button base reset ── */
        button { font-family: 'Space Mono', monospace; }

        /* ── Animations ── */
        @keyframes scanline { 0%{background-position:0 0} 100%{background-position:0 100vh} }
        @keyframes electricWipe { 0%{transform:translateX(-100%);opacity:0} 50%{opacity:1} 100%{transform:translateX(100%);opacity:0} }
        @keyframes wsLivePulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.4;transform:scale(1.4)} }
        @keyframes shimmer { 0%,100%{transform:translateX(-100%)} 50%{transform:translateX(100%)} }
        @keyframes skeletonShimmer { 0%,100%{background-position:0% 0} 50%{background-position:100% 0} }
        @keyframes demoGlow { 0%,100%{box-shadow:0 0 4px rgba(255,170,0,0.3)} 50%{box-shadow:0 0 16px rgba(255,170,0,0.8)} }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        @keyframes heroTitleShimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        @keyframes panelGlow {
          0%,100% { box-shadow: 0 4px 24px rgba(0,0,0,0.3),inset 0 1px 0 rgba(0,200,255,0.08); }
          50% { box-shadow: 0 4px 32px rgba(0,150,255,0.12),inset 0 1px 0 rgba(0,200,255,0.12); }
        }

        @media (prefers-reduced-motion: reduce) { * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }
        ${lightVars}
      `}</style>
    </div>
  )
}