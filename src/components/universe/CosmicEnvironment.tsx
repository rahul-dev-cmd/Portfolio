import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { createParallaxStarShaderMaterial } from './shaders';
import { useLazyTextureSet, type TextureRequest } from './textureLoader';

interface CosmicEnvironmentProps {
  starCount: number;
  warpStreakCount: number;
  bigBangCount: number;
  textureTier: '2k' | '1k';
  reducedMotion: boolean;
  introActive: boolean;
  introProgressRef: React.RefObject<number>;
  warpIntensityRef: React.RefObject<number>;
}

const SKYBOX_TEXTURES: readonly TextureRequest[] = [
  { key: 'milky_way', file: 'milky_way.jpg', colorSpace: 'srgb' },
];

const _dummy = new THREE.Object3D();
const _camDir = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();

interface WarpSeed {
  angle: number;
  radius: number;
  zOffset: number;
  speed: number;
  length: number;
}

export function CosmicEnvironment({
  starCount,
  warpStreakCount,
  bigBangCount,
  textureTier,
  reducedMotion,
  introActive,
  introProgressRef,
  warpIntensityRef,
}: CosmicEnvironmentProps) {
  const { camera, gl } = useThree();
  const skyboxRef = useRef<THREE.Mesh>(null);
  const starRef = useRef<THREE.Points>(null);
  const warpRef = useRef<THREE.InstancedMesh>(null);
  const bigBangRef = useRef<THREE.Points>(null);

  // Real photographic equirectangular Milky Way skybox (graceful dark fallback if failed)
  const skyTextures = useLazyTextureSet(
    SKYBOX_TEXTURES,
    textureTier,
    true,
    gl.capabilities.getMaxAnisotropy(),
  );

  // 1. Sparse foreground parallax starfield with varying magnitudes & real blackbody star temperatures
  const { starGeo, starMat } = useMemo(() => {
    let seed = 31337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const phases = new Float32Array(starCount);

    // Physical stellar blackbody spectral classes (O/B blue-white, A white, F/G solar, K gold, M amber)
    const spectralPalette = [
      new THREE.Color('#bfd8ff'), // O/B
      new THREE.Color('#dce8ff'), // B/A
      new THREE.Color('#f7f8ff'), // A/F
      new THREE.Color('#fff5e4'), // G
      new THREE.Color('#ffddb2'), // K
      new THREE.Color('#ffc18a'), // M
    ];

    for (let i = 0; i < starCount; i++) {
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      // Wide radial parallax depth across the galaxy volume
      const dist = 110 + Math.pow(rand(), 0.78) * 230;

      positions[i * 3] = dist * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = dist * Math.cos(phi);
      positions[i * 3 + 2] = dist * Math.sin(phi) * Math.sin(theta);

      // Realistic magnitude distribution: many faint stars, few bright landmark stars
      const c = spectralPalette[Math.floor(rand() * spectralPalette.length)];
      const mag = 0.28 + Math.pow(rand(), 2.2) * 0.72;
      colors[i * 3] = c.r * mag;
      colors[i * 3 + 1] = c.g * mag;
      colors[i * 3 + 2] = c.b * mag;

      sizes[i] = 0.85 + Math.pow(rand(), 3.2) * 2.5;
      phases[i] = rand();
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const m = createParallaxStarShaderMaterial();
    m.uniforms.uPixelRatio.value = Math.min(gl.getPixelRatio(), 2);
    return { starGeo: g, starMat: m };
  }, [starCount, gl]);

  // 2. Inter-system warp-speed streak tunnel (engaged ONLY between star systems)
  const { warpGeo, warpMat, warpSeeds } = useMemo(() => {
    let seed = 65123;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const seeds: WarpSeed[] = [];
    for (let i = 0; i < Math.max(1, warpStreakCount); i++) {
      seeds.push({
        angle: rand() * Math.PI * 2,
        radius: 2.2 + rand() * 9.5,
        zOffset: rand(),
        speed: 1.5 + rand() * 2.0,
        length: 1.8 + rand() * 4.4,
      });
    }
    const g = new THREE.BoxGeometry(0.022, 0.022, 1.0);
    const m = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffe5cf'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { warpGeo: g, warpMat: m, warpSeeds: seeds };
  }, [warpStreakCount]);

  // 3. Big Bang intro particle burst
  const { bangGeo, bangMat, bangDirs } = useMemo(() => {
    const count = Math.max(1, bigBangCount);
    let seed = 99103;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const pos = new Float32Array(count * 3);
    const dirs = new Float32Array(count * 3);
    const cols = new Float32Array(count * 3);
    const cOrange = new THREE.Color('#FF4D00');
    const cGold = new THREE.Color('#FFD29D');
    const cWhite = new THREE.Color('#FFF8EE');

    for (let i = 0; i < count; i++) {
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const speed = 14 + Math.pow(rand(), 0.65) * 52;
      dirs[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      dirs[i * 3 + 1] = Math.cos(phi) * speed * 0.65;
      dirs[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

      const pick = rand();
      const col = pick < 0.38 ? cOrange : pick < 0.72 ? cGold : cWhite;
      cols[i * 3] = col.r;
      cols[i * 3 + 1] = col.g;
      cols[i * 3 + 2] = col.b;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const m = new THREE.PointsMaterial({
      size: 0.34,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { bangGeo: g, bangMat: m, bangDirs: dirs };
  }, [bigBangCount]);

  useEffect(() => {
    return () => {
      starGeo.dispose();
      starMat.dispose();
      warpGeo.dispose();
      warpMat.dispose();
      bangGeo.dispose();
      bangMat.dispose();
    };
  }, [starGeo, starMat, warpGeo, warpMat, bangGeo, bangMat]);

  useFrame((state) => {
    const t = reducedMotion ? 0 : state.clock.elapsedTime;

    // Keep Milky Way equirectangular skybox centered on camera (infinite distant sky)
    if (skyboxRef.current) {
      skyboxRef.current.position.copy(camera.position);
    }

    starMat.uniforms.uTime.value = t;
    if (starRef.current && !reducedMotion) {
      starRef.current.rotation.y = t * 0.0012;
    }

    // Big Bang radial burst during intro
    if (bigBangRef.current && bigBangCount > 0) {
      const p = introProgressRef.current ?? 1;
      if (introActive && p < 1) {
        bigBangRef.current.visible = true;
        const posAttr = bangGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const burst = Math.pow(p, 0.55);
        for (let i = 0; i < bigBangCount; i++) {
          arr[i * 3] = bangDirs[i * 3] * burst;
          arr[i * 3 + 1] = bangDirs[i * 3 + 1] * burst;
          arr[i * 3 + 2] = bangDirs[i * 3 + 2] * burst;
        }
        posAttr.needsUpdate = true;
        bangMat.opacity = Math.sin(Math.min(1, p * 1.15) * Math.PI) * 0.9;
      } else {
        bigBangRef.current.visible = false;
      }
    }

    // Warp-speed streak tunnel ONLY when traveling between star systems
    if (warpRef.current && warpStreakCount > 0) {
      const warp = warpIntensityRef.current ?? 0;
      if (warp > 0.015 && !reducedMotion) {
        warpRef.current.visible = true;
        warpMat.opacity = Math.min(0.82, warp * 0.88);
        camera.getWorldDirection(_camDir);
        _camRight.crossVectors(_camDir, camera.up).normalize();
        _camUp.crossVectors(_camRight, _camDir).normalize();

        for (let i = 0; i < warpSeeds.length; i++) {
          const w = warpSeeds[i];
          const zProgress = (w.zOffset + t * w.speed * 1.8) % 1;
          const forwardDist = 2.5 + (1 - zProgress) * 34;
          const radialX = Math.cos(w.angle) * w.radius;
          const radialY = Math.sin(w.angle) * w.radius;

          _dummy.position
            .copy(camera.position)
            .addScaledVector(_camDir, forwardDist)
            .addScaledVector(_camRight, radialX)
            .addScaledVector(_camUp, radialY);

          _dummy.lookAt(
            _dummy.position.x + _camDir.x,
            _dummy.position.y + _camDir.y,
            _dummy.position.z + _camDir.z,
          );
          _dummy.scale.set(1, 1, w.length * (0.55 + warp * 2.6));
          _dummy.updateMatrix();
          warpRef.current.setMatrixAt(i, _dummy.matrix);
        }
        warpRef.current.instanceMatrix.needsUpdate = true;
      } else {
        warpRef.current.visible = false;
      }
    }
  });

  return (
    <>
      {/* Real Equirectangular Milky Way Skybox at Infinity */}
      <mesh ref={skyboxRef} rotation={[0.28, 1.35, -0.34]} raycast={() => null} frustumCulled={false}>
        <sphereGeometry args={[420, 48, 32]} />
        <meshBasicMaterial
          key={skyTextures.milky_way?.uuid ?? 'skybox-fallback'}
          map={skyTextures.milky_way ?? null}
          color={skyTextures.milky_way ? '#c6cedd' : '#040508'}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* Sparse Parallax Blackbody Foreground Stars */}
      <points ref={starRef} geometry={starGeo} material={starMat} raycast={() => null} />

      {/* Big Bang Intro Particle Burst */}
      {bigBangCount > 0 && (
        <points ref={bigBangRef} geometry={bangGeo} material={bangMat} raycast={() => null} />
      )}

      {/* Inter-System Warp-Speed Streak Tunnel */}
      {warpStreakCount > 0 && (
        <instancedMesh
          ref={warpRef}
          args={[warpGeo, warpMat, warpStreakCount]}
          visible={false}
          frustumCulled={false}
          raycast={() => null}
        />
      )}
    </>
  );
}
