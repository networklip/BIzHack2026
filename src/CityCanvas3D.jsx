/**
 * GridPulse — 3D city. One building per smart meter on a fixed 5×3 lot; height eases toward
 * the meter's draw by mutating transforms in useFrame (no React state per frame). Flagged
 * meters turn critical red. The render loop stops when the canvas is off screen or the tab
 * is hidden, and auto-rotate is off under reduced motion.
 */
import { useEffect, useRef, useMemo, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Html } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import * as THREE from 'three'
import { typeColor } from './sim/status'
import { TOKENS } from './theme/tokens'
import { useSceneActive } from './components/SceneFrame'

const MAX_HEIGHT = 4.5

function Building({ b, isSelected, onSelect, maxKw }) {
  const bodyRef = useRef()
  const roofRef = useRef()
  const currentH = useRef(0.05)
  const [hovered, setHovered] = useState(false)
  const target = Math.max(0.08, (b.kw / maxKw) * MAX_HEIGHT)
  const color = useMemo(() => new THREE.Color(b.flagged ? TOKENS.critical : typeColor(b.type)), [b.flagged, b.type])

  useEffect(() => () => { document.body.style.cursor = '' }, [])

  useFrame((_, delta) => {
    currentH.current += (target - currentH.current) * Math.min(1, delta * 4)
    const h = Math.max(0.05, currentH.current)
    if (bodyRef.current) {
      bodyRef.current.scale.y = h
      bodyRef.current.position.y = h / 2
      const mat = bodyRef.current.material
      const want = hovered || isSelected ? 2 : b.flagged ? 1.6 : 0.8
      mat.emissiveIntensity += (want - mat.emissiveIntensity) * Math.min(1, delta * 6)
    }
    if (roofRef.current) roofRef.current.position.y = h + 0.02
  })

  return (
    <group position={[b.x, 0, b.z]}>
      <mesh
        ref={bodyRef}
        onClick={(e) => { e.stopPropagation(); onSelect() }}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHovered(false); document.body.style.cursor = '' }}
      >
        <boxGeometry args={[0.8, 1, 0.8]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} roughness={0.25} metalness={0.7} transparent opacity={0.9} />
      </mesh>
      <mesh ref={roofRef} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[isSelected ? 1.05 : 0.8, isSelected ? 1.05 : 0.8]} />
        <meshBasicMaterial color={isSelected ? TOKENS.text : color} transparent opacity={isSelected ? 0.75 : 0.4} side={THREE.DoubleSide} />
      </mesh>
      {(hovered || isSelected) && (
        <Html position={[0, target + 0.6, 0]} center distanceFactor={9} zIndexRange={[20, 0]}>
          <div className="gp-tooltip" style={{ position: 'static', whiteSpace: 'nowrap' }}>
            <div className="gp-num text-cyan">{b.id}</div>
            <div>{b.name}</div>
            <div className="text-muted">{b.kw.toFixed(1)} kW{b.flagged ? ' · anomaly' : ''}</div>
          </div>
        </Html>
      )}
    </group>
  )
}

export default function CityCanvas3D({ buildings, selectedId, onSelect, autoRotate = true, bloomIntensity = 1.5, dpr = [1, 1.5], height = 440, label }) {
  const [userInteracted, setUserInteracted] = useState(false)
  const [zoom, setZoom] = useState(false) // off until clicked, so the wheel scrolls the page past the scene
  const [frameRef, active] = useSceneActive()
  const maxKw = Math.max(15, ...buildings.map((b) => b.kw))
  const layout = useMemo(() => buildings.map((b) => ({ ...b, x: ((b.idx % 5) - 2) * 2.2, z: (Math.floor(b.idx / 5) - 1) * 2.2 })), [buildings])

  return (
    <div ref={frameRef} className="gp-scene" style={{ height }} onPointerDown={() => setZoom(true)} onPointerLeave={() => setZoom(false)}>
      <Canvas
        frameloop={active ? 'always' : 'never'}
        camera={{ position: [9, 10, 11], fov: 48 }}
        dpr={dpr}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.15, powerPreference: 'high-performance' }}
        aria-label={label}
        role="img"
        style={{ width: '100%', height: '100%', background: 'transparent' }}
      >
        <ambientLight intensity={0.3} />
        <directionalLight position={[10, 15, 10]} intensity={1} color={TOKENS.cyan} />
        <pointLight position={[0, 8, 0]} intensity={1.5} color={TOKENS.teal} distance={22} />
        <pointLight position={[-5, 3, -5]} intensity={0.8} color={TOKENS.warn} distance={16} />
        <gridHelper args={[22, 22, TOKENS.cyan, TOKENS.cyan]} position={[0, -0.01, 0]} material-opacity={0.08} material-transparent />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} onClick={() => onSelect?.(null)}>
          <planeGeometry args={[22, 22]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {layout.map((b) => (
          <Building key={b.id} b={b} maxKw={maxKw} isSelected={selectedId === b.id} onSelect={() => onSelect?.(selectedId === b.id ? null : b.id)} />
        ))}
        <OrbitControls enableZoom={zoom} enableDamping dampingFactor={0.05} minDistance={6} maxDistance={30} maxPolarAngle={Math.PI / 2.1}
          autoRotate={autoRotate && !userInteracted && !selectedId} autoRotateSpeed={0.5} onStart={() => setUserInteracted(true)} />
        {bloomIntensity > 0 && (
          <EffectComposer>
            <Bloom intensity={bloomIntensity} luminanceThreshold={0.2} luminanceSmoothing={0.9} mipmapBlur />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  )
}
