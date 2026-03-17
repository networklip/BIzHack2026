/**
 * GridPulse V3 — Page 9: India 3D Grid Globe
 * Interactive Three.js globe with India city energy nodes, arcs, and live data
 */
import { useRef, useEffect, useState, useCallback } from 'react'
import { useGridStore } from './store'

// ─── City Data ────────────────────────────────────────────────────────────────
const CITIES = [
  { id: 'delhi',     name: 'Delhi',     lat: 28.6139, lon: 77.2090,  zone: 'North', baseKwh: 14.2 },
  { id: 'mumbai',    name: 'Mumbai',    lat: 19.0760, lon: 72.8777,  zone: 'South', baseKwh: 18.5 },
  { id: 'chennai',   name: 'Chennai',   lat: 13.0827, lon: 80.2707,  zone: 'South', baseKwh: 9.8  },
  { id: 'bangalore', name: 'Bangalore', lat: 12.9716, lon: 77.5946,  zone: 'South', baseKwh: 11.3 },
  { id: 'hyderabad', name: 'Hyderabad', lat: 17.3850, lon: 78.4867,  zone: 'East',  baseKwh: 10.1 },
  { id: 'kolkata',   name: 'Kolkata',   lat: 22.5726, lon: 88.3639,  zone: 'East',  baseKwh: 12.7 },
  { id: 'pune',      name: 'Pune',      lat: 18.5204, lon: 73.8567,  zone: 'West',  baseKwh: 8.4  },
  { id: 'ahmedabad', name: 'Ahmedabad', lat: 23.0225, lon: 72.5714,  zone: 'West',  baseKwh: 9.2  },
]

const ARCS = [
  ['delhi', 'mumbai'], ['mumbai', 'bangalore'], ['bangalore', 'chennai'],
  ['chennai', 'hyderabad'], ['hyderabad', 'delhi'], ['kolkata', 'delhi'],
  ['pune', 'mumbai'], ['ahmedabad', 'delhi'],
]

function latLonTo3D(lat, lon, r) {
  const phi = (90 - lat) * (Math.PI / 180)
  const theta = (lon + 180) * (Math.PI / 180)
  return {
    x: -(r * Math.sin(phi) * Math.cos(theta)),
    y: r * Math.cos(phi),
    z: r * Math.sin(phi) * Math.sin(theta),
  }
}

function getStressColor(stress) {
  if (stress === 'critical') return '#ff4444'
  if (stress === 'high') return '#ffaa00'
  return '#00d4ff'
}

function kwhToColor(kwh, max = 20) {
  const t = Math.min(kwh / max, 1)
  if (t < 0.4) return `hsl(${200 - t * 50}, 90%, 55%)`
  if (t < 0.7) return `hsl(${150 - t * 150}, 90%, 55%)`
  return `hsl(${30 - t * 30}, 95%, 50%)`
}

// ─── WebGL Globe Renderer (pure canvas, no Three.js dep issues) ────────────────
function useGlobeRenderer(canvasRef, cities, selectedCity, setSelectedCity) {
  const stateRef = useRef({
    rotY: 0.5, rotX: 0.15, rotVelY: 0.0008, rotVelX: 0,
    isDragging: false, lastX: 0, lastY: 0, idleTimer: null,
    zoom: 1.0, particles: [], arcs: [],
  })
  // Refs for live-updating data — draw() always reads these, no effect re-run needed
  const citiesRef = useRef(cities)
  const selectedCityRef = useRef(selectedCity)
  useEffect(() => { citiesRef.current = cities }, [cities])
  useEffect(() => { selectedCityRef.current = selectedCity }, [selectedCity])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let raf
    const s = stateRef.current

    // Init particles for arcs
    s.arcs = ARCS.map(([a, b]) => {
      const cityA = cities.find(c => c.id === a)
      const cityB = cities.find(c => c.id === b)
      return {
        from: a, to: b, cityA, cityB,
        particles: Array.from({ length: 30 }, () => ({ t: Math.random(), speed: 0.002 + Math.random() * 0.002 })),
      }
    })

    function project(pos, w, h, rotY, rotX, zoom) {
      // Rotate around Y axis
      const cosY = Math.cos(rotY), sinY = Math.sin(rotY)
      const x1 = pos.x * cosY + pos.z * sinY
      const z1 = -pos.x * sinY + pos.z * cosY
      const cosX = Math.cos(rotX), sinX = Math.sin(rotX)
      const y2 = pos.y * cosX - z1 * sinX
      const z2 = pos.y * sinX + z1 * cosX

      const fov = 3.5 / zoom
      const scale = (w * 0.38) / (fov + z2 * 0.001)
      const px = w / 2 + x1 * scale
      const py = h / 2 - y2 * scale
      return { px, py, z: z2, visible: z2 > -0.5 }
    }

    function bezierPoint(p0, p1, p2, t) {
      return {
        x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * p1.x + t ** 2 * p2.x,
        y: (1 - t) ** 2 * p0.y + 2 * (1 - t) * t * p1.y + t ** 2 * p2.y,
        z: (1 - t) ** 2 * p0.z + 2 * (1 - t) * t * p1.z + t ** 2 * p2.z,
      }
    }

    function draw() {
      const w = canvas.width, h = canvas.height
      const R = 0.9
      ctx.clearRect(0, 0, w, h)

      // Star field
      ctx.fillStyle = '#050a14'
      ctx.fillRect(0, 0, w, h)

      // Draw 800 stars
      for (let i = 0; i < 800; i++) {
        const sx = ((Math.sin(i * 9301) * 0.5 + 0.5)) * w
        const sy = ((Math.sin(i * 4937) * 0.5 + 0.5)) * h
        const brightness = Math.sin(Date.now() * 0.001 + i) * 0.3 + 0.7
        ctx.fillStyle = `rgba(200,230,255,${brightness * 0.6})`
        const r = i % 7 === 0 ? 1.2 : 0.5
        ctx.fillRect(sx, sy, r, r)
      }

      // Globe shadow
      const centerX = w / 2, centerY = h / 2
      const rad = w * 0.32 * s.zoom
      const shadowGrad = ctx.createRadialGradient(centerX + 20, centerY + 20, rad * 0.1, centerX + 20, centerY + 20, rad * 1.2)
      shadowGrad.addColorStop(0, 'rgba(0,20,60,0.4)')
      shadowGrad.addColorStop(1, 'transparent')
      ctx.beginPath()
      ctx.arc(centerX + 20, centerY + 20, rad, 0, Math.PI * 2)
      ctx.fillStyle = shadowGrad
      ctx.fill()

      // Atmosphere glow
      const atmGrad = ctx.createRadialGradient(centerX, centerY, rad * 0.9, centerX, centerY, rad * 1.15)
      atmGrad.addColorStop(0, 'transparent')
      atmGrad.addColorStop(0.7, 'rgba(26,79,255,0.08)')
      atmGrad.addColorStop(1, 'rgba(0,212,255,0.04)')
      ctx.beginPath()
      ctx.arc(centerX, centerY, rad * 1.15, 0, Math.PI * 2)
      ctx.fillStyle = atmGrad
      ctx.fill()

      // Globe base
      const globeGrad = ctx.createRadialGradient(centerX - rad * 0.3, centerY - rad * 0.3, 0, centerX, centerY, rad)
      globeGrad.addColorStop(0, '#0a1a3a')
      globeGrad.addColorStop(0.4, '#060d22')
      globeGrad.addColorStop(1, '#020810')
      ctx.beginPath()
      ctx.arc(centerX, centerY, rad, 0, Math.PI * 2)
      ctx.fillStyle = globeGrad
      ctx.fill()

      // Latitude lines
      ctx.strokeStyle = 'rgba(0,212,255,0.06)'
      ctx.lineWidth = 0.5
      for (let lat = -60; lat <= 60; lat += 30) {
        const phi = (90 - lat) * Math.PI / 180
        const yr = R * Math.cos(phi)
        const latR = R * Math.abs(Math.sin(phi))
        const projY = project({ x: 0, y: yr, z: 0 }, w, h, s.rotY, s.rotX, s.zoom)
        // Draw as ellipse approximation
        if (Math.abs(projY.z) < 0.8) {
          ctx.beginPath()
          ctx.ellipse(centerX, projY.py, latR * rad * 0.8, latR * rad * 0.2, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
      }

      // Longitude lines
      for (let lon = 0; lon < 360; lon += 30) {
        const theta = (lon * Math.PI / 180)
        const points = []
        for (let lat = -90; lat <= 90; lat += 10) {
          const phi = (90 - lat) * Math.PI / 180
          const p = { x: R * Math.sin(phi) * Math.cos(theta), y: R * Math.cos(phi), z: R * Math.sin(phi) * Math.sin(theta) }
          const proj = project(p, w, h, s.rotY, s.rotX, s.zoom)
          if (proj.visible) points.push(proj)
        }
        if (points.length > 1) {
          ctx.beginPath()
          ctx.moveTo(points[0].px, points[0].py)
          points.slice(1).forEach(p => ctx.lineTo(p.px, p.py))
          ctx.strokeStyle = 'rgba(0,212,255,0.04)'
          ctx.lineWidth = 0.5
          ctx.stroke()
        }
      }

      // Highlight India region (approx bounding box glow)
      const indiaCenter = latLonTo3D(22, 80, R)
      const indiaProj = project(indiaCenter, w, h, s.rotY, s.rotX, s.zoom)
      if (indiaProj.visible) {
        const glow = ctx.createRadialGradient(indiaProj.px, indiaProj.py, 0, indiaProj.px, indiaProj.py, rad * 0.35)
        glow.addColorStop(0, 'rgba(0,212,255,0.06)')
        glow.addColorStop(1, 'transparent')
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.arc(indiaProj.px, indiaProj.py, rad * 0.35, 0, Math.PI * 2)
        ctx.fill()
      }

      // Draw energy arcs
      const now = Date.now()
      s.arcs.forEach(arc => {
        const p3dA = latLonTo3D(arc.cityA.lat, arc.cityA.lon, R)
        const p3dB = latLonTo3D(arc.cityB.lat, arc.cityB.lon, R)
        const pA = project(p3dA, w, h, s.rotY, s.rotX, s.zoom)
        const pB = project(p3dB, w, h, s.rotY, s.rotX, s.zoom)
        if (!pA.visible || !pB.visible) return

        // Control point elevated above globe
        const midX = (p3dA.x + p3dB.x) / 2
        const midY = (p3dA.y + p3dB.y) / 2
        const midZ = (p3dA.z + p3dB.z) / 2
        const mag = Math.sqrt(midX ** 2 + midY ** 2 + midZ ** 2)
        const ctrl3d = { x: midX / mag * (R + 0.5), y: midY / mag * (R + 0.5), z: midZ / mag * (R + 0.5) }
        const ctrlProj = project(ctrl3d, w, h, s.rotY, s.rotX, s.zoom)

        // Draw arc tube
        ctx.beginPath()
        ctx.moveTo(pA.px, pA.py)
        ctx.quadraticCurveTo(ctrlProj.px, ctrlProj.py, pB.px, pB.py)
        const stressA = arc.cityA.stress === 'critical' ? '#ff4444' : '#00d4ff'
        ctx.strokeStyle = stressA + '88'
        ctx.lineWidth = 1.5
        ctx.stroke()

        // Animate particles along arc
        arc.particles.forEach(p => {
          p.t += p.speed
          if (p.t > 1) p.t -= 1
          const pos3d = bezierPoint(p3dA, ctrl3d, p3dB, p.t)
          const posProj = project(pos3d, w, h, s.rotY, s.rotX, s.zoom)
          if (!posProj.visible) return
          const alpha = Math.sin(p.t * Math.PI) * 0.9
          ctx.beginPath()
          ctx.arc(posProj.px, posProj.py, 2.5, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(0,255,204,${alpha})`
          ctx.fill()
        })
      })

      // Draw city nodes
      citiesRef.current.forEach((city, i) => {
        const pos3d = latLonTo3D(city.lat, city.lon, R)
        const proj = project(pos3d, w, h, s.rotY, s.rotX, s.zoom)
        if (!proj.visible) return

        const kwh = city.currentKwh || city.baseKwh
        const stress = city.stress || 'normal'
        const color = stress === 'critical' ? '#ff4444' : stress === 'high' ? '#ffaa00' : '#00d4ff'
        const towerH = (kwh / 20) * rad * 0.25
        const isSelected = selectedCityRef.current === city.id
        const pulse = (Math.sin(now * 0.002 + i) * 0.5 + 0.5)

        // Energy tower
        const towerGrad = ctx.createLinearGradient(proj.px, proj.py, proj.px, proj.py - towerH)
        towerGrad.addColorStop(0, kwhToColor(kwh, 20) + 'dd')
        towerGrad.addColorStop(1, kwhToColor(kwh, 20) + '22')
        ctx.fillStyle = towerGrad
        ctx.fillRect(proj.px - 2, proj.py - towerH, 4, towerH)

        // Outer ring pulse
        const ringR = (isSelected ? 14 : 10) + pulse * 4
        ctx.beginPath()
        ctx.arc(proj.px, proj.py, ringR, 0, Math.PI * 2)
        ctx.strokeStyle = color + Math.floor(pulse * 120 + 80).toString(16).padStart(2, '0')
        ctx.lineWidth = stress === 'critical' ? 2.5 : 1.5
        ctx.stroke()

        // Halo for critical
        if (stress === 'critical') {
          ctx.beginPath()
          ctx.arc(proj.px, proj.py, ringR + 6 * pulse, 0, Math.PI * 2)
          ctx.strokeStyle = `rgba(255,68,68,${0.3 * pulse})`
          ctx.lineWidth = 4
          ctx.stroke()
        }

        // Inner dot
        ctx.beginPath()
        ctx.arc(proj.px, proj.py, 4, 0, Math.PI * 2)
        const dotGrad = ctx.createRadialGradient(proj.px, proj.py, 0, proj.px, proj.py, 4)
        dotGrad.addColorStop(0, '#ffffff')
        dotGrad.addColorStop(1, color)
        ctx.fillStyle = dotGrad
        ctx.fill()

        // City label (always visible)
        ctx.font = `${isSelected ? 'bold ' : ''}11px "Inter", sans-serif`
        ctx.fillStyle = color
        ctx.shadowColor = color
        ctx.shadowBlur = isSelected ? 12 : 6
        ctx.fillText(city.name, proj.px + 12, proj.py - 4)
        ctx.font = '9px "Inter", sans-serif'
        ctx.fillStyle = 'rgba(224,244,255,0.7)'
        ctx.shadowBlur = 0
        ctx.fillText(`${kwh.toFixed(1)} kWh`, proj.px + 12, proj.py + 8)
        ctx.shadowBlur = 0
      })

      // Globe specular highlight
      const specGrad = ctx.createRadialGradient(centerX - rad * 0.4, centerY - rad * 0.4, 0, centerX, centerY, rad)
      specGrad.addColorStop(0, 'rgba(255,255,255,0.04)')
      specGrad.addColorStop(0.3, 'transparent')
      ctx.beginPath()
      ctx.arc(centerX, centerY, rad, 0, Math.PI * 2)
      ctx.fillStyle = specGrad
      ctx.fill()

      // Clip to globe circle
      ctx.save()
      ctx.globalCompositeOperation = 'destination-in'
      // only apply to globe — skip, let globe clip naturally

      // Auto-rotate
      if (!s.isDragging) {
        s.rotY += s.rotVelY
        s.rotX += s.rotVelX * 0.98
        s.rotVelX *= 0.95
      }

      raf = requestAnimationFrame(draw)
    }

    // Mouse / touch handlers
    function onMouseDown(e) {
      s.isDragging = true
      s.lastX = e.clientX || e.touches[0].clientX
      s.lastY = e.clientY || e.touches[0].clientY
      clearTimeout(s.idleTimer)
    }

    function onMouseMove(e) {
      if (!s.isDragging) return
      const x = e.clientX || e.touches?.[0]?.clientX
      const y = e.clientY || e.touches?.[0]?.clientY
      if (!x) return
      s.rotY += (x - s.lastX) * 0.005
      s.rotX += (y - s.lastY) * 0.003
      s.rotX = Math.max(-1.2, Math.min(1.2, s.rotX))
      s.lastX = x; s.lastY = y
    }

    function onMouseUp() {
      s.isDragging = false
      s.idleTimer = setTimeout(() => { s.rotVelY = 0.0008 }, 3000)
    }

    function onWheel(e) {
      s.zoom = Math.max(0.6, Math.min(2.5, s.zoom - e.deltaY * 0.001))
    }

    function onClick(e) {
      const rect = canvas.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      const w = canvas.width, h = canvas.height
      const R = 0.9

      for (const city of citiesRef.current) {
        const pos3d = latLonTo3D(city.lat, city.lon, R)
        const proj = project(pos3d, w, h, s.rotY, s.rotX, s.zoom)
        if (!proj.visible) continue
        const dx = mx - proj.px, dy = my - proj.py
        if (Math.sqrt(dx * dx + dy * dy) < 18) {
          setSelectedCity(city.id === selectedCityRef.current ? null : city.id)
          return
        }
      }
      setSelectedCity(null)
    }

    canvas.addEventListener('mousedown', onMouseDown)
    canvas.addEventListener('mousemove', onMouseMove)
    canvas.addEventListener('mouseup', onMouseUp)
    canvas.addEventListener('touchstart', onMouseDown, { passive: true })
    canvas.addEventListener('touchmove', onMouseMove, { passive: true })
    canvas.addEventListener('touchend', onMouseUp)
    canvas.addEventListener('wheel', onWheel, { passive: true })
    canvas.addEventListener('click', onClick)

    draw()

    return () => {
      cancelAnimationFrame(raf)
      canvas.removeEventListener('mousedown', onMouseDown)
      canvas.removeEventListener('mousemove', onMouseMove)
      canvas.removeEventListener('mouseup', onMouseUp)
      canvas.removeEventListener('touchstart', onMouseDown)
      canvas.removeEventListener('touchmove', onMouseMove)
      canvas.removeEventListener('touchend', onMouseUp)
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('click', onClick)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasRef, setSelectedCity]) // cities + selectedCity passed via refs — no re-init on data update
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function PageGlobe() {
  const { liveReadings, gridPulse, setPage } = useGridStore()
  const canvasRef = useRef(null)
  const [selectedCity, setSelectedCity] = useState(null)
  const [canvasSize, setCanvasSize] = useState({ w: 700, h: 700 })
  const containerRef = useRef(null)

  // Build live city data
  const [cityData, setCityData] = useState(() =>
    CITIES.map(c => ({
      ...c, currentKwh: c.baseKwh + (Math.random() - 0.5) * 2,
      stress: Math.random() > 0.85 ? 'critical' : Math.random() > 0.7 ? 'high' : 'normal',
      households: Math.floor(Math.random() * 500 + 200),
      co2: 0,
    }))
  )

  // Update city data from live readings
  useEffect(() => {
    if (!liveReadings || Object.keys(liveReadings).length === 0) return
    setCityData(prev => prev.map(city => {
      // Map city zones to households
      const cityKwh = city.baseKwh + (Math.sin(Date.now() * 0.0001 + city.lat) * 2)
      const stress = cityKwh > city.baseKwh * 1.4 ? 'critical' : cityKwh > city.baseKwh * 1.2 ? 'high' : 'normal'
      return { ...city, currentKwh: Math.max(0.5, cityKwh), stress, co2: cityKwh * 0.82 * 24 }
    }))
  }, [liveReadings, gridPulse])

  // Responsive sizing
  useEffect(() => {
    function resize() {
      if (containerRef.current) {
        const w = Math.min(containerRef.current.clientWidth, 750)
        setCanvasSize({ w, h: Math.min(w, window.innerHeight - 200) })
      }
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  useGlobeRenderer(canvasRef, cityData, selectedCity, setSelectedCity)

  const selectedCityData = selectedCity ? cityData.find(c => c.id === selectedCity) : null
  const totalKwh = cityData.reduce((s, c) => s + (c.currentKwh || 0), 0)
  const mostStressed = cityData.reduce((a, b) => (b.currentKwh > a.currentKwh ? b : a), cityData[0])
  const cleanest = cityData.reduce((a, b) => (b.currentKwh < a.currentKwh ? b : a), cityData[0])
  const totalCo2 = cityData.reduce((s, c) => s + (c.co2 || 0), 0)

  return (
    <div style={{ padding: 16, minHeight: '100vh' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 18, fontWeight: 900, color: '#00d4ff', letterSpacing: 2 }}>
          🌍 INDIA GRID GLOBE
        </div>
        <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.4)', letterSpacing: 1 }}>
          LIVE ENERGY DISTRIBUTION · 8 CITIES · REAL-TIME
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 16, alignItems: 'start' }}>
        {/* Globe Canvas */}
        <div ref={containerRef} style={{ position: 'relative' }}>
          <canvas
            ref={canvasRef}
            width={canvasSize.w}
            height={canvasSize.h}
            style={{
              width: '100%', height: canvasSize.h,
              borderRadius: 12, cursor: 'grab',
              border: '1px solid rgba(0,212,255,0.15)',
              background: '#050a14',
            }}
          />
          <div style={{ position: 'absolute', bottom: 10, left: 10, fontSize: 9, color: 'rgba(224,244,255,0.3)', fontFamily: 'monospace' }}>
            Drag to rotate · Scroll to zoom · Click city to inspect
          </div>
        </div>

        {/* Right Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* City Detail Panel */}
          {selectedCityData ? (
            <div style={{
              background: 'rgba(0,212,255,0.05)', border: '1px solid rgba(0,212,255,0.3)',
              borderRadius: 10, padding: 16, backdropFilter: 'blur(10px)',
              animation: 'slideInRight 0.3s ease',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 14, fontWeight: 700, color: '#00ffcc' }}>
                  {selectedCityData.name}
                </div>
                <button onClick={() => setSelectedCity(null)} style={{ background: 'transparent', border: 'none', color: 'rgba(224,244,255,0.5)', cursor: 'pointer', fontSize: 16 }}>×</button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                {[
                  { label: 'ZONE', value: selectedCityData.zone },
                  { label: 'kWh NOW', value: `${selectedCityData.currentKwh?.toFixed(1)} kWh` },
                  { label: 'HOUSEHOLDS', value: selectedCityData.households },
                  { label: 'CO₂/DAY', value: `${selectedCityData.co2?.toFixed(0)} kg` },
                ].map(({ label, value }) => (
                  <div key={label} style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 6, padding: '8px 10px' }}>
                    <div style={{ fontSize: 8, color: 'rgba(224,244,255,0.4)', letterSpacing: 1, marginBottom: 3 }}>{label}</div>
                    <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 13, fontWeight: 700, color: '#00d4ff' }}>{value}</div>
                  </div>
                ))}
              </div>

              {/* Stress badge */}
              <div style={{
                display: 'inline-block', padding: '4px 10px', borderRadius: 4, marginBottom: 12,
                background: selectedCityData.stress === 'critical' ? 'rgba(255,68,68,0.2)' : selectedCityData.stress === 'high' ? 'rgba(255,170,0,0.2)' : 'rgba(0,255,136,0.15)',
                border: `1px solid ${getStressColor(selectedCityData.stress)}44`,
                color: getStressColor(selectedCityData.stress), fontSize: 9, fontWeight: 700, letterSpacing: 1,
              }}>
                GRID STRESS: {(selectedCityData.stress || 'NORMAL').toUpperCase()}
              </div>

              <button
                onClick={() => setPage('comparison')}
                style={{
                  width: '100%', padding: '8px', background: 'rgba(0,212,255,0.1)',
                  border: '1px solid rgba(0,212,255,0.3)', borderRadius: 6, color: '#00d4ff',
                  fontFamily: 'Orbitron,monospace', fontSize: 9, fontWeight: 700, cursor: 'pointer',
                  letterSpacing: 1, transition: 'all 0.2s',
                }}
              >
                VIEW CITY HOUSEHOLDS →
              </button>
            </div>
          ) : (
            <div style={{
              background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(0,212,255,0.1)',
              borderRadius: 10, padding: 16, textAlign: 'center', color: 'rgba(224,244,255,0.3)', fontSize: 11,
            }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>🌍</div>
              Click any city node on the globe to inspect live data
            </div>
          )}

          {/* City List */}
          <div style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(0,212,255,0.15)', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(0,212,255,0.1)', fontFamily: 'Orbitron,monospace', fontSize: 9, letterSpacing: 1.5, color: '#00ffcc' }}>
              ⚡ CITY GRID NODES
            </div>
            {cityData.map(city => {
              const color = getStressColor(city.stress)
              const kwh = city.currentKwh || city.baseKwh
              const barW = Math.min((kwh / 22) * 100, 100)
              return (
                <div
                  key={city.id}
                  onClick={() => setSelectedCity(city.id === selectedCity ? null : city.id)}
                  style={{
                    padding: '8px 14px', cursor: 'pointer', borderBottom: '1px solid rgba(0,212,255,0.05)',
                    background: selectedCity === city.id ? 'rgba(0,212,255,0.08)' : 'transparent',
                    transition: 'background 0.2s',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                    <span style={{ fontSize: 11, fontWeight: 500, color: selectedCity === city.id ? '#00ffcc' : 'rgba(224,244,255,0.8)' }}>{city.name}</span>
                    <span style={{ fontFamily: 'Orbitron,monospace', fontSize: 10, color }}>
                      {kwh.toFixed(1)} kWh
                    </span>
                  </div>
                  <div style={{ height: 3, background: 'rgba(0,212,255,0.1)', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ width: `${barW}%`, height: '100%', background: color, borderRadius: 2, transition: 'width 0.5s ease' }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Bottom Stats Bar */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginTop: 16,
        background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(0,212,255,0.15)',
        borderRadius: 10, padding: 14, backdropFilter: 'blur(8px)',
      }}>
        {[
          { label: 'TOTAL INDIA GRID LOAD', value: `${totalKwh.toFixed(1)} kWh`, color: '#00d4ff', live: true },
          { label: 'MOST STRESSED CITY', value: mostStressed.name.toUpperCase(), color: '#ff4444' },
          { label: 'TOTAL CO₂ THIS HOUR', value: `${(totalCo2 / 24).toFixed(0)} kg`, color: '#ffaa00' },
          { label: 'CLEANEST CITY', value: cleanest.name.toUpperCase(), color: '#00ff88' },
        ].map(({ label, value, color, live }) => (
          <div key={label} style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 8, color: 'rgba(224,244,255,0.35)', letterSpacing: 1.5, marginBottom: 4, textTransform: 'uppercase' }}>{label}</div>
            <div style={{
              fontFamily: 'Orbitron,monospace', fontSize: 14, fontWeight: 700, color,
              textShadow: `0 0 10px ${color}66`,
              animation: live ? 'liveKwhTick 3s ease-in-out infinite' : undefined,
            }}>{value}</div>
          </div>
        ))}
      </div>

      <style>{`
        @keyframes slideInRight { from { opacity:0; transform:translateX(20px); } to { opacity:1; transform:translateX(0); } }
        @keyframes liveKwhTick { 0%,100%{opacity:1} 50%{opacity:0.7} }
      `}</style>
    </div>
  )
}
