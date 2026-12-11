import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { PROJECTS, type ProjectPlanetData } from '../../data/data';
import {
  computeHoverOrbitFactor,
  computeKeplerianMeanMotion,
  computeKeplerianOrbitPos,
  damp,
  sampleGaussian,
  type Vec3,
} from '../../utils/galaxyMath';
import {
  ASTEROID_BELT_CONFIG,
  GALAXY_WORLD_SYSTEMS,
  PROJECT_PHYSICS_MAP,
  type ProjectPhysicsSpec,
} from './solarPhysicsConfig';
import {
  createAtmosphereScatteringMaterial,
  createEarthNightLightsMaterial,
  createFadingOrbitLineMaterial,
  createSolarCoronaTexture,
  createSubtleLensFlareTexture,
} from './shaders';
import { useLazyTextureSet, type TextureRequest } from './textureLoader';
import type { HoveredBodyInfo, SelectedBody } from './universeTypes';

interface ProjectsSystemProps {
  asteroidCount: number;
  sphereSegments: number;
  textureTier: '2k' | '1k';
  showOrbitLines: boolean;
  shadowMapSize: number;
  reducedMotion: boolean;
  hoveredId: string | null;
  selectedBody: SelectedBody | null;
  livePositionsRef?: React.RefObject<Record<string, Vec3>>;
  onHover: (info: HoveredBodyInfo | null) => void;
  onSelectProject: (project: ProjectPlanetData, worldPos: Vec3) => void;
}

const PROJECTS_TEXTURES: readonly TextureRequest[] = [
  { key: 'sun', file: 'sun.jpg', colorSpace: 'srgb' },
  { key: 'mercury', file: 'mercury.jpg', colorSpace: 'srgb' },
  { key: 'venus', file: 'venus.jpg', colorSpace: 'srgb' },
  { key: 'earth_day', file: 'earth_day.jpg', colorSpace: 'srgb' },
  { key: 'earth_normal', file: 'earth_normal.jpg', colorSpace: 'linear' },
  { key: 'earth_specular', file: 'earth_specular.jpg', colorSpace: 'linear' },
  { key: 'earth_night', file: 'earth_night.png', colorSpace: 'srgb' },
  { key: 'earth_clouds', file: 'earth_clouds.png', colorSpace: 'srgb' },
  { key: 'moon', file: 'moon.jpg', colorSpace: 'srgb' },
  { key: 'mars', file: 'mars.jpg', colorSpace: 'srgb' },
  { key: 'jupiter', file: 'jupiter.jpg', colorSpace: 'srgb' },
  { key: 'saturn', file: 'saturn.jpg', colorSpace: 'srgb' },
  { key: 'saturn_ring', file: 'saturn_ring_alpha.png', colorSpace: 'srgb', clampEdge: true },
  { key: 'uranus', file: 'uranus.jpg', colorSpace: 'srgb' },
  { key: 'neptune', file: 'neptune.jpg', colorSpace: 'srgb' },
  { key: 'rock_normal', file: 'rock_normal.jpg', colorSpace: 'linear' },
];

const _dummy = new THREE.Object3D();
const _worldPos = new THREE.Vector3();
const EARTH_NORMAL_SCALE = new THREE.Vector2(0.75, 0.75);
const ROCK_NORMAL_SCALE = new THREE.Vector2(0.85, 0.85);

/**
 * Builds an elliptical Keplerian orbit line with per-vertex fade toward the far (aphelion) side.
 */
function buildKeplerOrbitGeometry(spec: ProjectPhysicsSpec, segments = 180): THREE.BufferGeometry {
  const pts: number[] = [];
  const fades: number[] = [];
  const minR = spec.semiMajorAxis * (1 - spec.eccentricity);
  const maxR = spec.semiMajorAxis * (1 + spec.eccentricity);

  for (let i = 0; i < segments; i++) {
    const M = (i / segments) * Math.PI * 2;
    const p = computeKeplerianOrbitPos(
      spec.semiMajorAxis,
      spec.eccentricity,
      spec.inclination,
      spec.ascendingNode,
      M,
    );
    pts.push(p.x, p.y, p.z);
    const r = Math.hypot(p.x, p.y, p.z);
    // Fade subtly toward the far side of the orbit (-Z / aphelion)
    const radialNorm = 1 - (r - minR) / Math.max(0.01, maxR - minR);
    const farBias = 0.5 + 0.5 * (p.z / Math.max(1, spec.semiMajorAxis));
    fades.push(0.16 + 0.52 * farBias + 0.32 * radialNorm);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute('aFade', new THREE.Float32BufferAttribute(fades, 1));
  return geo;
}

/**
 * Maps radial UV (u = 0 inner edge -> 1 outer edge) onto a RingGeometry so Saturn's
 * photographic 1D ring alpha texture maps concentrically.
 */
function buildConcentricRingGeometry(innerR: number, outerR: number): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(innerR, outerR, 128, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const u = THREE.MathUtils.clamp((v.length() - innerR) / (outerR - innerR), 0, 1);
    uv.setXY(i, u, 0.5);
  }
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Generates an irregular displaced icosahedron rock geometry with deterministic craters/ridges.
 */
function buildIrregularRockGeometry(seedOffset: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.16, 1);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().normalize();
    const d1 = Math.sin(n.x * 4.3 + seedOffset) * Math.cos(n.y * 3.7 - seedOffset);
    const d2 = Math.sin(n.z * 6.1 + n.x * 2.9 + seedOffset * 1.7);
    const disp = 0.8 + 0.24 * d1 + 0.12 * d2;
    v.multiplyScalar(disp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

interface AsteroidInstance {
  semiMajorAxis: number;
  eccentricity: number;
  inclination: number;
  ascendingNode: number;
  meanAnomaly: number;
  meanMotion: number;
  yOffset: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
}

export function ProjectsSystem({
  asteroidCount,
  sphereSegments,
  textureTier,
  showOrbitLines,
  shadowMapSize,
  reducedMotion,
  hoveredId,
  selectedBody,
  livePositionsRef,
  onHover,
  onSelectProject,
}: ProjectsSystemProps) {
  const { gl } = useThree();
  const center = GALAXY_WORLD_SYSTEMS.projects.center;

  const sunRef = useRef<THREE.Mesh>(null);
  const planetGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const planetSpinRefs = useRef<(THREE.Mesh | null)[]>([]);
  const cloudSpinRefs = useRef<(THREE.Mesh | null)[]>([]);
  const asteroidMeshRefs = useRef<(THREE.InstancedMesh | null)[]>([null, null, null, null]);

  // Lazy-load 2K or 1K real NASA/Solar System Scope textures for the Projects system
  const textures = useLazyTextureSet(
    PROJECTS_TEXTURES,
    textureTier,
    true,
    gl.capabilities.getMaxAnisotropy(),
  );

  // Ordered specs aligned with PROJECTS array from data.js
  const specs = useMemo<ProjectPhysicsSpec[]>(
    () =>
      PROJECTS.map(
        (p) =>
          PROJECT_PHYSICS_MAP[p.id] ?? {
            archetype: 'mercury',
            semiMajorAxis: p.orbitRadius * 2.8,
            eccentricity: 0.06,
            inclination: p.inclination,
            ascendingNode: 0,
            initialMeanAnomaly: p.initialAngle,
            radius: p.size,
            axialTilt: 0.15,
            rotationSpeed: 0.12,
            colorTint: '#c8c8cc',
            roughness: 0.88,
            metalness: 0.04,
          },
      ),
    [],
  );

  // Live Keplerian mean anomalies & smoothly lerped hover time-scale factors
  const meanAnomaliesRef = useRef<number[]>(specs.map((s) => s.initialMeanAnomaly));
  const timeScaleRefs = useRef<number[]>(specs.map(() => 1.0));
  const hoverAmountsRef = useRef<number[]>(specs.map(() => 0.0));
  const beltTimeRef = useRef(0);

  const selectedProjectId = selectedBody?.kind === 'project' ? selectedBody.data.id : null;

  // 4 irregular asteroid rock geometries + Gaussian-distributed belt instances split across 4 batches
  const asteroidBatches = useMemo<AsteroidInstance[][]>(() => {
    let seed = 77321;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const batches: AsteroidInstance[][] = [[], [], [], []];
    for (let i = 0; i < asteroidCount; i++) {
      const a = THREE.MathUtils.clamp(
        sampleGaussian(rand(), rand(), ASTEROID_BELT_CONFIG.meanRadius, ASTEROID_BELT_CONFIG.radialStdDev),
        ASTEROID_BELT_CONFIG.meanRadius - 3.0,
        ASTEROID_BELT_CONFIG.meanRadius + 3.0,
      );
      const yOff = sampleGaussian(rand(), rand(), 0, ASTEROID_BELT_CONFIG.verticalStdDev);
      const base = 0.55 + Math.pow(rand(), 2.3) * 1.9;
      batches[i % 4].push({
        semiMajorAxis: a,
        eccentricity: 0.02 + rand() * 0.08,
        inclination: (rand() - 0.5) * 0.09,
        ascendingNode: rand() * Math.PI * 2,
        meanAnomaly: rand() * Math.PI * 2,
        meanMotion: computeKeplerianMeanMotion(a),
        yOffset: yOff,
        scaleX: base * (0.7 + rand() * 0.65),
        scaleY: base * (0.6 + rand() * 0.55),
        scaleZ: base * (0.7 + rand() * 0.65),
        rotX: rand() * Math.PI * 2,
        rotY: rand() * Math.PI * 2,
        rotZ: rand() * Math.PI * 2,
        spinX: (rand() - 0.5) * 0.55,
        spinY: (rand() - 0.5) * 0.55,
        spinZ: (rand() - 0.5) * 0.4,
      });
    }
    return batches;
  }, [asteroidCount]);

  // Geometries
  const geometries = useMemo(() => {
    const sun = new THREE.SphereGeometry(3.4, Math.max(36, sphereSegments), Math.max(24, sphereSegments));
    const unitSphere = new THREE.SphereGeometry(
      1,
      sphereSegments,
      Math.max(24, Math.floor(sphereSegments * 0.75)),
    );
    const orbits = specs.map((s) => buildKeplerOrbitGeometry(s, 180));
    const rings = specs.map((s) =>
      s.hasRings
        ? buildConcentricRingGeometry(s.ringInnerRatio ?? 1.24, s.ringOuterRatio ?? 2.32)
        : null,
    );
    const rockVariants = [0.7, 2.3, 4.9, 7.6].map((seed) => buildIrregularRockGeometry(seed));
    return { sun, unitSphere, orbits, rings, rockVariants };
  }, [sphereSegments, specs]);

  useEffect(() => {
    return () => {
      geometries.sun.dispose();
      geometries.unitSphere.dispose();
      geometries.orbits.forEach((g) => g.dispose());
      geometries.rings.forEach((g) => g?.dispose());
      geometries.rockVariants.forEach((g) => g.dispose());
    };
  }, [geometries]);

  // Optical solar sprites (soft corona + very subtle lens flare)
  const solarSprites = useMemo(() => {
    const coronaTex = createSolarCoronaTexture();
    const flareTex = createSubtleLensFlareTexture();
    const coronaMat = new THREE.SpriteMaterial({
      map: coronaTex,
      color: new THREE.Color('#fff2dc'),
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const flareMat = new THREE.SpriteMaterial({
      map: flareTex,
      color: new THREE.Color('#ffeed8'),
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    return { coronaTex, flareTex, coronaMat, flareMat };
  }, []);

  useEffect(() => {
    return () => {
      solarSprites.coronaMat.dispose();
      solarSprites.flareMat.dispose();
      solarSprites.coronaTex.dispose();
      solarSprites.flareTex.dispose();
    };
  }, [solarSprites]);

  // Thin atmospheric Rayleigh scattering shaders, Earth night-lights shaders & fading orbit lines
  const opticalMaterials = useMemo(() => {
    const atmospheres = specs.map((s) =>
      s.atmosphereColor
        ? createAtmosphereScatteringMaterial(s.atmosphereColor, center, s.archetype === 'earth' ? 0.85 : 0.42)
        : null,
    );
    const orbitDefault = createFadingOrbitLineMaterial('#c8d1e0', 0.15);
    const orbitActive = createFadingOrbitLineMaterial('#FF4D00', 0.5);
    return { atmospheres, orbitDefault, orbitActive };
  }, [specs, center]);

  useEffect(() => {
    return () => {
      opticalMaterials.atmospheres.forEach((m) => m?.dispose());
      opticalMaterials.orbitDefault.dispose();
      opticalMaterials.orbitActive.dispose();
    };
  }, [opticalMaterials]);

  const earthNightMaterials = useMemo(() => {
    const nightTex = textures.earth_night;
    return specs.map((s) =>
      s.hasNightLights && nightTex ? createEarthNightLightsMaterial(nightTex, center) : null,
    );
  }, [specs, textures.earth_night, center]);

  useEffect(() => {
    return () => {
      earthNightMaterials.forEach((m) => m?.dispose());
    };
  }, [earthNightMaterials]);

  // Seed subtle rocky color variation on the 4 asteroid InstancedMesh batches
  useEffect(() => {
    let seed = 10941;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const tmp = new THREE.Color();
    asteroidBatches.forEach((batch, bIdx) => {
      const mesh = asteroidMeshRefs.current[bIdx];
      if (!mesh) return;
      for (let i = 0; i < batch.length; i++) {
        const lum = 0.42 + rand() * 0.34;
        tmp.setRGB(lum * 1.04, lum * 0.99, lum * 0.93);
        mesh.setColorAt(i, tmp);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
  }, [asteroidBatches]);

  // Keplerian physics loop (T ~ a^1.5, Newton-Raphson elliptical speed, slow axial rotation, ~0.5s hover ease)
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const motionDt = reducedMotion ? 0 : dt;
    beltTimeRef.current += motionDt;

    if (sunRef.current) {
      sunRef.current.rotation.y += motionDt * 0.035;
    }

    for (let i = 0; i < PROJECTS.length; i++) {
      const proj = PROJECTS[i];
      const spec = specs[i];
      const isHovered = hoveredId === proj.id;
      const isSelected = selectedProjectId === proj.id;

      // Smooth ~0.5s lerped hover slowdown
      timeScaleRefs.current[i] = computeHoverOrbitFactor(
        timeScaleRefs.current[i],
        isHovered,
        isSelected,
        reducedMotion,
        dt,
      );

      // Kepler's 3rd Law mean motion n = sqrt(MU / a^3) -> inner bodies visibly faster
      const meanMotion = computeKeplerianMeanMotion(spec.semiMajorAxis);
      meanAnomaliesRef.current[i] += motionDt * meanMotion * timeScaleRefs.current[i];

      const pos = computeKeplerianOrbitPos(
        spec.semiMajorAxis,
        spec.eccentricity,
        spec.inclination,
        spec.ascendingNode,
        meanAnomaliesRef.current[i],
      );

      hoverAmountsRef.current[i] = damp(
        hoverAmountsRef.current[i],
        isHovered || isSelected ? 1 : 0,
        6.0,
        dt,
      );

      const grp = planetGroupRefs.current[i];
      if (grp) {
        grp.position.set(pos.x, pos.y, pos.z);
        if (livePositionsRef?.current) {
          livePositionsRef.current[proj.id] = {
            x: center[0] + pos.x,
            y: center[1] + pos.y,
            z: center[2] + pos.z,
          };
        }
      }

      // Realistic slow planetary self-rotation
      const spin = planetSpinRefs.current[i];
      if (spin) {
        spin.rotation.y += motionDt * spec.rotationSpeed;
      }

      // Earth-type separate cloud sphere rotating slightly faster than the surface
      const clouds = cloudSpinRefs.current[i];
      if (clouds) {
        clouds.rotation.y += motionDt * (spec.rotationSpeed * 1.24);
      }

      const atmo = opticalMaterials.atmospheres[i];
      if (atmo) {
        atmo.uniforms.uHover.value = hoverAmountsRef.current[i];
      }
    }

    // Update 4 irregular-rock Gaussian asteroid belt batches
    const t = beltTimeRef.current;
    for (let bIdx = 0; bIdx < 4; bIdx++) {
      const mesh = asteroidMeshRefs.current[bIdx];
      const batch = asteroidBatches[bIdx];
      if (!mesh) continue;
      for (let i = 0; i < batch.length; i++) {
        const a = batch[i];
        const p = computeKeplerianOrbitPos(
          a.semiMajorAxis,
          a.eccentricity,
          a.inclination,
          a.ascendingNode,
          a.meanAnomaly + t * a.meanMotion,
        );
        _dummy.position.set(p.x, p.y + a.yOffset, p.z);
        _dummy.rotation.set(a.rotX + t * a.spinX, a.rotY + t * a.spinY, a.rotZ + t * a.spinZ);
        _dummy.scale.set(a.scaleX, a.scaleY, a.scaleZ);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  const handlePlanetClick = (e: ThreeEvent<MouseEvent>, project: ProjectPlanetData, idx: number) => {
    e.stopPropagation();
    const grp = planetGroupRefs.current[idx];
    if (grp) {
      grp.getWorldPosition(_worldPos);
      onSelectProject(project, { x: _worldPos.x, y: _worldPos.y, z: _worldPos.z });
    }
  };

  // Resolve real photographic albedo + normal/roughness maps per planet archetype (neutral gray fallback if null)
  const getPlanetMaps = (spec: ProjectPhysicsSpec) => {
    switch (spec.archetype) {
      case 'earth':
        return {
          map: textures.earth_day ?? null,
          normalMap: textures.earth_normal ?? null,
          roughnessMap: textures.earth_specular ?? null,
        };
      case 'mercury':
        return { map: textures.mercury ?? null, normalMap: textures.rock_normal ?? null, roughnessMap: null };
      case 'venus':
        return { map: textures.venus ?? null, normalMap: null, roughnessMap: null };
      case 'moon':
        return { map: textures.moon ?? null, normalMap: textures.rock_normal ?? null, roughnessMap: null };
      case 'mars':
        return { map: textures.mars ?? null, normalMap: textures.rock_normal ?? null, roughnessMap: null };
      case 'jupiter':
        return { map: textures.jupiter ?? null, normalMap: null, roughnessMap: null };
      case 'saturn':
        return { map: textures.saturn ?? null, normalMap: null, roughnessMap: null };
      case 'uranus':
        return { map: textures.uranus ?? null, normalMap: null, roughnessMap: null };
      case 'neptune':
        return { map: textures.neptune ?? null, normalMap: null, roughnessMap: null };
    }
  };

  return (
    <group position={center}>
      {/* Real Photographic Sun (emissive > 1.15 for selective bloom) + Soft Corona + Subtle Lens Flare */}
      <mesh ref={sunRef} geometry={geometries.sun}>
        <meshStandardMaterial
          key={textures.sun?.uuid ?? 'sun-fallback'}
          map={textures.sun ?? null}
          emissiveMap={textures.sun ?? null}
          color={textures.sun ? '#ffffff' : '#f5d29c'}
          emissive="#ffdfa8"
          emissiveIntensity={1.65}
          roughness={1}
          metalness={0}
          toneMapped={false}
        />
      </mesh>
      <sprite scale={[20.5, 20.5, 1]} material={solarSprites.coronaMat} raycast={() => null} />
      <sprite scale={[28, 6.2, 1]} material={solarSprites.flareMat} raycast={() => null} />

      {/* Single Strong Solar PointLight with Decay & Shadows Enabled (eclipses & ring shadows) */}
      <pointLight
        position={[0, 0, 0]}
        color="#fff4e4"
        intensity={28}
        decay={0.56}
        distance={165}
        castShadow
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={3.8}
        shadow-camera-far={105}
        shadow-bias={-0.0004}
      />

      {/* 4 Irregular Displaced-Icosahedron Gaussian Asteroid Belt Batches with Rock Normal Map */}
      {asteroidBatches.map((batch, bIdx) => (
        <instancedMesh
          key={bIdx}
          ref={(el) => {
            asteroidMeshRefs.current[bIdx] = el;
          }}
          args={[geometries.rockVariants[bIdx], undefined, Math.max(1, batch.length)]}
          castShadow
          receiveShadow
          frustumCulled={false}
        >
          <meshStandardMaterial
            key={textures.rock_normal?.uuid ?? 'rock-fallback'}
            color="#8a8680"
            normalMap={textures.rock_normal ?? null}
            normalScale={ROCK_NORMAL_SCALE}
            roughness={0.93}
            metalness={0.07}
          />
        </instancedMesh>
      ))}

      {/* 11 Real-Texture PBR Project Planets on Keplerian Elliptical Orbits */}
      {PROJECTS.map((project, idx) => {
        const spec = specs[idx];
        const maps = getPlanetMaps(spec);
        const isHighlighted = hoveredId === project.id || selectedProjectId === project.id;
        const fallbackColor = maps.map ? spec.colorTint : '#7d818a';

        return (
          <group key={project.id}>
            {/* Hair-thin Fading Elliptical Orbit Path (disabled in Lite Mode) */}
            {showOrbitLines && (
              <lineLoop
                geometry={geometries.orbits[idx]}
                material={isHighlighted ? opticalMaterials.orbitActive : opticalMaterials.orbitDefault}
              />
            )}

            <group
              ref={(el) => {
                planetGroupRefs.current[idx] = el;
              }}
            >
              {/* Axial Tilt Container */}
              <group rotation={[0, 0, spec.axialTilt]}>
                {/* Primary PBR Planet Sphere (casts & receives real shadows) */}
                <mesh
                  ref={(el) => {
                    planetSpinRefs.current[idx] = el;
                  }}
                  scale={spec.radius}
                  geometry={geometries.unitSphere}
                  castShadow
                  receiveShadow
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    document.body.style.cursor = 'pointer';
                    onHover({
                      id: project.id,
                      kind: 'project',
                      name: project.name,
                      subtitle: project.tagline,
                      accent: spec.atmosphereColor ?? '#FF4D00',
                    });
                  }}
                  onPointerOut={(e) => {
                    e.stopPropagation();
                    document.body.style.cursor = 'auto';
                    onHover(null);
                  }}
                  onClick={(e) => handlePlanetClick(e, project, idx)}
                >
                  {spec.archetype === 'earth' ? (
                    <meshPhysicalMaterial
                      key={`${maps.map?.uuid ?? 'none'}-${maps.normalMap?.uuid ?? 'none'}-${maps.roughnessMap?.uuid ?? 'none'}`}
                      map={maps.map}
                      normalMap={maps.normalMap}
                      normalScale={EARTH_NORMAL_SCALE}
                      roughnessMap={maps.roughnessMap}
                      color={fallbackColor}
                      roughness={spec.roughness}
                      metalness={spec.metalness}
                      clearcoat={0.14}
                      clearcoatRoughness={0.45}
                    />
                  ) : (
                    <meshStandardMaterial
                      key={`${maps.map?.uuid ?? 'none'}-${maps.normalMap?.uuid ?? 'none'}`}
                      map={maps.map}
                      normalMap={maps.normalMap}
                      normalScale={ROCK_NORMAL_SCALE}
                      color={fallbackColor}
                      roughness={spec.roughness}
                      metalness={spec.metalness}
                    />
                  )}
                </mesh>

                {/* Earth-Type Dark-Side City Lights Layer */}
                {spec.hasNightLights && earthNightMaterials[idx] && (
                  <mesh
                    scale={spec.radius * 1.003}
                    geometry={geometries.unitSphere}
                    material={earthNightMaterials[idx]!}
                    raycast={() => null}
                  />
                )}

                {/* Earth-Type Separate Cloud Sphere Rotating Slightly Faster Than Surface */}
                {spec.hasClouds && textures.earth_clouds && (
                  <mesh
                    ref={(el) => {
                      cloudSpinRefs.current[idx] = el;
                    }}
                    scale={spec.radius * 1.014}
                    geometry={geometries.unitSphere}
                    castShadow
                    receiveShadow
                    raycast={() => null}
                  >
                    <meshStandardMaterial
                      key={textures.earth_clouds.uuid}
                      map={textures.earth_clouds}
                      alphaMap={textures.earth_clouds}
                      transparent
                      opacity={0.78}
                      roughness={0.9}
                      metalness={0}
                      depthWrite={false}
                    />
                  </mesh>
                )}

                {/* Thin Physical Fresnel Rayleigh Atmosphere Scattering Rim */}
                {opticalMaterials.atmospheres[idx] && (
                  <mesh
                    scale={spec.radius * 1.032}
                    geometry={geometries.unitSphere}
                    material={opticalMaterials.atmospheres[idx]!}
                    raycast={() => null}
                  />
                )}

                {/* Photographic Planetary Rings (Saturn & Uranus) with Real Shadow Casting/Receiving */}
                {spec.hasRings && geometries.rings[idx] && (
                  <mesh
                    scale={spec.radius}
                    geometry={geometries.rings[idx]!}
                    castShadow
                    receiveShadow
                    raycast={() => null}
                  >
                    <meshStandardMaterial
                      key={textures.saturn_ring?.uuid ?? 'ring-fallback'}
                      map={textures.saturn_ring ?? null}
                      alphaMap={textures.saturn_ring ?? null}
                      color={spec.ringTint ?? '#eadbc0'}
                      transparent
                      opacity={spec.archetype === 'saturn' ? 0.92 : 0.34}
                      alphaTest={0.03}
                      roughness={0.85}
                      metalness={0.02}
                      side={THREE.DoubleSide}
                    />
                  </mesh>
                )}
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
}
