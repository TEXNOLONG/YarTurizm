import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Stars, Sparkles, Edges } from "@react-three/drei";
import { Suspense, useMemo, useRef, useState, useEffect } from "react";
import * as THREE from "three";
import { ThreeErrorBoundary } from "@/components/three-error-boundary";
import { isWebGLSupported } from "@/lib/webgl-support";
import { motion } from "framer-motion";

/** Animated diamond crystal shape for the hero scene. */
function CosmicCrystal() {
  const group = useRef<THREE.Group>(null!);
  const outer = useRef<THREE.Mesh>(null!);
  const inner = useRef<THREE.Mesh>(null!);
  const ring1 = useRef<THREE.Mesh>(null!);
  const ring2 = useRef<THREE.Mesh>(null!);

  const outerGeo = useMemo(() => new THREE.OctahedronGeometry(1.7, 2), []);
  const innerGeo = useMemo(() => new THREE.OctahedronGeometry(1.1, 1), []);
  const ringGeo = useMemo(() => new THREE.TorusGeometry(2.4, 0.04, 8, 64), []);
  const ring2Geo = useMemo(() => new THREE.TorusGeometry(1.9, 0.025, 8, 64), []);

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.getElapsedTime();
    const targetY = state.pointer.x * 0.6 + t * 0.18;
    const targetX = -state.pointer.y * 0.3 + Math.sin(t * 0.5) * 0.15;
    group.current.rotation.y += (targetY - group.current.rotation.y) * 0.03;
    group.current.rotation.x += (targetX - group.current.rotation.x) * 0.03;
    group.current.position.y = Math.sin(t * 0.6) * 0.12;
    if (ring1.current) ring1.current.rotation.z = t * 0.4;
    if (ring2.current) ring2.current.rotation.x = t * 0.55;
    if (inner.current) {
      const mat = inner.current.material as THREE.MeshPhysicalMaterial;
      mat.emissiveIntensity = 0.5 + (Math.sin(t * 1.4) + 1) * 0.3;
    }
    if (outer.current) {
      const mat = outer.current.material as THREE.MeshPhysicalMaterial;
      mat.emissiveIntensity = 0.2 + (Math.sin(t * 0.9 + 1) + 1) * 0.15;
    }
  });

  return (
    <group ref={group}>
      {/* Outer translucent shell */}
      <mesh ref={outer} geometry={outerGeo}>
        <meshPhysicalMaterial
          color="#1a0a3a"
          emissive="#7c3aed"
          emissiveIntensity={0.25}
          metalness={0.3}
          roughness={0.05}
          transmission={0.55}
          thickness={1.2}
          clearcoat={1}
          clearcoatRoughness={0.04}
          transparent
          opacity={0.72}
        />
        <Edges threshold={15} color="#c4b5fd" />
      </mesh>

      {/* Inner glowing core */}
      <mesh ref={inner} geometry={innerGeo}>
        <meshPhysicalMaterial
          color="#0d0520"
          emissive="#e879f9"
          emissiveIntensity={0.6}
          metalness={0.95}
          roughness={0.04}
          clearcoat={1}
          clearcoatRoughness={0.04}
          reflectivity={1}
        />
        <Edges threshold={15} color="#f0abfc" />
      </mesh>

      {/* Orbital rings */}
      <mesh ref={ring1} geometry={ringGeo} rotation={[Math.PI / 2, 0, 0]}>
        <meshBasicMaterial color="#a78bfa" transparent opacity={0.55} />
      </mesh>
      <mesh ref={ring2} geometry={ring2Geo} rotation={[Math.PI / 3, Math.PI / 6, 0]}>
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.4} />
      </mesh>

      {/* Soft halo */}
      <mesh position={[0, 0, -0.8]}>
        <planeGeometry args={[8, 8]} />
        <meshBasicMaterial
          color="#4c1d95"
          transparent
          opacity={0.14}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      <Sparkles count={80} scale={[7, 6, 4]} size={2.8} speed={0.35} opacity={0.85} color="#a78bfa" />
      <Sparkles count={50} scale={[6, 5, 3]} size={1.8} speed={0.55} opacity={0.7} color="#22d3ee" />
      <Sparkles count={30} scale={[5, 4, 2]} size={1.2} speed={0.7} opacity={0.6} color="#f0abfc" />
    </group>
  );
}

function CosmicScene() {
  return (
    <Float speed={1.1} rotationIntensity={0.18} floatIntensity={0.45}>
      <CosmicCrystal />
    </Float>
  );
}

/** Pure-CSS animated fallback when WebGL isn't available. */
function CssHeroFallback() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Cosmic gradient background */}
      <motion.div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 70% 50%, rgba(124,58,237,0.35) 0%, rgba(34,211,238,0.18) 35%, transparent 60%)",
          filter: "blur(40px)",
        }}
        animate={{ opacity: [0.5, 0.85, 0.5] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Stars */}
      {Array.from({ length: 60 }).map((_, i) => {
        const left = (i * 137.5) % 100;
        const top = (i * 53) % 100;
        const size = 1 + (i % 3);
        return (
          <motion.div
            key={i}
            className="absolute rounded-full bg-white"
            style={{
              left: `${left}%`,
              top: `${top}%`,
              width: size,
              height: size,
              opacity: 0.5,
            }}
            animate={{ opacity: [0.2, 0.9, 0.2] }}
            transition={{
              duration: 2 + (i % 5),
              delay: (i % 7) * 0.3,
              repeat: Infinity,
            }}
          />
        );
      })}

      {/* Yaroslavl coat of arms fallback */}
      <div className="absolute right-[4%] md:right-[10%] top-1/2 -translate-y-1/2 hidden sm:block">
        <motion.img
          src="/yaroslavl-coat.png"
          alt="Герб Ярославской области"
          className="w-[220px] md:w-[320px] select-none"
          style={{ filter: "drop-shadow(0 0 24px rgba(167,139,250,0.7)) drop-shadow(0 0 50px rgba(34,211,238,0.4))" }}
          animate={{
            filter: [
              "drop-shadow(0 0 24px rgba(167,139,250,0.7)) drop-shadow(0 0 50px rgba(34,211,238,0.4))",
              "drop-shadow(0 0 32px rgba(197,255,46,0.6)) drop-shadow(0 0 60px rgba(124,58,237,0.5))",
              "drop-shadow(0 0 28px rgba(255,43,214,0.6)) drop-shadow(0 0 55px rgba(34,211,238,0.5))",
              "drop-shadow(0 0 24px rgba(167,139,250,0.7)) drop-shadow(0 0 50px rgba(34,211,238,0.4))",
            ],
            scale: [1, 1.025, 0.978, 1],
          }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
    </div>
  );
}

export function Hero3D() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    setEnabled(isWebGLSupported());
  }, []);

  if (!enabled) {
    return (
      <div className="absolute inset-0 -z-0 pointer-events-none">
        <CssHeroFallback />
      </div>
    );
  }

  return (
    <div className="absolute inset-0 -z-0 pointer-events-none">
      <ThreeErrorBoundary fallback={<CssHeroFallback />}>
        <Canvas
          camera={{ position: [0, 0, 6.5], fov: 42 }}
          dpr={[1, 1.6]}
          gl={{ antialias: true, alpha: true }}
        >
          <color attach="background" args={["#040611"]} />
          <fog attach="fog" args={["#040611", 8, 20]} />

          {/* Key rim lights — neon palette */}
          <ambientLight intensity={0.25} />
          <pointLight position={[-4, 1.5, 2]} color="#22d3ee" intensity={10} distance={16} />
          <pointLight position={[4, -1.5, 2]} color="#c5ff2e" intensity={9} distance={16} />
          <pointLight position={[0, 3, -2]} color="#a78bfa" intensity={9} distance={14} />
          <pointLight position={[0, -3, 3]} color="#ff2bd6" intensity={6} distance={14} />
          <pointLight position={[2, 0, 4]} color="#ffffff" intensity={4} distance={10} />
          <directionalLight position={[2, 4, 3]} intensity={0.6} color="#a78bfa" />

          <Suspense fallback={null}>
            <Stars
              radius={50}
              depth={60}
              count={1200}
              factor={3}
              saturation={0.4}
              fade
              speed={0.4}
            />
            <CosmicScene />
          </Suspense>
        </Canvas>
      </ThreeErrorBoundary>
    </div>
  );
}
