/**
 * GridPulse — 3D Terrain Heatmap (Page 4)
 * PlaneGeometry with vertex displacement = kWh intensity
 * Bloom post-processing, OrbitControls with damping
 */
import { useRef, useMemo, useState, useCallback, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Text } from '@react-three/drei'
import { EffectComposer, Bloom, ChromaticAberration } from '@react-three/postprocessing'
import * as THREE from 'three'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const HOURS = Array.from({ length: 24 }, (_, i) => i)

function seededRand(seed, i) {
  return Math.abs(Math.sin(seed * 9301 + i * 49297 + 233995)) * 0.5 + 0.5
}

function getHourlyKwh(hhType, hour, dayOfWeek, hasSolar) {
  let base
  if (hhType === 'Industrial') {
    base = 9 + Math.sin(hour * 0.5) * 2
    if (hour === 6 || hour === 14 || hour === 22) base += 3
  } else if (hhType === 'Commercial') {
    base = hour < 8 || hour > 20 ? 0.5
      : hour < 10 ? (hour - 8) * 2.5
      : hour <= 16 ? 5 + seededRand(2, hour) * 3
      : Math.max(0.5, (20 - hour) * 0.9)
    if (dayOfWeek >= 5) base *= 0.6
  } else {
    base = 1 <= hour && hour <= 5 ? 0.3 + seededRand(1, hour) * 0.5
      : 7 <= hour && hour <= 9 ? 2.5 + seededRand(1, hour) * 1.5
      : 12 <= hour && hour <= 14 ? 1.5 + seededRand(1, hour)
      : 18 <= hour && hour <= 22 ? 3.0 + seededRand(1, hour) * 2.5
      : 1.0 + seededRand(1, hour)
    if (hasSolar && 9 <= hour && hour <= 17) base *= 0.8
  }
  return Math.max(0.1, base * (0.9 + seededRand(hour, dayOfWeek) * 0.2))
}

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
  const [spring, setSpring] = useState(0)
  const springRef = useRef(0)

  // Build grid data
  const gridData = useMemo(() => {
    const data = []
    for (let d = 0; d < 7; d++) {
      const row = []
      for (let h = 0; h < 24; h++) {
        row.push(getHourlyKwh(hhType, h, d, hasSolar))
      }
      data.push(row)
    }
    return data
  }, [hhType, hasSolar])

  const maxKwh = useMemo(() => Math.max(...gridData.flat()), [gridData])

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

  // Spring animation on mount
  useFrame((_, delta) => {
    if (springRef.current < 1) {
      springRef.current = Math.min(1, springRef.current + delta * 0.9)
      setSpring(springRef.current)
    }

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
    <mesh ref={meshRef} geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial
        vertexColors
        side={THREE.DoubleSide}
        emissive={new THREE.Color(0.1, 0.1, 0.1)}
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

export default function HeatmapTerrain({ hhType = 'Residential', hasSolar = false }) {
  const [autoRotate, setAutoRotate] = useState(false)

  return (
    <div style={{ width: '100%', height: '360px', position: 'relative' }}>
      <Canvas
        camera={{ position: [8, 6, 8], fov: 45 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.2 }}
        style={{ background: 'transparent' }}
      >
        <ambientLight intensity={0.4} />
        <directionalLight position={[5, 10, 5]} intensity={1.2} color="#00d4ff" />
        <pointLight position={[0, 5, 0]} intensity={0.8} color="#00ffcc" />

        <TerrainMesh hhType={hhType} hasSolar={hasSolar} />
        <AxisLabels />
        <GridLines />

        <OrbitControls
          enableDamping
          dampingFactor={0.05}
          minDistance={5}
          maxDistance={30}
          autoRotate={autoRotate}
          autoRotateSpeed={0.5}
          onStart={() => setAutoRotate(false)}
        />

        <EffectComposer>
          <Bloom
            intensity={1.5}
            luminanceThreshold={0.2}
            luminanceSmoothing={0.9}
            mipmapBlur
          />
          <ChromaticAberration offset={[0.002, 0.002]} />
        </EffectComposer>
      </Canvas>

      {/* Color legend */}
      <div style={{
        position: 'absolute', right: '12px', top: '20px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
      }}>
        <div style={{ fontSize: '9px', color: '#ff4444', fontFamily: 'Orbitron, monospace' }}>15 kWh</div>
        <div style={{
          width: '10px', height: '120px',
          background: 'linear-gradient(to bottom, #ff4444, #ffaa00, #0044ff)',
          borderRadius: '3px',
          border: '1px solid rgba(0,212,255,0.2)',
        }} />
        <div style={{ fontSize: '9px', color: '#0044ff', fontFamily: 'Orbitron, monospace' }}>0 kWh</div>
      </div>
    </div>
  )
}
