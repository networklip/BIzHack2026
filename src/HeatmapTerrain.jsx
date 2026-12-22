/**
 * 3D terrain heatmap: rows (days) × 24 hours of real observed kWh, displaced and coloured on
 * the same heat scale as the 2D grid. Render loop stops when off screen or the tab is hidden.
 */
import { useRef, useMemo, useState, useEffect } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Html } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import * as THREE from 'three'
import { TOKENS } from './theme/tokens'
import { heatRgb } from './charts/heat'
import { useSceneActive } from './components/SceneFrame'

const WIDTH = 12
const DEPTH = 4
// Page text, not 3D text: stays sharp at any zoom and needs no font file of its own.
const LABEL = { center: true, zIndexRange: [10, 0], style: { pointerEvents: 'none' }, className: 'gp-caption whitespace-nowrap' }

function TerrainMesh({ grid, maxKwh, onHover, reducedMotion }) {
  const meshRef = useRef()
  const springRef = useRef(0)
  const lastRef = useRef(null)
  const rows = grid.length
  const geometry = useMemo(() => {
    const positions = new Float32Array(rows * 24 * 3)
    const colors = new Float32Array(rows * 24 * 3)
    const indices = []
    for (let d = 0; d < rows; d++) {
      for (let h = 0; h < 24; h++) {
        const k = d * 24 + h
        positions[k * 3] = (h / 23 - 0.5) * WIDTH
        positions[k * 3 + 2] = (d / Math.max(1, rows - 1) - 0.5) * DEPTH
        const [r, g, b] = heatRgb((grid[d][h] ?? 0) / maxKwh)
        colors[k * 3] = r / 255
        colors[k * 3 + 1] = g / 255
        colors[k * 3 + 2] = b / 255
      }
    }
    for (let d = 0; d < rows - 1; d++) {
      for (let h = 0; h < 23; h++) {
        const a = d * 24 + h
        indices.push(a, a + 1, a + 24, a + 1, a + 25, a + 24)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    return geo
  }, [grid, maxKwh, rows])

  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame((_, delta) => {
    if (lastRef.current !== grid) { lastRef.current = grid; springRef.current = reducedMotion ? 0.999 : 0 }
    if (springRef.current >= 1 || !meshRef.current) return
    springRef.current = Math.min(1, springRef.current + delta * 0.9)
    const pos = meshRef.current.geometry.attributes.position.array
    for (let d = 0; d < rows; d++) for (let h = 0; h < 24; h++) pos[(d * 24 + h) * 3 + 1] = ((grid[d][h] ?? 0) / maxKwh) * 3 * springRef.current
    meshRef.current.geometry.attributes.position.needsUpdate = true
    meshRef.current.geometry.computeVertexNormals()
  })

  function cellAt(p) {
    const h = Math.round((p.x / WIDTH + 0.5) * 23)
    const d = Math.round((p.z / DEPTH + 0.5) * (rows - 1))
    return h >= 0 && h < 24 && d >= 0 && d < rows ? { d, h, kwh: grid[d][h] } : null
  }

  return (
    <mesh ref={meshRef} geometry={geometry} onPointerMove={(e) => { e.stopPropagation(); onHover(cellAt(e.point)) }} onPointerDown={(e) => onHover(cellAt(e.point))} onPointerOut={() => onHover(null)}>
      <meshStandardMaterial vertexColors side={THREE.DoubleSide} emissive={TOKENS.void} emissiveIntensity={0.4} roughness={0.35} metalness={0.5} />
    </mesh>
  )
}

export default function HeatmapTerrain({ grid: rawGrid, rowLabels: rawLabels, bloomIntensity = 1.2, dpr = [1, 1.5], label, reducedMotion = false }) {
  const [hover, setHover] = useState(null)
  const [zoom, setZoom] = useState(false) // off until clicked, so the wheel scrolls the page past the scene
  // A surface needs a value in every cell, so only complete days are drawn in 3D; today's
  // partial row (hours after now are unobserved) stays in the 2D grid.
  const keep = rawGrid.map((row) => row.every((v) => v != null))
  const grid = useMemo(() => rawGrid.filter((_, d) => keep[d]), [rawGrid]) // eslint-disable-line react-hooks/exhaustive-deps
  const rowLabels = rawLabels.filter((_, d) => keep[d])
  const [frameRef, active] = useSceneActive()
  const maxKwh = Math.max(0.001, ...grid.flat().filter((v) => v != null))
  return (
    <div ref={frameRef} className="gp-scene relative w-full" onPointerDown={() => setZoom(true)} onPointerLeave={() => setZoom(false)} style={{ height: 'min(400px, 70vw)', minHeight: 260 }}>
      <Canvas frameloop={active ? 'always' : 'never'} camera={{ position: [0, 6.5, 8], fov: 40 }} dpr={dpr}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.15 }}
        aria-label={label} role="img" style={{ background: 'transparent' }}>
        {/* Neutral light so the vertex colours read as the same heat scale as the 2D grid. */}
        <ambientLight intensity={0.85} />
        <directionalLight position={[3, 10, 6]} intensity={0.9} />
        <TerrainMesh grid={grid} maxKwh={maxKwh} onHover={setHover} reducedMotion={reducedMotion} />
        {rowLabels.map((l, d) => (
          <Html key={l + d} position={[-WIDTH / 2 - 0.9, 0, (d / Math.max(1, rowLabels.length - 1) - 0.5) * DEPTH]} {...LABEL}>{l}</Html>
        ))}
        {[0, 6, 12, 18, 23].map((h) => <Html key={h} position={[(h / 23 - 0.5) * WIDTH, 0, DEPTH / 2 + 0.5]} {...LABEL}>{`${String(h).padStart(2, '0')}:00`}</Html>)}
        <OrbitControls enableZoom={zoom} target={[0, 0.8, 0]} enableDamping dampingFactor={0.05} minDistance={5} maxDistance={28} maxPolarAngle={Math.PI / 2.05} />
        {bloomIntensity > 0 && <EffectComposer><Bloom intensity={bloomIntensity} luminanceThreshold={0.25} luminanceSmoothing={0.9} mipmapBlur /></EffectComposer>}
      </Canvas>
      <div aria-live="polite" className="gp-tooltip" style={{ left: 12, top: 12 }}>
        {hover && hover.kwh != null ? <><span className="gp-num text-teal">{rowLabels[hover.d]} {String(hover.h).padStart(2, '0')}:00</span> · {hover.kwh.toFixed(1)} kWh</> : 'Point at or tap the terrain to read a cell'}
      </div>
    </div>
  )
}
