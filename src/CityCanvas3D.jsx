/**
 * GridPulse — 3D Isometric City (Page 2)
 * One building per smart meter. Heights ease toward the current kWh by mutating
 * mesh transforms inside useFrame — no React state updates per frame.
 */
import { useRef, useMemo, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Text } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import * as THREE from 'three'
import { typeColor } from './utils/gridMath'

const MAX_KWH = 15
const MAX_HEIGHT = 4

function Building({ x, z, height, color, id, isSelected, onSelect }) {
  const bodyRef = useRef()
  const roofRef = useRef()
  const labelRef = useRef()
  const currentH = useRef(0.01)
  const [hovered, setHovered] = useState(false)

  useFrame((_, delta) => {
    const next = currentH.current + (height - currentH.current) * Math.min(1, delta * 4)
    currentH.current = Math.max(0.01, next)
    const h = currentH.current
    if (bodyRef.current) {
      bodyRef.current.scale.y = h
      bodyRef.current.position.y = h / 2
      const mat = bodyRef.current.material
      const targetEmissive = hovered || isSelected ? 2.0 : 0.8
      mat.emissiveIntensity += (targetEmissive - mat.emissiveIntensity) * Math.min(1, delta * 6)
    }
    if (roofRef.current) roofRef.current.position.y = h + 0.02
    if (labelRef.current) labelRef.current.position.y = h + 0.4
  })

  return (
    <group position={[x, 0, z]}>
      <mesh
        ref={bodyRef}
        onClick={(e) => { e.stopPropagation(); onSelect() }}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHovered(false); document.body.style.cursor = 'auto' }}
      >
        <boxGeometry args={[0.7, 1, 0.7]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} roughness={0.2} metalness={0.8} transparent opacity={0.85} />
      </mesh>
      <mesh ref={roofRef} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[isSelected ? 0.95 : 0.7, isSelected ? 0.95 : 0.7]} />
        <meshBasicMaterial color={isSelected ? '#ffffff' : color} transparent opacity={isSelected ? 0.7 : 0.4} side={THREE.DoubleSide} />
      </mesh>
      {(hovered || isSelected) && (
        <Text ref={labelRef} position={[0, height + 0.4, 0]} fontSize={0.2} color="#ffffff" anchorX="center">
          {id}
        </Text>
      )}
    </group>
  )
}

function GridFloor({ onClick }) {
  return (
    <>
      <gridHelper args={[20, 20, '#00d4ff', '#00d4ff']} position={[0, -0.01, 0]} material-opacity={0.08} material-transparent />
      {/* Invisible catch plane so clicking empty ground clears the selection */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} onClick={onClick}>
        <planeGeometry args={[20, 20]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  )
}

export default function CityCanvas3D({ buildings, selectedIdx, onSelect, hour, autoRotate = true, bloomIntensity = 1.5, dpr = [1, 1.5] }) {
  const [userInteracted, setUserInteracted] = useState(false)

  // Fixed 5×3 lot per meter (by fleet index) so filtering never reshuffles the skyline.
  const layout = useMemo(() => buildings.map((b) => ({
    ...b,
    x: ((b.idx % 5) - 2) * 2,
    z: (Math.floor(b.idx / 5) - 1) * 2,
    height: Math.max(0.05, Math.min(b.kwh, MAX_KWH) / MAX_KWH * MAX_HEIGHT),
    color: new THREE.Color(typeColor(b.type)),
  })), [buildings])

  return (
    <Canvas
      camera={{ position: [8, 10, 10], fov: 50 }}
      dpr={dpr}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.2, powerPreference: 'high-performance' }}
      aria-label={`3D city view — ${layout.length} meters, building height shows consumption at ${String(hour).padStart(2, '0')}:00`}
      role="img"
      style={{ width: '100%', height: 300, background: 'transparent', touchAction: 'none' }}
    >
      <ambientLight intensity={0.3} />
      <directionalLight position={[10, 15, 10]} intensity={1.0} color="#00d4ff" />
      <pointLight position={[0, 8, 0]} intensity={1.5} color="#00ffcc" distance={20} />
      <pointLight position={[-5, 3, -5]} intensity={0.8} color="#ffaa00" distance={15} />

      <GridFloor onClick={() => onSelect?.(null)} />

      {layout.map(b => (
        <Building
          key={b.id}
          id={b.id}
          x={b.x}
          z={b.z}
          height={b.height}
          color={b.color}
          isSelected={selectedIdx === b.idx}
          onSelect={() => onSelect?.(selectedIdx === b.idx ? null : b.idx)}
        />
      ))}

      <OrbitControls
        enableDamping
        dampingFactor={0.05}
        minDistance={5}
        maxDistance={30}
        maxPolarAngle={Math.PI / 2.1}
        autoRotate={autoRotate && !userInteracted && selectedIdx === null}
        autoRotateSpeed={0.5}
        onStart={() => setUserInteracted(true)}
      />

      <EffectComposer>
        <Bloom intensity={bloomIntensity} luminanceThreshold={0.2} luminanceSmoothing={0.9} mipmapBlur />
      </EffectComposer>
    </Canvas>
  )
}
