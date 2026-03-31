/**
 * GridPulse — 3D Isometric City (Page 2)
 * Three.js buildings with Bloom post-processing + OrbitControls
 */
import { useRef, useMemo, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Text } from '@react-three/drei'
import { EffectComposer, Bloom, ChromaticAberration } from '@react-three/postprocessing'
import * as THREE from 'three'
import { HOUSEHOLDS } from './data/households'

function getColor(type) {
  return type === 'Industrial' ? new THREE.Color('#ffaa00')
    : type === 'Commercial' ? new THREE.Color('#00ffcc')
    : new THREE.Color('#00d4ff')
}

function Building({ position, height, color, id, isSelected, onClick }) {
  const meshRef = useRef()
  const [hovered, setHovered] = useState(false)
  const springRef = useRef(0)
  const [displayH, setDisplayH] = useState(0)

  useFrame((_, delta) => {
    if (springRef.current < 1) {
      springRef.current = Math.min(1, springRef.current + delta * 1.2)
      setDisplayH(height * springRef.current)
    }
    if (meshRef.current) {
      const targetEmissive = hovered || isSelected ? 2.0 : 0.8
      meshRef.current.material.emissiveIntensity +=
        (targetEmissive - meshRef.current.material.emissiveIntensity) * delta * 6
    }
  })

  const h = displayH || 0.01
  return (
    <group position={[position[0], h / 2, position[2]]} onClick={onClick}>
      <mesh ref={meshRef}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <boxGeometry args={[0.7, h, 0.7]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.8}
          roughness={0.2}
          metalness={0.8}
          transparent
          opacity={0.85}
        />
      </mesh>
      {/* Rooftop glow */}
      <mesh position={[0, h / 2 + 0.02, 0]}>
        <planeGeometry args={[0.7, 0.7]} />
        <meshBasicMaterial color={color} transparent opacity={0.4} side={THREE.DoubleSide} />
      </mesh>
      {hovered && (
        <Text position={[0, h / 2 + 0.4, 0]} fontSize={0.18} color="#ffffff" anchorX="center">
          {id}
        </Text>
      )}
    </group>
  )
}

function GridFloor() {
  return (
    <gridHelper args={[20, 20, '#00d4ff', '#00d4ff']}
      position={[0, -0.01, 0]}
      material-opacity={0.08}
      material-transparent
    />
  )
}

export default function CityCanvas3D({ filterZone, hour, onSelectHousehold }) {
  const [autoRotate, setAutoRotate] = useState(true)
  const [selected, setSelected] = useState(null)

  const filtered = useMemo(() =>
    HOUSEHOLDS.filter(h => filterZone === 'all' || h.zone === filterZone),
    [filterZone]
  )

  // Layout: 5 columns × 3 rows
  const layout = useMemo(() => filtered.map((hh, i) => {
    const col = i % 5
    const row = Math.floor(i / 5)
    return {
      ...hh,
      x: (col - 2) * 2,
      z: (row - 1) * 2,
      height: (hh.avgKwh / 15) * 4,
      color: getColor(hh.type),
    }
  }), [filtered])

  return (
    <Canvas
      camera={{ position: [8, 10, 10], fov: 50 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.2,
      }}
      style={{ width: '100%', height: '280px', background: 'transparent' }}
    >
      <ambientLight intensity={0.3} />
      <directionalLight position={[10, 15, 10]} intensity={1.0} color="#00d4ff" castShadow />
      <pointLight position={[0, 8, 0]} intensity={1.5} color="#00ffcc" distance={20} />
      <pointLight position={[-5, 3, -5]} intensity={0.8} color="#ffaa00" distance={15} />

      <GridFloor />

      {layout.map(b => (
        <Building
          key={b.id}
          id={b.id}
          position={[b.x, 0, b.z]}
          height={b.height}
          color={b.color}
          isSelected={selected === b.id}
          onClick={() => {
            setSelected(b.id)
            onSelectHousehold?.(b)
          }}
        />
      ))}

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
  )
}
