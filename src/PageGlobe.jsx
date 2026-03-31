/**
 * GridPulse — India 3D Grid Globe
 * Pure Canvas 2D implementation — no WebGL context limits
 * Features: Realistic starfield · Shaded sphere globe · City nodes · Arc connections · Zoom/drag
 */

import { useRef, useEffect, useState, useCallback } from 'react'
import { useGridStore } from './store'

const CITIES = [
  { id:'delhi',     name:'Delhi',     lat:28.61, lon:77.21, zone:'North', baseKwh:14.2 },
  { id:'mumbai',    name:'Mumbai',    lat:19.08, lon:72.88, zone:'West',  baseKwh:18.5 },
  { id:'chennai',   name:'Chennai',   lat:13.08, lon:80.27, zone:'South', baseKwh:9.8  },
  { id:'bangalore', name:'Bangalore', lat:12.97, lon:77.59, zone:'South', baseKwh:11.3 },
  { id:'hyderabad', name:'Hyderabad', lat:17.39, lon:78.49, zone:'East',  baseKwh:10.1 },
  { id:'kolkata',   name:'Kolkata',   lat:22.57, lon:88.36, zone:'East',  baseKwh:12.7 },
  { id:'pune',      name:'Pune',      lat:18.52, lon:73.86, zone:'West',  baseKwh:8.4  },
  { id:'ahmedabad', name:'Ahmedabad', lat:23.02, lon:72.57, zone:'West',  baseKwh:9.2  },
]

const ARC_PAIRS = [
  ['delhi','mumbai'],['mumbai','bangalore'],['bangalore','chennai'],
  ['chennai','hyderabad'],['hyderabad','delhi'],['kolkata','delhi'],
  ['pune','mumbai'],['ahmedabad','delhi'],
]

function ll2xyz(lat, lon) {
  const phi = (90 - lat) * Math.PI / 180
  const tht = (lon + 180) * Math.PI / 180
  return {
    x: -Math.sin(phi) * Math.cos(tht),
    y:  Math.cos(phi),
    z:  Math.sin(phi) * Math.sin(tht),
  }
}

function rotateYX(p, ry, rx) {
  const cy = Math.cos(ry), sy = Math.sin(ry)
  const cx = Math.cos(rx), sx = Math.sin(rx)
  const x1 = p.x * cy + p.z * sy
  const z1 = -p.x * sy + p.z * cy
  return { x: x1, y: p.y * cx - z1 * sx, z: p.y * sx + z1 * cx }
}

function project(p, cx, cy, R) {
  const fov = 3.0
  const scale = R * fov / (fov + Math.max(p.z, -0.9))
  return { x: cx + p.x * scale, y: cy - p.y * scale, vis: p.z > -0.75 }
}

function bezier3(p0, p1, p2, t) {
  const m = 1 - t
  return {
    x: m*m*p0.x + 2*m*t*p1.x + t*t*p2.x,
    y: m*m*p0.y + 2*m*t*p1.y + t*t*p2.y,
    z: m*m*p0.z + 2*m*t*p1.z + t*t*p2.z,
  }
}

// True PRNG (xorshift) for uniform star distribution
function makeStars(count, W, H) {
  let s = 0xc0ffee42
  const rng = () => { s ^= s<<13; s ^= s>>17; s ^= s<<5; return (s>>>0)/0xffffffff }
  return Array.from({ length: count }, () => {
    const a = 0.25 + rng() * 0.75
    const r = rng()
    return {
      x: rng() * W, y: rng() * H,
      r: r < 0.04 ? 1.8 : r < 0.18 ? 1.1 : 0.6,
      a,
      warm: rng() < 0.12,
      blue: rng() < 0.2,
    }
  })
}

function drawStars(ctx, stars) {
  stars.forEach(s => {
    ctx.globalAlpha = s.a
    ctx.fillStyle = s.warm ? '#ffd8b0' : s.blue ? '#b8c8ff' : '#d8e8ff'
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI*2); ctx.fill()
  })
  ctx.globalAlpha = 1
}

function drawGlobe(ctx, cx, cy, R, rotY, rotX) {
  // Outer atmospheric glow
  const glowR = R * 1.55
  const glow = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, glowR)
  glow.addColorStop(0, 'rgba(10,60,200,0.06)')
  glow.addColorStop(0.5, 'rgba(5,40,150,0.04)')
  glow.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.beginPath(); ctx.arc(cx, cy, glowR, 0, Math.PI*2)
  ctx.fillStyle = glow; ctx.fill()

  // Base ocean
  const ocean = ctx.createRadialGradient(cx - R*0.28, cy - R*0.32, R*0.04, cx, cy, R)
  ocean.addColorStop(0,  '#102840')
  ocean.addColorStop(0.35,'#071e32')
  ocean.addColorStop(0.7, '#04111e')
  ocean.addColorStop(1,   '#020a14')
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI*2); ctx.fillStyle = ocean; ctx.fill()
  ctx.beginPath(); ctx.arc(cx, cy, R-0.5, 0, Math.PI*2); ctx.clip()

  // Grid lines
  ctx.globalAlpha = 0.07
  ctx.strokeStyle = '#6699ff'
  ctx.lineWidth = 0.6

  for (let lat = -75; lat <= 75; lat += 15) {
    const phi = (90-lat)*Math.PI/180
    const sinP = Math.sin(phi), cosP = Math.cos(phi)
    ctx.beginPath(); let first = true
    for (let lon = -180; lon <= 181; lon += 4) {
      const tht = (lon+180)*Math.PI/180
      const p = {x:-sinP*Math.cos(tht), y:cosP, z:sinP*Math.sin(tht)}
      const r = rotateYX(p, rotY, rotX)
      if (r.z < 0) { first=true; continue }
      const sx=cx+r.x*R, sy=cy-r.y*R
      if(first){ctx.moveTo(sx,sy);first=false}else ctx.lineTo(sx,sy)
    }
    ctx.stroke()
  }
  for (let lon = -180; lon < 180; lon += 15) {
    const tht = (lon+180)*Math.PI/180
    ctx.beginPath(); let first = true
    for (let lat = -88; lat <= 88; lat += 4) {
      const phi = (90-lat)*Math.PI/180
      const p = {x:-Math.sin(phi)*Math.cos(tht), y:Math.cos(phi), z:Math.sin(phi)*Math.sin(tht)}
      const r = rotateYX(p, rotY, rotX)
      if (r.z < 0) { first=true; continue }
      const sx=cx+r.x*R, sy=cy-r.y*R
      if(first){ctx.moveTo(sx,sy);first=false}else ctx.lineTo(sx,sy)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  // Land masses as filled polygon grids
  const LANDS = [
    // North America
    { latA:10, latB:72, lonA:-168, lonB:-52, color:'#16391e', steps:6 },
    // South America
    { latA:-58, latB:13, lonA:-82, lonB:-34, color:'#153720', steps:5 },
    // Europe
    { latA:35, latB:72, lonA:-12, lonB:42, color:'#143319', steps:5 },
    // Africa
    { latA:-36, latB:38, lonA:-18, lonB:52, color:'#16381e', steps:6 },
    // Asia (broad)
    { latA:5, latB:78, lonA:25, lonB:150, color:'#153820', steps:7 },
    // Australia
    { latA:-44, latB:-10, lonA:112, lonB:154, color:'#153318', steps:4 },
    // India (brighter highlight)
    { latA:6, latB:37, lonA:68, lonB:98, color:'#1f5028', steps:6 },
  ]

  LANDS.forEach(({ latA, latB, lonA, lonB, color, steps }) => {
    ctx.fillStyle = color
    for (let li = 0; li < steps; li++) {
      for (let lj = 0; lj < steps; lj++) {
        const la1 = latA + (latB-latA)*(li/steps)
        const la2 = latA + (latB-latA)*((li+1)/steps)
        const lo1 = lonA + (lonB-lonA)*(lj/steps)
        const lo2 = lonA + (lonB-lonA)*((lj+1)/steps)
        const corners = [[la1,lo1],[la1,lo2],[la2,lo2],[la2,lo1]]
        const proj = corners.map(([la,lo]) => {
          const r = rotateYX(ll2xyz(la,lo), rotY, rotX)
          return { sx: cx+r.x*R, sy: cy-r.y*R, z: r.z }
        })
        if (proj.every(p=>p.z<0)) continue
        ctx.beginPath()
        proj.forEach((p,i) => i===0?ctx.moveTo(p.sx,p.sy):ctx.lineTo(p.sx,p.sy))
        ctx.closePath(); ctx.fill()
      }
    }
  })

  // Specular sun highlight
  const spec = ctx.createRadialGradient(cx-R*0.38, cy-R*0.38, 0, cx-R*0.22, cy-R*0.25, R*0.75)
  spec.addColorStop(0,'rgba(255,255,255,0.09)')
  spec.addColorStop(0.25,'rgba(255,255,255,0.03)')
  spec.addColorStop(1,'rgba(0,0,0,0)')
  ctx.fillStyle = spec; ctx.fillRect(cx-R,cy-R,R*2,R*2)

  // Night side shadow
  const shadow = ctx.createRadialGradient(cx+R*0.35, cy, R*0.2, cx+R*0.4, cy, R*1.3)
  shadow.addColorStop(0,'rgba(0,0,0,0)')
  shadow.addColorStop(0.55,'rgba(0,0,10,0.22)')
  shadow.addColorStop(1,'rgba(0,0,18,0.72)')
  ctx.fillStyle = shadow; ctx.fillRect(cx-R,cy-R,R*2,R*2)

  ctx.restore()

  // Atmospheric rim glow
  const rim = ctx.createRadialGradient(cx, cy, R*0.86, cx, cy, R*1.0)
  rim.addColorStop(0,'rgba(40,120,255,0)')
  rim.addColorStop(0.6,'rgba(50,130,255,0.12)')
  rim.addColorStop(1,'rgba(90,170,255,0.38)')
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI*2)
  ctx.strokeStyle = rim; ctx.lineWidth = R*0.055; ctx.stroke()
}

export default function PageGlobe() {
  const { liveReadings, gridPulse, setPage } = useGridStore()
  const canvasRef = useRef(null)

  // All mutable render state in a single ref — no re-render on changes
  const S = useRef({
    rotY: -0.85, rotX: 0.28,
    targetZoom: 1.0, zoom: 1.0,
    drag: false, lastX: 0, lastY: 0, vx: 0, vy: 0,
    stars: null, starsW: 0, starsH: 0,
    arcParticles: ARC_PAIRS.map(() =>
      Array.from({length:8}, (_,i) => ({ t: i/8, speed: 0.0025+Math.random()*0.002 }))
    ),
  })

  const [cityData, setCityData] = useState(() =>
    CITIES.map(c => ({
      ...c,
      currentKwh: c.baseKwh+(Math.random()-.5)*2,
      stress: Math.random()>.85?'critical':Math.random()>.7?'high':'normal',
      households: Math.floor(Math.random()*500+200),
      co2: 0,
    }))
  )
  const cityDataRef = useRef(cityData)
  const [selectedId, setSelectedId] = useState(null)
  const selectedIdRef = useRef(null)

  useEffect(() => { cityDataRef.current = cityData }, [cityData])
  useEffect(() => { selectedIdRef.current = selectedId }, [selectedId])

  useEffect(() => {
    setCityData(prev => prev.map(city => {
      const kwh = city.baseKwh + Math.sin(Date.now()*.0001 + city.lat)*2
      return { ...city, currentKwh: Math.max(.5,kwh),
        stress: kwh>city.baseKwh*1.4?'critical':kwh>city.baseKwh*1.2?'high':'normal',
        co2: kwh*.82*24 }
    }))
  }, [liveReadings, gridPulse])

  // Main RAF loop
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return
    const ctx = canvas.getContext('2d'); if (!ctx) return
    let raf = 0, last = 0

    const draw = (ts) => {
      raf = requestAnimationFrame(draw)
      const dt = Math.min((ts-last)/16.667, 3); last = ts
      const s = S.current
      const cd = cityDataRef.current

      // Size canvas to CSS size
      const W = canvas.clientWidth || 900
      const H = canvas.clientHeight || 580
      const dpr = Math.min(window.devicePixelRatio||1, 2)
      const cW = Math.round(W*dpr), cH = Math.round(H*dpr)
      if (canvas.width !== cW || canvas.height !== cH) {
        canvas.width = cW; canvas.height = cH
        s.stars = null
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      // Stars
      if (!s.stars || s.starsW !== W || s.starsH !== H) {
        s.stars = makeStars(1400, W, H)
        s.starsW = W; s.starsH = H
      }

      const R = Math.min(W, H) * 0.365 * s.zoom
      const cx = W * 0.47, cy = H * 0.50

      // Physics
      if (!s.drag) {
        s.vx *= Math.pow(0.90, dt)
        s.vy *= Math.pow(0.90, dt)
        s.rotY += s.vx * dt + 0.0007 * dt
        s.rotX = Math.max(-1.2, Math.min(1.2, s.rotX + s.vy * dt))
      }
      s.zoom += (s.targetZoom - s.zoom) * Math.min(0.12*dt, 1)

      // Clear
      ctx.fillStyle = '#010712'
      ctx.fillRect(0, 0, W, H)

      // Stars
      drawStars(ctx, s.stars)

      // Subtle nebula clouds
      for (let ni = 0; ni < 3; ni++) {
        const nx = W*(0.2+ni*0.28), ny = H*(0.25+ni*0.18)
        const nb = ctx.createRadialGradient(nx, ny, 0, nx, ny, W*0.18)
        nb.addColorStop(0, ni===1?'rgba(20,10,60,0.06)':'rgba(5,20,80,0.05)')
        nb.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = nb
        ctx.beginPath(); ctx.arc(nx, ny, W*0.18, 0, Math.PI*2); ctx.fill()
      }

      // Globe
      drawGlobe(ctx, cx, cy, R, s.rotY, s.rotX)

      // Arcs + particles
      ARC_PAIRS.forEach(([idA,idB], ai) => {
        const ca = CITIES.find(c=>c.id===idA), cb = CITIES.find(c=>c.id===idB)
        if (!ca||!cb) return
        const rA = rotateYX(ll2xyz(ca.lat,ca.lon), s.rotY, s.rotX)
        const rB = rotateYX(ll2xyz(cb.lat,cb.lon), s.rotY, s.rotX)
        if (rA.z<-0.25 && rB.z<-0.25) return
        const pA = project(rA, cx, cy, R)
        const pB = project(rB, cx, cy, R)

        const mid = {x:(rA.x+rB.x)/2, y:(rA.y+rB.y)/2, z:(rA.z+rB.z)/2}
        const ml = Math.sqrt(mid.x**2+mid.y**2+mid.z**2)||1
        const ctrl = {x:mid.x/ml*1.5, y:mid.y/ml*1.5, z:mid.z/ml*1.5}
        const pC = project(ctrl, cx, cy, R)

        const cityA = cd.find(c=>c.id===idA)
        const col = cityA?.stress==='critical'?'#ff4444':'#00aaff'

        ctx.beginPath(); ctx.moveTo(pA.x,pA.y)
        ctx.quadraticCurveTo(pC.x,pC.y, pB.x,pB.y)
        ctx.strokeStyle = col+'2e'; ctx.lineWidth=1.2; ctx.stroke()

        // Particles along arc
        s.arcParticles[ai].forEach(p => {
          p.t = (p.t + p.speed*dt) % 1
          const bp = bezier3(rA, ctrl, rB, p.t)
          if (bp.z < 0) return
          const pp = project(bp, cx, cy, R)
          const alpha = Math.sin(p.t*Math.PI)*0.85
          ctx.beginPath(); ctx.arc(pp.x, pp.y, 2.2, 0, Math.PI*2)
          ctx.fillStyle = `rgba(0,220,170,${alpha})`; ctx.fill()
        })
      })

      // City nodes
      cd.forEach((city, i) => {
        const r3 = rotateYX(ll2xyz(city.lat, city.lon), s.rotY, s.rotX)
        if (r3.z < 0.04) return
        const p = project(r3, cx, cy, R)
        if (!p.vis || !isFinite(p.x) || !isFinite(p.y)) return

        const kwh = city.currentKwh ?? city.baseKwh
        const col = city.stress==='critical'?'#ff4444':city.stress==='high'?'#ffaa00':'#00ccff'
        const sel = selectedIdRef.current===city.id
        const pulse = Math.sin(ts*0.002 + i*0.75)*0.5+0.5

        // Energy tower
        const th = (kwh/22)*30
        const tg = ctx.createLinearGradient(p.x, p.y, p.x, p.y-th)
        tg.addColorStop(0,col+'bb'); tg.addColorStop(1,col+'08')
        ctx.fillStyle=tg; ctx.fillRect(p.x-2,p.y-th,4,th)

        // Outer pulse ring
        const rr = (sel?15:9)+pulse*3.5
        ctx.beginPath(); ctx.arc(p.x,p.y,rr,0,Math.PI*2)
        ctx.strokeStyle = col+Math.floor(pulse*150+55).toString(16).padStart(2,'0')
        ctx.lineWidth = sel?2.5:1.5; ctx.stroke()

        // Critical alert
        if (city.stress==='critical') {
          ctx.beginPath(); ctx.arc(p.x,p.y,rr+7*pulse,0,Math.PI*2)
          ctx.strokeStyle=`rgba(255,68,68,${0.22*pulse})`; ctx.lineWidth=5; ctx.stroke()
        }

        // Core dot with glow
        ctx.save()
        ctx.shadowColor=col; ctx.shadowBlur=sel?20:10
        const dg = ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,sel?6:4)
        dg.addColorStop(0,'#ffffff'); dg.addColorStop(1,col)
        ctx.beginPath(); ctx.arc(p.x,p.y,sel?5.5:3.5,0,Math.PI*2)
        ctx.fillStyle=dg; ctx.fill()
        ctx.restore()

        // Label (offset for readability)
        ctx.save()
        ctx.shadowColor=col; ctx.shadowBlur=sel?14:7
        ctx.font=`${sel?'bold ':''}10px "Space Mono",monospace`
        ctx.fillStyle=col
        ctx.fillText(city.name, p.x+14, p.y-1)
        ctx.font='9px "Space Mono",monospace'
        ctx.fillStyle='rgba(170,220,255,0.65)'
        ctx.shadowBlur=0
        ctx.fillText(`${kwh.toFixed(1)} kWh`, p.x+14, p.y+11)
        ctx.restore()
      })
    }

    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])

  // Pointer drag
  const onPD = useCallback(e => {
    const s = S.current
    s.drag=true; s.lastX=e.clientX; s.lastY=e.clientY; s.vx=0; s.vy=0
    canvasRef.current?.setPointerCapture(e.pointerId)
  },[])
  const onPM = useCallback(e => {
    const s = S.current; if(!s.drag) return
    const dx=e.clientX-s.lastX, dy=e.clientY-s.lastY
    s.vx=dx*0.007; s.vy=dy*0.005
    s.rotY+=s.vx; s.rotX=Math.max(-1.2,Math.min(1.2,s.rotX+s.vy))
    s.lastX=e.clientX; s.lastY=e.clientY
  },[])
  const onPU = useCallback(()=>{ S.current.drag=false },[])

  // Wheel zoom
  const onWheel = useCallback(e => {
    e.preventDefault()
    S.current.targetZoom = Math.max(0.45, Math.min(4.0, S.current.targetZoom - e.deltaY*0.0008))
  },[])
  useEffect(() => {
    const c = canvasRef.current; if(!c) return
    c.addEventListener('wheel', onWheel, {passive:false})
    return () => c.removeEventListener('wheel', onWheel)
  },[onWheel])

  // Click to select
  const onClick = useCallback(e => {
    const canvas = canvasRef.current; if(!canvas) return
    const rect = canvas.getBoundingClientRect()
    const mx=e.clientX-rect.left, my=e.clientY-rect.top
    const s = S.current
    const W=canvas.clientWidth, H=canvas.clientHeight
    const R=Math.min(W,H)*0.365*s.zoom
    const cx=W*0.47, cy=H*0.50
    let hit=null
    CITIES.forEach(city => {
      const r3=rotateYX(ll2xyz(city.lat,city.lon),s.rotY,s.rotX)
      if(r3.z<0.04) return
      const p=project(r3,cx,cy,R)
      if((mx-p.x)**2+(my-p.y)**2<484) hit=city.id
    })
    setSelectedId(prev => prev===hit?null:hit)
  },[])

  // Derived stats
  const safe = cityData.filter(Boolean)
  const total = safe.reduce((s,c)=>s+(c.currentKwh??c.baseKwh),0)
  const worst = safe.reduce((a,b)=>(b.currentKwh??b.baseKwh)>(a.currentKwh??a.baseKwh)?b:a, safe[0])
  const best  = safe.reduce((a,b)=>(b.currentKwh??b.baseKwh)<(a.currentKwh??a.baseKwh)?b:a, safe[0])
  const co2   = safe.reduce((s,c)=>s+(c.co2||0),0)
  const selCity = selectedId ? cityData.find(c=>c.id===selectedId) : null

  return (
    <div style={{padding:16, display:'flex', flexDirection:'column', gap:14}}>
      {/* Header */}
      <div style={{display:'flex', alignItems:'center', gap:12}}>
        <div style={{fontFamily:'Orbitron,monospace', fontSize:17, fontWeight:900, color:'#00d4ff', letterSpacing:2}}>
          🌏 INDIA GRID GLOBE
        </div>
        <div style={{fontSize:9, color:'rgba(190,228,255,0.35)', letterSpacing:1.5}}>
          LIVE ENERGY DISTRIBUTION · 8 CITIES · REAL-TIME
        </div>
      </div>

      {/* Main */}
      <div style={{display:'flex', gap:14, alignItems:'flex-start'}}>
        {/* Canvas */}
        <div style={{flex:1, minWidth:0, position:'relative', borderRadius:12,
          border:'1px solid rgba(0,212,255,0.18)', overflow:'hidden',
          background:'#010712', cursor:'grab'}}>
          <canvas
            ref={canvasRef}
            style={{display:'block', width:'100%', height:580, touchAction:'none'}}
            onPointerDown={onPD} onPointerMove={onPM}
            onPointerUp={onPU} onPointerLeave={onPU}
            onClick={onClick}
          />
          <div style={{position:'absolute',bottom:10,left:14,fontSize:9,
            color:'rgba(160,210,255,0.22)',fontFamily:'monospace',letterSpacing:1}}>
            Drag to rotate · Scroll to zoom · Click city
          </div>
        </div>

        {/* Right panel */}
        <div style={{width:278, flexShrink:0, display:'flex', flexDirection:'column', gap:10}}>
          {selCity ? (
            <div style={{background:'rgba(0,212,255,0.04)',
              border:`1px solid ${selCity.stress==='critical'?'#ff444440':'rgba(0,212,255,0.2)'}`,
              borderRadius:10, padding:14, backdropFilter:'blur(10px)'}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}>
                <span style={{fontFamily:'Space Mono,monospace',fontSize:12,fontWeight:700,color:'#00ffcc',letterSpacing:1}}>
                  {selCity.name.toUpperCase()}
                </span>
                <button onClick={()=>setSelectedId(null)}
                  style={{background:'none',border:'none',color:'rgba(180,220,255,0.4)',cursor:'pointer',fontSize:14}}>✕</button>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:7,marginBottom:10}}>
                {[['ZONE',selCity.zone],['kWh NOW',(selCity.currentKwh??selCity.baseKwh).toFixed(1)],
                  ['HOUSEHOLDS',selCity.households||'—'],['CO₂/DAY',selCity.co2?`${selCity.co2.toFixed(0)} kg`:'—']
                ].map(([k,v])=>(
                  <div key={k} style={{background:'rgba(0,0,0,0.22)',borderRadius:6,padding:'7px 9px'}}>
                    <div style={{fontSize:8,color:'rgba(180,220,255,0.32)',letterSpacing:1,marginBottom:3,textTransform:'uppercase'}}>{k}</div>
                    <div style={{fontFamily:'Space Mono,monospace',fontSize:12,fontWeight:700,color:'#00d4ff'}}>{v}</div>
                  </div>
                ))}
              </div>
              <div style={{display:'inline-block',padding:'3px 9px',borderRadius:4,marginBottom:10,
                border:`1px solid ${selCity.stress==='critical'?'#ff444450':'#00ffaa30'}`,
                color:selCity.stress==='critical'?'#ff4444':selCity.stress==='high'?'#ffaa00':'#00ffaa',
                background:selCity.stress==='critical'?'#ff444415':'#00ffaa15',
                fontSize:8,fontWeight:700,letterSpacing:1}}>
                GRID: {(selCity.stress||'NORMAL').toUpperCase()}
              </div><br/>
              <button onClick={()=>setPage('comparison')} style={{width:'100%',padding:7,
                background:'rgba(0,212,255,0.08)',border:'1px solid rgba(0,212,255,0.25)',
                borderRadius:6,color:'#00d4ff',fontFamily:'Space Mono,monospace',
                fontSize:8,fontWeight:700,cursor:'pointer',letterSpacing:1}}>
                VIEW HOUSEHOLDS →
              </button>
            </div>
          ) : (
            <div style={{background:'rgba(0,0,0,0.28)',border:'1px solid rgba(0,212,255,0.1)',
              borderRadius:10,padding:20,textAlign:'center'}}>
              <div style={{fontSize:32,marginBottom:8}}>🌏</div>
              <div style={{fontSize:10,color:'rgba(180,220,255,0.3)',lineHeight:1.8}}>
                Click any city node<br/>on the globe
              </div>
            </div>
          )}

          {/* City list */}
          <div style={{background:'rgba(0,0,0,0.28)',border:'1px solid rgba(0,212,255,0.12)',borderRadius:10,overflow:'hidden'}}>
            <div style={{padding:'9px 13px',borderBottom:'1px solid rgba(0,212,255,0.1)',
              fontFamily:'Space Mono,monospace',fontSize:8,letterSpacing:2,color:'#00ffcc'}}>
              ⚡ CITY GRID NODES
            </div>
            {cityData.map(city=>{
              const kwh = city.currentKwh??city.baseKwh
              const col = city.stress==='critical'?'#ff4444':city.stress==='high'?'#ffaa00':'#00d4ff'
              const sel = selectedId===city.id
              return (
                <div key={city.id}
                  onClick={()=>setSelectedId(p=>p===city.id?null:city.id)}
                  style={{padding:'7px 13px',cursor:'pointer',
                    borderBottom:'1px solid rgba(0,212,255,0.05)',
                    background:sel?'rgba(0,212,255,0.09)':'transparent',transition:'background .15s'}}>
                  <div style={{display:'flex',justifyContent:'space-between',marginBottom:3}}>
                    <span style={{fontSize:11,color:sel?'#00ffcc':'rgba(200,235,255,0.78)'}}>{city.name}</span>
                    <span style={{fontFamily:'Space Mono,monospace',fontSize:10,color:col}}>{kwh.toFixed(1)} kWh</span>
                  </div>
                  <div style={{height:2,background:'rgba(0,212,255,0.1)',borderRadius:2,overflow:'hidden'}}>
                    <div style={{height:'100%',borderRadius:2,background:col,
                      width:`${Math.min(kwh/22*100,100)}%`,transition:'width .5s'}}/>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Stats bar */}
      <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10,
        background:'rgba(0,0,0,0.38)',border:'1px solid rgba(0,212,255,0.12)',
        borderRadius:10,padding:'12px 16px',backdropFilter:'blur(8px)'}}>
        {[
          {label:'INDIA GRID LOAD',value:`${total.toFixed(1)} kWh`,color:'#00d4ff'},
          {label:'MOST STRESSED',value:(worst?.name||'—').toUpperCase(),color:'#ff4444'},
          {label:'CO₂ THIS HOUR',value:`${(co2/24).toFixed(0)} kg`,color:'#ffaa00'},
          {label:'CLEANEST CITY',value:(best?.name||'—').toUpperCase(),color:'#00ff88'},
        ].map(({label,value,color})=>(
          <div key={label} style={{textAlign:'center'}}>
            <div style={{fontSize:8,color:'rgba(180,220,255,0.3)',letterSpacing:1.5,marginBottom:4,textTransform:'uppercase'}}>{label}</div>
            <div style={{fontFamily:'Space Mono,monospace',fontSize:13,fontWeight:700,color,
              textShadow:`0 0 12px ${color}55`}}>{value}</div>
          </div>
        ))}
      </div>
    </div>
  )
}