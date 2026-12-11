import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { CONTACT_BEACON, type ContactBeaconData } from '../../data/data';
import { damp, type Vec3 } from '../../utils/galaxyMath';
import { GALAXY_WORLD_SYSTEMS } from './solarPhysicsConfig';
import type { HoveredBodyInfo, SelectedBody } from './universeTypes';

interface ContactBeaconProps {
  reducedMotion: boolean;
  hoveredId: string | null;
  selectedBody: SelectedBody | null;
  onHover: (info: HoveredBodyInfo | null) => void;
  onSelectContact: (beacon: ContactBeaconData, worldPos: Vec3) => void;
}

const _worldPos = new THREE.Vector3();

class SatelliteErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function SatelliteGltfMesh() {
  const { scene } = useGLTF('/models/satellite.glb');
  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return copy;
  }, [scene]);

  useEffect(() => {
    return () => {
      cloned.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.geometry?.dispose();
        }
      });
    };
  }, [cloned]);

  return <primitive object={cloned} scale={1.15} />;
}

export function ContactBeacon({
  reducedMotion,
  hoveredId,
  selectedBody,
  onHover,
  onSelectContact,
}: ContactBeaconProps) {
  const center = GALAXY_WORLD_SYSTEMS.contact.center;
  const rootRef = useRef<THREE.Group>(null);
  const tumbleRef = useRef<THREE.Group>(null);
  const navLightMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const hoverScaleRef = useRef(1);

  const isHighlighted = hoveredId === CONTACT_BEACON.id || selectedBody?.kind === 'contact';

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    hoverScaleRef.current = damp(hoverScaleRef.current, isHighlighted ? 1.08 : 1.0, 6.0, dt);
    if (tumbleRef.current) {
      tumbleRef.current.scale.setScalar(hoverScaleRef.current);
      if (!reducedMotion) {
        // Slow realistic free-space microgravity tumble
        tumbleRef.current.rotation.y = t * 0.14;
        tumbleRef.current.rotation.x = Math.sin(t * 0.11) * 0.16;
        tumbleRef.current.rotation.z = Math.cos(t * 0.09) * 0.12;
      }
    }

    // Tiny crisp blinking navigation strobe LED (1.4s duty cycle, no glowing orbs)
    if (navLightMatRef.current) {
      const cycle = t % 1.6;
      const blinkOn = cycle < 0.14 || (cycle > 0.24 && cycle < 0.34);
      navLightMatRef.current.color.setRGB(
        blinkOn ? 3.2 : 0.28,
        blinkOn ? 0.95 : 0.08,
        blinkOn ? 0.15 : 0.02,
      );
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (rootRef.current) {
      rootRef.current.getWorldPosition(_worldPos);
      onSelectContact(CONTACT_BEACON, { x: _worldPos.x, y: _worldPos.y, z: _worldPos.z });
    }
  };

  return (
    <group position={center} ref={rootRef}>
      {/* Realistic distant sun key light + faint Milky Way rim catching Kapton foil & titanium */}
      <pointLight position={[18, 10, 14]} color="#fff5e6" intensity={58} decay={0.7} distance={60} />
      <pointLight position={[-14, -6, -12]} color="#6f8fc2" intensity={8} decay={1.0} distance={42} />

      <group
        ref={tumbleRef}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
          onHover({
            id: CONTACT_BEACON.id,
            kind: 'contact',
            name: CONTACT_BEACON.name,
            subtitle: 'Open Email · GitHub · LinkedIn',
            accent: '#FF4D00',
          });
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'auto';
          onHover(null);
        }}
        onClick={handleClick}
      >
        {/* Invisible pick collider for effortless clicking */}
        <mesh visible={false}>
          <sphereGeometry args={[2.9, 12, 12]} />
          <meshBasicMaterial />
        </mesh>

        {/* Loaded GLTF/GLB Metallic PBR Relay Satellite */}
        <SatelliteErrorBoundary
          fallback={
            <mesh>
              <cylinderGeometry args={[0.6, 0.6, 1.4, 8]} />
              <meshStandardMaterial color="#80858f" metalness={0.85} roughness={0.3} />
            </mesh>
          }
        >
          <Suspense
            fallback={
              <mesh>
                <cylinderGeometry args={[0.6, 0.6, 1.4, 8]} />
                <meshStandardMaterial color="#80858f" metalness={0.85} roughness={0.3} />
              </mesh>
            }
          >
            <SatelliteGltfMesh />
          </Suspense>
        </SatelliteErrorBoundary>

        {/* Tiny Blinking Navigation Strobe LED on the Dish Feed Mast (no glowing orb) */}
        <mesh position={[0, 2.08, 0]} raycast={() => null}>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshBasicMaterial ref={navLightMatRef} color="#FF4D00" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

useGLTF.preload('/models/satellite.glb');
