/**
 * GridPulse V3 — Page 9: Global Grid Globe
 * Full-world landmass overlay with highlighted city hotspots and memoized scene data.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html, Line, OrbitControls } from '@react-three/drei'
import { EffectComposer, Bloom, ChromaticAberration } from '@react-three/postprocessing'
import * as THREE from 'three'
import { useGridStore } from './store'
import { useAdaptiveQuality } from './hooks/useAdaptiveQuality'
import { normalizeVisualSettings } from './utils/normalize'
import {
  CITY_BLUEPRINTS,
  METRIC_CONFIG,
  POWER_CORRIDORS,
  REGION_FILTERS,
  WORLD_ISLANDS,
  WORLD_LANDMASSES,
} from './data/globeWorldData'

const GLOBE_RADIUS = 2.5
const GLOBE_ROTATION = [THREE.MathUtils.degToRad(10), THREE.MathUtils.degToRad(-18), 0]

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function latLonToVector3(lat, lon, radius) {
  const phi = (90 - lat) * (Math.PI / 180)
  const theta = (lon + 180) * (Math.PI / 180)
  return new THREE.Vector3(
    -(radius * Math.sin(phi) * Math.cos(theta)),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  )
}

function lonLatToCanvas(lon, lat, width, height) {
  return {
    x: ((lon + 180) / 360) * width,
    y: ((90 - lat) / 180) * height,
  }
}

function getStressColor(stress) {
  if (stress === 'critical') return '#ff5b4d'
  if (stress === 'high') return '#ffaa00'
  if (stress === 'elevated') return '#36b6ff'
  return '#00ff99'
}

function getMetricColor(mode, city) {
  if (mode === 'load') return getStressColor(city.stress)
  if (mode === 'carbon') {
    if (city.co2 >= 290) return '#ff6f59'
    if (city.co2 >= 230) return '#ffaa00'
    return '#00ffcc'
  }
  if (city.reliability >= 99) return '#00ff99'
  if (city.reliability >= 97.5) return '#00d4ff'
  return '#ffaa00'
}

function buildWorldTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  WORLD_LANDMASSES.forEach(({ points }) => {
    ctx.save()
    ctx.beginPath()
    points.forEach(([lon, lat], index) => {
      const point = lonLatToCanvas(lon, lat, canvas.width, canvas.height)
      if (index === 0) ctx.moveTo(point.x, point.y)
      else ctx.lineTo(point.x, point.y)
    })
    ctx.closePath()
    ctx.fillStyle = 'rgba(10, 76, 122, 0.28)'
    ctx.shadowColor = 'rgba(0, 212, 255, 0.55)'
    ctx.shadowBlur = 30
    ctx.fill()
    ctx.restore()

    ctx.save()
    ctx.beginPath()
    points.forEach(([lon, lat], index) => {
      const point = lonLatToCanvas(lon, lat, canvas.width, canvas.height)
      if (index === 0) ctx.moveTo(point.x, point.y)
      else ctx.lineTo(point.x, point.y)
    })
    ctx.closePath()
    ctx.strokeStyle = 'rgba(158, 241, 255, 0.92)'
    ctx.lineWidth = 3.5
    ctx.stroke()
    ctx.restore()
  })

  ctx.globalCompositeOperation = 'lighter'
  CITY_BLUEPRINTS.forEach((city) => {
    const { x, y } = lonLatToCanvas(city.lon, city.lat, canvas.width, canvas.height)
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 30)
    glow.addColorStop(0, 'rgba(255,255,255,0.95)')
    glow.addColorStop(0.2, 'rgba(0,255,204,0.8)')
    glow.addColorStop(0.45, 'rgba(0,212,255,0.35)')
    glow.addColorStop(1, 'rgba(0,212,255,0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(x, y, 30, 0, Math.PI * 2)
    ctx.fill()
  })

  WORLD_ISLANDS.forEach(([lon, lat, radius]) => {
    const { x, y } = lonLatToCanvas(lon, lat, canvas.width, canvas.height)
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.6)
    glow.addColorStop(0, 'rgba(180,245,255,0.95)')
    glow.addColorStop(0.4, 'rgba(0,212,255,0.45)')
    glow.addColorStop(1, 'rgba(0,212,255,0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(x, y, radius * 2.6, 0, Math.PI * 2)
    ctx.fill()
  })

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

function Starfield({ count = 780 }) {
  const coords = useMemo(() => {
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) {
      const radius = 35 + Math.random() * 40
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = radius * Math.cos(phi)
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta)
    }
    return positions
  }, [count])

  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={coords.length / 3} array={coords} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial size={0.11} color="#d8ecff" transparent opacity={0.78} sizeAttenuation />
    </points>
  )
}

function GlobeShell({ landTexture }) {
  return (
    <group>
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS, 48, 48]} />
        <meshStandardMaterial color="#04111f" emissive="#082640" emissiveIntensity={0.85} roughness={0.82} metalness={0.18} />
      </mesh>

      <mesh renderOrder={1}>
        <sphereGeometry args={[GLOBE_RADIUS + 0.012, 48, 48]} />
        <meshBasicMaterial map={landTexture} transparent opacity={0.96} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>

      <mesh renderOrder={2}>
        <sphereGeometry args={[GLOBE_RADIUS + 0.02, 40, 40]} />
        <meshBasicMaterial color="#00d4ff" transparent opacity={0.05} wireframe depthWrite={false} />
      </mesh>

      <mesh renderOrder={0}>
        <sphereGeometry args={[GLOBE_RADIUS * 1.06, 48, 48]} />
        <meshBasicMaterial color="#00cfff" transparent opacity={0.045} side={THREE.BackSide} depthWrite={false} />
      </mesh>
    </group>
  )
}

function WorldCoastlines() {
  const coastlines = useMemo(
    () =>
      WORLD_LANDMASSES.map(({ id, points }) => ({
        id,
        points: points.map(([lon, lat]) => latLonToVector3(lat, lon, GLOBE_RADIUS + 0.025)),
      })),
    []
  )

  return (
    <group>
      {coastlines.map((line) => (
        <Line key={line.id} points={line.points} color="#b1f1ff" transparent opacity={0.7} lineWidth={1.2} />
      ))}
      {WORLD_ISLANDS.map(([lon, lat, size], index) => (
        <mesh key={`island-${index}`} position={latLonToVector3(lat, lon, GLOBE_RADIUS + 0.028)}>
          <sphereGeometry args={[size * 0.0015, 10, 10]} />
          <meshBasicMaterial color="#9befff" transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  )
}

function ArcParticles({ curve, color, active }) {
  const pointsRef = useRef()
  const particles = useMemo(
    () =>
      Array.from({ length: active ? 8 : 5 }, (_, index) => ({
        t: index / (active ? 8 : 5),
        speed: (active ? 0.24 : 0.16) + index * 0.01,
      })),
    [active]
  )

  useFrame((_, delta) => {
    const positions = pointsRef.current?.geometry?.attributes?.position?.array
    if (!positions) return

    particles.forEach((particle, index) => {
      particle.t = (particle.t + delta * particle.speed) % 1
      const point = curve.getPoint(particle.t)
      positions[index * 3] = point.x
      positions[index * 3 + 1] = point.y
      positions[index * 3 + 2] = point.z
    })

    pointsRef.current.geometry.attributes.position.needsUpdate = true
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={particles.length} array={new Float32Array(particles.length * 3)} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial size={active ? 0.055 : 0.04} color={color} transparent opacity={active ? 0.95 : 0.65} sizeAttenuation />
    </points>
  )
}

function EnergyCorridor({ from, to, stress, active }) {
  const curve = useMemo(() => {
    const midpoint = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5)
    const distance = from.distanceTo(to)
    midpoint.normalize().multiplyScalar(GLOBE_RADIUS + distance * 0.34)
    return new THREE.QuadraticBezierCurve3(from, midpoint, to)
  }, [from, to])

  const curvePoints = useMemo(() => curve.getPoints(active ? 40 : 28), [curve, active])
  const color = getStressColor(stress)

  return (
    <group>
      <Line points={curvePoints} color={color} transparent opacity={active ? 0.42 : 0.18} lineWidth={active ? 1.8 : 1.1} />
      <ArcParticles curve={curve} color={color} active={active} />
    </group>
  )
}

function CityMarker({ city, mode, isSelected, isHovered, isDimmed, onSelect, onHover }) {
  const anchor = useMemo(() => latLonToVector3(city.lat, city.lon, GLOBE_RADIUS + 0.03), [city.lat, city.lon])
  const normal = useMemo(() => anchor.clone().normalize(), [anchor])
  const orientation = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal), [normal])
  const labelOffset = useMemo(() => normal.clone().multiplyScalar(0.2), [normal])
  const ringRef = useRef()
  const haloRef = useRef()
  const color = getMetricColor(mode, city)
  const towerHeight = THREE.MathUtils.lerp(0.16, 0.92, clamp((city.loadRatio - 0.75) / 0.78, 0, 1))

  useFrame(({ clock }) => {
    const pulse = 1 + Math.sin(clock.elapsedTime * 2.2 + city.phase) * 0.12
    const emphasis = isSelected ? 1.25 : isHovered ? 1.14 : 1
    if (ringRef.current) {
      ringRef.current.scale.setScalar(pulse * emphasis)
      ringRef.current.material.opacity = isDimmed ? 0.12 : isSelected ? 0.78 : isHovered ? 0.56 : 0.32
    }
    if (haloRef.current) {
      const haloScale = 0.9 + Math.sin(clock.elapsedTime * 2.8 + city.phase) * 0.08 + (isSelected ? 0.2 : 0)
      haloRef.current.scale.setScalar(haloScale)
      haloRef.current.material.opacity = isDimmed ? 0.14 : isSelected ? 0.82 : 0.62
    }
  })

  return (
    <group position={anchor}>
      <mesh
        onClick={(event) => {
          event.stopPropagation()
          onSelect(city.id)
        }}
        onPointerOver={(event) => {
          event.stopPropagation()
          onHover(city.id)
        }}
        onPointerOut={() => onHover(null)}
      >
        <sphereGeometry args={[isSelected ? 0.062 : 0.046, 14, 14]} />
        <meshBasicMaterial color={color} transparent opacity={isDimmed ? 0.32 : 1} />
      </mesh>

      <group quaternion={orientation}>
        <mesh position={[0, towerHeight / 2, 0]}>
          <cylinderGeometry args={[0.012, 0.027, towerHeight, 10]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={isSelected ? 2.8 : 1.7} transparent opacity={isDimmed ? 0.2 : 0.72} />
        </mesh>

        <mesh ref={ringRef} position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.07, 0.096, 32]} />
          <meshBasicMaterial color={color} transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>

        <mesh ref={haloRef} position={[0, towerHeight + 0.03, 0]}>
          <sphereGeometry args={[0.034, 12, 12]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.72} />
        </mesh>
      </group>

      {(isSelected || isHovered) && (
        <Html position={[labelOffset.x, labelOffset.y + towerHeight * 0.12, labelOffset.z]} distanceFactor={11} center occlude>
          <div
            style={{
              pointerEvents: 'none',
              userSelect: 'none',
              whiteSpace: 'nowrap',
              padding: '4px 8px',
              borderRadius: 8,
              background: 'rgba(2, 12, 24, 0.9)',
              border: `1px solid ${color}55`,
              color: '#e8fbff',
              fontFamily: 'Orbitron, sans-serif',
              fontSize: 10,
              fontWeight: 700,
              boxShadow: `0 0 22px ${color}33`,
            }}
          >
            {city.name} · {city.currentKwh.toFixed(1)} kWh
          </div>
        </Html>
      )}
    </group>
  )
}

export default function PageGlobe() {
  const quality = useAdaptiveQuality()
  const settings = useGridStore(s => s.settings)
  const visual = normalizeVisualSettings(settings)
  const focusedCityId = useGridStore(s => (s.filters.city && s.filters.city !== 'all' ? s.filters.city : null))
  const setFilter = useGridStore(s => s.setFilter)
  const setFocusedCityId = (id) => setFilter('city', id || 'all')
  // Primitive selectors: the globe only needs counts, so new meter readings don't re-render the scene.
  const liveSignal = useGridStore(s => Object.keys(s.liveReadings).length)
  const currentAlerts = useGridStore(s => s.alerts.reduce((n, a) => (a.status !== 'resolved' ? n + 1 : n), 0))
  const gridPulse = useGridStore(s => s.gridPulse)
  const kpis = useGridStore(s => s.kpis)
  const setPage = useGridStore(s => s.setPage)
  const [selectedRegion, setSelectedRegion] = useState('All')
  const [metricMode, setMetricMode] = useState('load')
  // Selection is the store's focusedCityId, so the command palette, briefing and URL (?city=) drive it too.
  const selectedCity = CITY_BLUEPRINTS.some(c => c.id === focusedCityId) ? focusedCityId : null
  const setSelectedCity = (next) => setFocusedCityId(typeof next === 'function' ? next(selectedCity) : next)
  const [hoveredCity, setHoveredCity] = useState(null)
  const [tick, setTick] = useState(0)

  const landTexture = useMemo(() => buildWorldTexture(), [])

  useEffect(() => {
    return () => landTexture?.dispose?.()
  }, [landTexture])

  useEffect(() => {
    const interval = window.setInterval(() => setTick((value) => value + 1), 3600)
    return () => window.clearInterval(interval)
  }, [])

  const nationalStress = useMemo(() => {
    const raw = Number(gridPulse?.grid_stress_pct ?? kpis.grid_stress)
    return Number.isFinite(raw) ? raw : 68
  }, [gridPulse, kpis.grid_stress])

  const cityData = useMemo(() => {
    const regionBias = {
      Americas: 0.04,
      Europe: 0.02,
      Africa: 0.01,
      'Middle East': 0.05,
      'Asia-Pacific': 0.08,
    }

    return CITY_BLUEPRINTS.map((city) => {
      const waveform = Math.sin(tick * 0.55 + city.phase) * 0.16 + Math.cos(tick * 0.24 + city.lon * 0.04) * 0.08
      const loadRatio = clamp(
        0.8 + nationalStress / 260 + (city.households / 1200) * 0.22 + liveSignal * 0.004 + regionBias[city.region] + waveform,
        0.72,
        1.58
      )
      const renewableShare = clamp(city.renewableBase + Math.cos(tick * 0.32 + city.phase * 2) * 3.2, 14, 68)
      const reliability = clamp(city.reliabilityBase - (loadRatio - 1) * 8.5 + Math.sin(tick * 0.31 + city.phase) * 0.7, 92.2, 99.9)
      const currentKwh = city.baseKwh * loadRatio
      const co2 = currentKwh * 0.82 * 24 * (1 - renewableShare * 0.0025)
      const stress = loadRatio > 1.42 ? 'critical' : loadRatio > 1.18 ? 'high' : loadRatio > 0.98 ? 'elevated' : 'normal'

      return {
        ...city,
        currentKwh,
        co2,
        reliability,
        renewableShare,
        loadRatio,
        stress,
        trendPct: (loadRatio - 1) * 100,
      }
    })
  }, [tick, nationalStress, liveSignal])

  const visibleCities = useMemo(
    () => cityData.filter((city) => selectedRegion === 'All' || city.region === selectedRegion),
    [cityData, selectedRegion]
  )
  const visibleCityIds = useMemo(() => new Set(visibleCities.map((city) => city.id)), [visibleCities])

  useEffect(() => {
    if (selectedCity && !visibleCityIds.has(selectedCity)) setSelectedRegion('All')
    if (hoveredCity && !visibleCityIds.has(hoveredCity)) setHoveredCity(null)
  }, [selectedCity, hoveredCity, visibleCityIds])

  const cityLookup = useMemo(() => new Map(cityData.map((city) => [city.id, city])), [cityData])
  const activeCorridors = useMemo(
    () =>
      POWER_CORRIDORS
        .filter(([fromId, toId]) => visibleCityIds.has(fromId) && visibleCityIds.has(toId))
        .map(([fromId, toId]) => {
          const from = cityLookup.get(fromId)
          const to = cityLookup.get(toId)
          if (!from || !to) return null
          const stress = from.loadRatio >= to.loadRatio ? from.stress : to.stress
          return {
            id: `${fromId}-${toId}`,
            from: latLonToVector3(from.lat, from.lon, GLOBE_RADIUS + 0.01),
            to: latLonToVector3(to.lat, to.lon, GLOBE_RADIUS + 0.01),
            stress,
            active: selectedCity ? fromId === selectedCity || toId === selectedCity : false,
          }
        })
        .filter(Boolean),
    [cityLookup, selectedCity, visibleCityIds]
  )

  const metric = METRIC_CONFIG[metricMode]
  const metricMax = useMemo(() => Math.max(1, ...visibleCities.map((city) => metric.value(city))), [visibleCities, metric])
  const sortedCities = useMemo(() => [...visibleCities].sort((a, b) => metric.value(b) - metric.value(a)), [visibleCities, metric])
  const focusedCity = useMemo(
    () => cityData.find((city) => city.id === selectedCity) || sortedCities[0] || cityData[0],
    [cityData, selectedCity, sortedCities]
  )
  const totalKwh = useMemo(() => visibleCities.reduce((sum, city) => sum + city.currentKwh, 0), [visibleCities])
  const activeHotspots = useMemo(() => visibleCities.filter((city) => city.stress === 'high' || city.stress === 'critical').length, [visibleCities])
  const bestStability = useMemo(
    () => cityData.reduce((best, city) => (city.reliability > best.reliability ? city : best), cityData[0] || CITY_BLUEPRINTS[0]),
    [cityData]
  )
  const lowestCarbon = useMemo(
    () => cityData.reduce((best, city) => (city.co2 < best.co2 ? city : best), cityData[0] || CITY_BLUEPRINTS[0]),
    [cityData]
  )
  const totalHouseholds = useMemo(() => visibleCities.reduce((sum, city) => sum + city.households, 0), [visibleCities])

  const filterButtonStyle = (active, tint) => ({
    padding: '7px 10px',
    borderRadius: 4,
    border: `1px solid ${active ? tint : 'rgba(0,212,255,0.16)'}`,
    background: active ? `${tint}22` : 'rgba(0,0,0,0.2)',
    color: active ? tint : 'rgba(224,244,255,0.72)',
    fontSize: 10,
    letterSpacing: 0.5,
    cursor: 'pointer',
    fontWeight: 700,
  })

  return (
    <div style={{ padding: 16, minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 18, fontWeight: 900, color: '#00d4ff', letterSpacing: 2 }}>
            GLOBAL GRID GLOBE
          </div>
          <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.46)', letterSpacing: 1.2, marginTop: 4 }}>
            FULL WORLD COVERAGE · {CITY_BLUEPRINTS.length} CITY HOTSPOTS · LIVE ENERGY FLOW
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {Object.keys(METRIC_CONFIG).map((mode) => (
            <button key={mode} onClick={() => setMetricMode(mode)} style={filterButtonStyle(metricMode === mode, mode === 'load' ? '#00d4ff' : mode === 'carbon' ? '#ffaa00' : '#00ff99')}>
              {METRIC_CONFIG[mode].label.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="globe-page-layout">
        <div style={{ position: 'relative', height: 'clamp(380px, 68vh, 680px)', alignSelf: 'start', borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(0,212,255,0.16)', background: 'radial-gradient(circle at 30% 20%, rgba(0,212,255,0.08), transparent 38%), #04111b' }}>
          <Canvas
            camera={{ position: [0, 0, 7.2], fov: 39 }}
            dpr={quality.dpr}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
            aria-label={`Interactive 3D globe — ${visibleCities.length} city hotspots, colored by ${metric.label.toLowerCase()}`}
            onPointerMissed={() => {
              setSelectedCity(null)
              setHoveredCity(null)
            }}
          >
            <color attach="background" args={['#04111b']} />
            <ambientLight intensity={0.55} />
            <pointLight position={[7, 5, 10]} intensity={1.65} color="#7ee8ff" />
            <pointLight position={[-8, -6, -8]} intensity={0.65} color="#00ffcc" />

            <Starfield count={quality.starCount} />

            <group rotation={GLOBE_ROTATION}>
              <GlobeShell landTexture={landTexture} />
              <WorldCoastlines />

              {activeCorridors.map((corridor) => (
                <EnergyCorridor key={corridor.id} from={corridor.from} to={corridor.to} stress={corridor.stress} active={corridor.active} />
              ))}

              {cityData.map((city) => (
                <CityMarker
                  key={city.id}
                  city={city}
                  mode={metricMode}
                  isSelected={selectedCity === city.id}
                  isHovered={hoveredCity === city.id}
                  isDimmed={selectedRegion !== 'All' && city.region !== selectedRegion}
                  onSelect={(cityId) => setSelectedCity((current) => (current === cityId ? null : cityId))}
                  onHover={setHoveredCity}
                />
              ))}
            </group>

            <OrbitControls
              enablePan={false}
              minDistance={4.9}
              maxDistance={10.2}
              autoRotate={!selectedCity && !visual.reducedMotion}
              autoRotateSpeed={0.32}
              minPolarAngle={Math.PI / 4.3}
              maxPolarAngle={Math.PI / 1.72}
            />

            <EffectComposer>
              <Bloom luminanceThreshold={0.22} luminanceSmoothing={0.75} intensity={quality.bloomIntensity * (visual.bloomIntensity / 1.5)} />
              <ChromaticAberration offset={quality.chromaticOffset} />
            </EffectComposer>
          </Canvas>

          <div style={{ position: 'absolute', top: 14, left: 14, maxWidth: 280, padding: '12px 14px', borderRadius: 8, background: 'rgba(2,12,24,0.72)', border: '1px solid rgba(0,212,255,0.16)', backdropFilter: 'blur(10px)' }}>
            <div style={{ fontSize: 9, letterSpacing: 1.4, color: '#00ffcc', marginBottom: 6, fontFamily: 'Orbitron, monospace' }}>
              WORLD OVERLAY
            </div>
            <div style={{ fontSize: 12, lineHeight: 1.55, color: 'rgba(224,244,255,0.82)' }}>
              {metric.description}
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
              {[
                ['Normal', '#00ff99'],
                ['Elevated', '#36b6ff'],
                ['High', '#ffaa00'],
                ['Critical', '#ff5b4d'],
              ].map(([label, color]) => (
                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, color: 'rgba(224,244,255,0.7)' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, boxShadow: `0 0 10px ${color}` }} />
                  {label}
                </div>
              ))}
            </div>
          </div>

          <div style={{ position: 'absolute', bottom: 12, left: 12, fontSize: 9, color: 'rgba(224,244,255,0.35)', fontFamily: 'monospace', pointerEvents: 'none', letterSpacing: 0.8 }}>
            DRAG TO ROTATE · SCROLL TO ZOOM · CLICK A CITY TO PIN ITS METRICS
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
          <div style={{ padding: 14, borderRadius: 8, background: 'rgba(0,0,0,0.28)', border: '1px solid rgba(0,212,255,0.12)' }}>
            <div style={{ fontSize: 9, letterSpacing: 1.4, color: '#00ffcc', marginBottom: 10, fontFamily: 'Orbitron, monospace' }}>
              REGION FILTER
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {REGION_FILTERS.map((region) => (
                <button key={region} onClick={() => setSelectedRegion(region)} style={filterButtonStyle(selectedRegion === region, '#00d4ff')}>
                  {region.toUpperCase()}
                </button>
              ))}
            </div>
            <div style={{ marginTop: 12, fontSize: 11, lineHeight: 1.6, color: 'rgba(224,244,255,0.66)' }}>
              {visibleCities.length} highlighted cities · {totalHouseholds.toLocaleString('en-US')} monitored households · {activeHotspots} active hotspots
            </div>
          </div>

          <div style={{ padding: 16, borderRadius: 8, background: 'rgba(0,212,255,0.06)', border: '1px solid rgba(0,212,255,0.22)', backdropFilter: 'blur(12px)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 9, letterSpacing: 1.3, color: '#00ffcc', fontFamily: 'Orbitron, monospace', marginBottom: 5 }}>
                  {selectedCity ? 'CITY FOCUS' : 'NETWORK LEADER'}
                </div>
                <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 17, fontWeight: 700, color: '#e9fbff' }}>
                  {focusedCity?.name || 'Global View'}
                </div>
              </div>
              {selectedCity && (
                <button onClick={() => setSelectedCity(null)} aria-label="Clear selected city" style={{ border: 'none', background: 'transparent', color: 'rgba(224,244,255,0.6)', cursor: 'pointer', fontSize: 20, lineHeight: 1 }}>
                  ×
                </button>
              )}
            </div>

            {focusedCity && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                  {[
                    ['REGION', focusedCity.region],
                    ['LOAD NOW', `${focusedCity.currentKwh.toFixed(1)} kWh`],
                    ['CO2 / DAY', `${focusedCity.co2.toFixed(0)} kg`],
                    ['STABILITY', `${focusedCity.reliability.toFixed(1)}%`],
                    ['RENEWABLE', `${focusedCity.renewableShare.toFixed(0)}%`],
                    ['HOUSEHOLDS', focusedCity.households.toLocaleString('en-US')],
                  ].map(([label, value]) => (
                    <div key={label} style={{ padding: '10px 11px', borderRadius: 6, background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.04)' }}>
                      <div style={{ fontSize: 8, color: 'rgba(224,244,255,0.42)', letterSpacing: 1.1, marginBottom: 4 }}>{label}</div>
                      <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 12, color: '#00d4ff', fontWeight: 700 }}>{value}</div>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'inline-block', marginTop: 12, padding: '5px 10px', borderRadius: 4, background: `${getStressColor(focusedCity.stress)}22`, border: `1px solid ${getStressColor(focusedCity.stress)}55`, color: getStressColor(focusedCity.stress), fontSize: 10, fontWeight: 700, letterSpacing: 1 }}>
                  GRID STRESS: {focusedCity.stress.toUpperCase()}
                </div>

                <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
                  {[
                    ['Load trend', clamp((focusedCity.currentKwh / 20) * 100, 8, 100), '#00d4ff'],
                    ['Carbon pressure', clamp((focusedCity.co2 / 320) * 100, 8, 100), '#ffaa00'],
                    ['Resilience', focusedCity.reliability, '#00ff99'],
                  ].map(([label, value, color]) => (
                    <div key={label}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(224,244,255,0.72)', marginBottom: 5 }}>
                        <span>{label}</span>
                        <span>{typeof value === 'number' ? value.toFixed(0) : value}%</span>
                      </div>
                      <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                        <div style={{ width: `${clamp(value, 0, 100)}%`, height: '100%', background: color, boxShadow: `0 0 12px ${color}77` }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 14 }}>
                  <div style={{ fontSize: 9, letterSpacing: 1.2, color: 'rgba(224,244,255,0.4)', fontFamily: 'Orbitron, monospace' }}>DRILLDOWN</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <button
                      onClick={() => { setFocusedCityId(focusedCity.id); setPage('analytics') }}
                      style={{ padding: '8px', borderRadius: 6, border: '1px solid rgba(0,212,255,0.2)', background: 'rgba(0,212,255,0.1)', color: '#00d4ff', cursor: 'pointer', fontSize: 9, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}
                    >
                      Analytics
                    </button>
                    <button
                      onClick={() => { setFocusedCityId(focusedCity.id); setPage('stress') }}
                      style={{ padding: '8px', borderRadius: 6, border: '1px solid rgba(255,170,0,0.2)', background: 'rgba(255,170,0,0.1)', color: '#ffaa00', cursor: 'pointer', fontSize: 9, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}
                    >
                      Alerts
                    </button>
                    <button
                      onClick={() => { setFocusedCityId(focusedCity.id); setPage('city') }}
                      style={{ gridColumn: 'span 2', padding: '8px', borderRadius: 6, border: '1px solid rgba(0,255,153,0.2)', background: 'rgba(0,255,153,0.1)', color: '#00ff99', cursor: 'pointer', fontSize: 9, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}
                    >
                      City Dashboard
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, borderRadius: 8, overflow: 'hidden', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(0,212,255,0.12)' }}>
            <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(0,212,255,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 9, letterSpacing: 1.4, color: '#00ffcc', fontFamily: 'Orbitron, monospace' }}>
                CITY HOTSPOTS
              </div>
              <div style={{ fontSize: 10, color: 'rgba(224,244,255,0.46)' }}>{metric.label.toUpperCase()} SORT</div>
            </div>

            <div style={{ overflowY: 'auto', maxHeight: 360 }}>
              {sortedCities.map((city) => {
                const color = getMetricColor(metricMode, city)
                const width = clamp(metric.ratio(city, metricMax) * 100, 8, 100)
                const selected = city.id === selectedCity
                return (
                  <button
                    key={city.id}
                    onClick={() => setSelectedCity((current) => (current === city.id ? null : city.id))}
                    aria-pressed={selected}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: selected ? 'rgba(0,212,255,0.08)' : 'transparent',
                      border: 'none',
                      borderBottom: '1px solid rgba(0,212,255,0.05)',
                      padding: '11px 14px',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 12, color: selected ? '#00ffcc' : 'rgba(224,244,255,0.88)', fontWeight: 600 }}>{city.name}</span>
                      <span style={{ fontFamily: 'Orbitron, monospace', fontSize: 10, color }}>{metric.format(city)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 10, color: 'rgba(224,244,255,0.52)', marginBottom: 6 }}>
                      <span>{city.region}</span>
                      <span>{city.trendPct >= 0 ? '+' : ''}{city.trendPct.toFixed(1)}% trend</span>
                    </div>
                    <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                      <div style={{ width: `${width}%`, height: '100%', borderRadius: 2, background: color, boxShadow: `0 0 12px ${color}66` }} />
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="globe-stats-grid" style={{ marginTop: 16 }}>
        {[
          { label: 'GLOBAL LIVE LOAD', value: `${totalKwh.toFixed(1)} kWh`, color: '#00d4ff' },
          { label: 'LIVE ALERTS', value: String(currentAlerts), color: '#ff5b4d' },
          { label: 'BEST STABILITY CITY', value: bestStability?.name?.toUpperCase?.() || 'N/A', color: '#00ff99' },
          { label: 'LOWEST CARBON CITY', value: lowestCarbon?.name?.toUpperCase?.() || 'N/A', color: '#ffaa00' },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ padding: '14px 16px', borderRadius: 8, textAlign: 'center', background: 'rgba(0,0,0,0.34)', border: '1px solid rgba(0,212,255,0.12)' }}>
            <div style={{ fontSize: 8, color: 'rgba(224,244,255,0.35)', letterSpacing: 1.5, marginBottom: 6 }}>{label}</div>
            <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 15, fontWeight: 700, color, textShadow: `0 0 14px ${color}44` }}>{value}</div>
          </div>
        ))}
      </div>

      <style>{`
        .globe-page-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 360px;
          gap: 16px;
          flex: 1;
          min-height: 0;
        }
        .globe-stats-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }
        @media (max-width: 1180px) {
          .globe-page-layout {
            grid-template-columns: minmax(0, 1fr);
          }
          .globe-stats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 680px) {
          .globe-stats-grid {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </div>
  )
}
