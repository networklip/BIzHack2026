/**
 * GridPulse — 3D Terrain Heatmap (Page 4)
 * PlaneGeometry with vertex displacement = kWh intensity
 * Bloom post-processing, OrbitControls with damping
 */
import { useRef, useMemo, useState, useEffect } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Text } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import * as THREE from 'three'
import { getWeeklyKwh } from './utils/gridMath'

const TERRAIN_EMISSIVE = new THREE.Color(0.1, 0.1, 0.1)

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const HOURS = Array.from({ length: 24 }, (_, i) => i)

function kwhToColor(kwh, maxKwh = 15) {
  const t = Math.min(kwh / maxKwh, 1)
  if (t < 0.5) {
    // Blue → Amber
    const s = t * 2
    return new THREE.Color(
      s * 1.0,
      s * 0.67,
      1.0 - s * 1.0
    )
  } else {
    // Amber → Red
    const s = (t - 0.5) * 2
    return new THREE.Color(1.0, 0.67 * (1 - s), 0)
  }
}

function TerrainMesh({ hhType, hasSolar, onHover }) {
  const meshRef = useRef()
  const springRef = useRef(0)
  const lastDataRef = useRef(null)

  // Build grid data
  const gridData = useMemo(() => {
    const data = []
    for (let d = 0; d < 7; d++) {
      const row = []
      for (let h = 0; h < 24; h++) {
        row.push(getWeeklyKwh(hhType, h, d, hasSolar))
      }
      data.push(row)
    }
    return data
  }, [hhType, hasSolar])

  const maxKwh = useMemo(() => Math.max(...gridData.flat()), [gridData])

  // Map a world-space hit point back to the (day, hour) cell it sits over.
  function cellAt(point) {
    const h = Math.round((point.x / 12 + 0.5) * 23)
    const d = Math.round((point.z / 4 + 0.5) * 6)
    if (h < 0 || h > 23 || d < 0 || d > 6) return null
    return { day: d, hour: h, kwh: gridData[d][h] }
  }

  // Build geometry with vertex colors
  const { positions, colors, indices } = useMemo(() => {
    const W = 24, H = 7
    const positions = new Float32Array(W * H * 3)
    const colors = new Float32Array(W * H * 3)
    const indices = []

    for (let d = 0; d < H; d++) {
      for (let h = 0; h < W; h++) {
        const idx = d * W + h
        const x = (h / (W - 1) - 0.5) * 12
        const z = (d / (H - 1) - 0.5) * 4
        const kwh = gridData[d][h]

        positions[idx * 3] = x
        positions[idx * 3 + 1] = 0 // will be animated
        positions[idx * 3 + 2] = z

        const c = kwhToColor(kwh, maxKwh)
        colors[idx * 3] = c.r
        colors[idx * 3 + 1] = c.g
        colors[idx * 3 + 2] = c.b
      }
    }

    for (let d = 0; d < H - 1; d++) {
      for (let h = 0; h < W - 1; h++) {
        const a = d * W + h
        const b = d * W + h + 1
        const c = (d + 1) * W + h
        const dd = (d + 1) * W + h + 1
        indices.push(a, b, c, b, dd, c)
      }
    }

    return { positions, colors, indices }
  }, [gridData, maxKwh])

  // Spring animation on mount — stops recomputing vertices once fully settled
  useFrame((_, delta) => {
    if (lastDataRef.current !== gridData) {
      // New dataset (type/solar toggle) — replay the rise animation.
      lastDataRef.current = gridData
      springRef.current = 0
    }
    if (springRef.current >= 1) return
    springRef.current = Math.min(1, springRef.current + delta * 0.9)

    if (!meshRef.current) return
    const geo = meshRef.current.geometry
    const pos = geo.attributes.position.array
    const W = 24, H = 7

    for (let d = 0; d < H; d++) {
      for (let h = 0; h < W; h++) {
        const idx = d * W + h
        const kwh = gridData[d][h]
        const targetY = (kwh / maxKwh) * 3.0
        pos[idx * 3 + 1] = targetY * springRef.current
      }
    }
    geo.attributes.position.needsUpdate = true
    geo.computeVertexNormals()
  })

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions.slice(), 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    return geo
  }, [positions, colors, indices])

  // Dispose GPU geometry when it changes or component unmounts
  useEffect(() => {
    return () => { geometry.dispose() }
  }, [geometry])

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      onPointerMove={(e) => { e.stopPropagation(); onHover?.(cellAt(e.point)) }}
      onPointerOut={() => onHover?.(null)}
    >
      <meshStandardMaterial
        vertexColors
        side={THREE.DoubleSide}
        emissive={TERRAIN_EMISSIVE}
        emissiveIntensity={0.5}
        roughness={0.3}
        metalness={0.6}
        wireframe={false}
      />
    </mesh>
  )
}

function AxisLabels() {
  return (
    <>
      {DAYS.map((day, i) => (
        <Text key={day}
          position={[-6.8, 0, (i / 6 - 0.5) * 4]}
          fontSize={0.18}
          color="#00d4ff"
          anchorX="right"
        >{day}</Text>
      ))}
      {[0, 6, 12, 18, 23].map(h => (
        <Text key={h}
          position={[(h / 23 - 0.5) * 12, 0, 2.4]}
          fontSize={0.16}
          color="rgba(224,244,255,0.5)"
          anchorX="center"
        >{h}:00</Text>
      ))}
    </>
  )
}

function GridLines() {
  const points = useMemo(() => {
    const pts = []
    for (let d = 0; d <= 6; d++) {
      const z = (d / 6 - 0.5) * 4
      pts.push(new THREE.Vector3(-6, -0.01, z), new THREE.Vector3(6, -0.01, z))
    }
    for (let h = 0; h <= 23; h++) {
      const x = (h / 23 - 0.5) * 12
      pts.push(new THREE.Vector3(x, -0.01, -2), new THREE.Vector3(x, -0.01, 2))
    }
    return pts
  }, [])

  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          array={new Float32Array(points.flatMap(p => [p.x, p.y, p.z]))}
          count={points.length}
          itemSize={3}
        />
      </bufferGeometry>
      <lineBasicMaterial color="#00d4ff" opacity={0.12} transparent />
    </lineSegments>
  )
}

export default function HeatmapTerrain({ hhType = 'Residential', hasSolar = false, bloomIntensity = 1.5, dpr = [1, 1.5] }) {
  const [hoverCell, setHoverCell] = useState(null)
  const maxKwh = useMemo(() => {
    let max = 0
    for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) max = Math.max(max, getWeeklyKwh(hhType, h, d, hasSolar))
    return max
  }, [hhType, hasSolar])

  return (
    <div style={{ width: '100%', height: 'min(360px, 60vw)', minHeight: 240, position: 'relative' }}>
      <Canvas
        camera={{ position: [8, 6, 8], fov: 45 }}
        dpr={dpr}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.2, powerPreference: 'high-performance' }}
        aria-label={`3D terrain heatmap of weekly ${hhType.toLowerCase()} consumption by day and hour`}
        role="img"
        style={{ background: 'transparent', touchAction: 'none' }}
      >
        <ambientLight intensity={0.4} />
        <directionalLight position={[5, 10, 5]} intensity={1.2} color="#00d4ff" />
        <pointLight position={[0, 5, 0]} intensity={0.8} color="#00ffcc" />

        <TerrainMesh hhType={hhType} hasSolar={hasSolar} onHover={setHoverCell} />
        <AxisLabels />
        <GridLines />

        <OrbitControls enableDamping dampingFactor={0.05} minDistance={5} maxDistance={30} maxPolarAngle={Math.PI / 2.05} />

        <EffectComposer>
          <Bloom intensity={bloomIntensity} luminanceThreshold={0.2} luminanceSmoothing={0.9} mipmapBlur />
        </EffectComposer>
      </Canvas>

      {/* Hover readout */}
      <div aria-live="polite" style={{
        position: 'absolute', left: 12, top: 12, padding: '6px 10px', borderRadius: 6,
        background: 'rgba(2,12,24,0.85)', border: '1px solid rgba(0,212,255,0.25)',
        fontSize: 11, color: '#e0f4ff', pointerEvents: 'none', minWidth: 150,
        opacity: hoverCell ? 1 : 0.6, transition: 'opacity 0.2s',
      }}>
        {hoverCell ? (
          <>
            <span style={{ fontFamily: 'Orbitron, monospace', color: '#00ffcc' }}>{DAYS[hoverCell.day]} {String(hoverCell.hour).padStart(2, '0')}:00</span>
            {' · '}
            <span style={{ fontFamily: 'Orbitron, monospace', color: kwhToCss(hoverCell.kwh, maxKwh) }}>{hoverCell.kwh.toFixed(2)} kWh</span>
          </>
        ) : 'Hover the terrain to read a cell'}
      </div>

      {/* Color legend */}
      <div aria-hidden="true" style={{
        position: 'absolute', right: '12px', top: '20px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
      }}>
        <div style={{ fontSize: '10px', color: '#ff4444', fontFamily: 'Orbitron, monospace' }}>{maxKwh.toFixed(1)} kWh</div>
        <div style={{
          width: '10px', height: '120px',
          background: 'linear-gradient(to bottom, #ff2a00, #ffab00, #0000ff)',
          borderRadius: '3px',
          border: '1px solid rgba(0,212,255,0.2)',
        }} />
        <div style={{ fontSize: '10px', color: '#6f8cff', fontFamily: 'Orbitron, monospace' }}>0 kWh</div>
      </div>
    </div>
  )
}

function kwhToCss(kwh, maxKwh) {
  const c = kwhToColor(kwh, maxKwh)
  return `rgb(${Math.round(c.r * 255)}, ${Math.round(Math.max(c.g, 0.35) * 255)}, ${Math.round(c.b * 255)})`
}
