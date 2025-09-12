"use client"

import { useRef, useMemo } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import { OrbitControls, Stars } from "@react-three/drei"
import * as THREE from "three"
import { motion } from "framer-motion"

function Earth() {
  const meshRef = useRef<THREE.Mesh | null>(null)

  // Load textures
  const [colorMap, bumpMap, specularMap] = useMemo(() => {
    const loader = new THREE.TextureLoader()
    return [
      loader.load("https://threejs.org/examples/textures/land_ocean_ice_cloud_2048.jpg"), // diffuse
      loader.load("https://threejs.org/examples/textures/earthbump1k.jpg"), // bump
      loader.load("https://threejs.org/examples/textures/earthspec1k.jpg"), // specular
    ]
  }, [])

  // Rotate earth slowly
  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.rotation.y += 0.0012
    }
  })

  return (
    <mesh ref={meshRef} castShadow receiveShadow>
      <sphereGeometry args={[2, 64, 64]} />
      <meshPhongMaterial
        map={colorMap}
        bumpMap={bumpMap}
        bumpScale={0.05}
        specularMap={specularMap}
        specular={new THREE.Color("grey")}
      />
    </mesh>
  )
}

function Atmosphere() {
  return (
    <mesh>
      <sphereGeometry args={[2.05, 64, 64]} />
      <meshBasicMaterial
        color="#3af0ff"
        transparent
        opacity={0.2}
        side={THREE.BackSide}
      />
    </mesh>
  )
}

// 🌠 Shooting Stars Component
function ShootingStars({ count = 10 }) {
  const groupRef = useRef<THREE.Group>(null)

  // Initial star data
  const stars = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        position: new THREE.Vector3(
          (Math.random() - 0.5) * 40,
          Math.random() * 20,
          -10 - Math.random() * 10 // keep behind Earth
        ),
        velocity: new THREE.Vector3(
          -0.25 - Math.random() * 0.5,
          -0.15 - Math.random() * 0.3,
          0
        ),
        scale: 0.5 + Math.random() * 1.2,
      })),
    [count]
  )

  // Animate shooting stars
  useFrame(() => {
    if (!groupRef.current) return
    groupRef.current.children.forEach((child, i) => {
      const star = stars[i]
      child.position.add(star.velocity)

      // Reset when out of view
      if (child.position.x < -20 || child.position.y < -15) {
        child.position.set(
          (Math.random() - 0.5) * 40,
          15 + Math.random() * 10,
          -10 - Math.random() * 10
        )
      }
    })
  })

  return (
    <group ref={groupRef}>
      {stars.map((star, i) => (
        <mesh
          key={i}
          position={star.position}
          scale={[0.05, star.scale, 0.05]}
          rotation={[Math.PI / 2.5, 0, 0]}
        >
          <cylinderGeometry args={[0.02, 0.001, 2, 8]} />
          <meshBasicMaterial
            color="#00ffff"
            transparent
            opacity={0.7}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  )
}

export default function GlobeHero() {
  return (
    <section className="h-screen w-full flex flex-col items-center justify-center relative overflow-hidden bg-black">
      <div className="w-full max-w-5xl aspect-[16/9]">
        <Canvas camera={{ position: [0, 0, 6], fov: 50 }} shadows>
          <ambientLight intensity={0.6} />
          <directionalLight position={[5, 5, 5]} intensity={1.2} castShadow />

          {/* Stars Background */}
          <Stars radius={100} depth={50} count={5000} factor={4} fade />

          {/* Earth + Effects */}
          <Earth />
          <Atmosphere />
          <ShootingStars count={12} />

          <OrbitControls enableZoom={false} enablePan={false} />
        </Canvas>
      </div>

      {/* Algorand Heading */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: "easeOut", delay: 0.3 }}
        className="absolute bottom-16 text-3xl md:text-5xl font-extrabold text-white drop-shadow-[0_0_15px_rgba(0,255,255,0.9)] tracking-wide text-center px-4"
      >
        First Bandwidth Marketplace on Algorand 🚀
      </motion.div>
    </section>
  )
}
