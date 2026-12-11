import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  ABOUT_PLANET,
  HOBBIES,
  type AboutPlanetData,
  type HobbyMoonData,
} from '../../data/data';
import {
  computeHoverOrbitFactor,
  computeKeplerianMeanMotion,
  computeKeplerianOrbitPos,
  computeTidallyLockedYaw,
  damp,
  type Vec3,
} from '../../utils/galaxyMath';
import {
  GALAXY_WORLD_SYSTEMS,
  HOBBY_MOON_PHYSICS,
  type MoonPhysicsSpec,
} from './solarPhysicsConfig';
import {
  createAtmosphereScatteringMaterial,
  createEarthNightLightsMaterial,
  createFadingOrbitLineMaterial,
} from './shaders';
import { useLazyTextureSet, type TextureRequest } from './textureLoader';
import type { HoveredBodyInfo, SelectedBody } from './universeTypes';

interface AboutHobbiesSystemProps {
  sphereSegments: number;
  textureTier: '2k' | '1k';
  showOrbitLines: boolean;
  lazyLoadEnabled: boolean;
  reducedMotion: boolean;
  hoveredId: string | null;
  selectedBody: SelectedBody | null;
  livePositionsRef?: React.RefObject<Record<string, Vec3>>;
  onHover: (info: HoveredBodyInfo | null) => void;
  onSelectAbout: (about: AboutPlanetData, worldPos: Vec3) => void;
  onSelectHobby: (hobby: HobbyMoonData, worldPos: Vec3) => void;
}

const ABOUT_TEXTURES: readonly TextureRequest[] = [
  { key: 'earth_day', file: 'earth_day.jpg', colorSpace: 'srgb' },
  { key: 'earth_normal', file: 'earth_normal.jpg', colorSpace: 'linear' },
  { key: 'earth_specular', file: 'earth_specular.jpg', colorSpace: 'linear' },
  { key: 'earth_night', file: 'earth_night.png', colorSpace: 'srgb' },
  { key: 'earth_clouds', file: 'earth_clouds.png', colorSpace: 'srgb' },
  { key: 'moon', file: 'moon.jpg', colorSpace: 'srgb' },
  { key: 'mercury', file: 'mercury.jpg', colorSpace: 'srgb' },
  { key: 'mars', file: 'mars.jpg', colorSpace: 'srgb' },
  { key: 'rock_normal', file: 'rock_normal.jpg', colorSpace: 'linear' },
];

const _worldPos = new THREE.Vector3();
const LOCAL_SUN_OFFSET: [number, number, number] = [36, 16, 28];
const EARTH_NORMAL_SCALE = new THREE.Vector2(0.8, 0.8);
const MOON_NORMAL_SCALE = new THREE.Vector2(0.95, 0.95);

function buildMoonOrbitGeo(spec: MoonPhysicsSpec): THREE.BufferGeometry {
  const pts: number[] = [];
  const fades: number[] = [];
  const segs = 120;
  for (let i = 0; i < segs; i++) {
    const M = (i / segs) * Math.PI * 2;
    const p = computeKeplerianOrbitPos(
      spec.semiMajorAxis,
      spec.eccentricity,
      spec.inclination,
      spec.ascendingNode,
      M,
    );
    pts.push(p.x, p.y, p.z);
    const farBias = 0.5 + 0.5 * (p.z / Math.max(1, spec.semiMajorAxis));
    fades.push(0.18 + 0.72 * farBias);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute('aFade', new THREE.Float32BufferAttribute(fades, 1));
  return geo;
}

export function AboutHobbiesSystem({
  sphereSegments,
  textureTier,
  showOrbitLines,
  lazyLoadEnabled,
  reducedMotion,
  hoveredId,
  selectedBody,
  livePositionsRef,
  onHover,
  onSelectAbout,
  onSelectHobby,
}: AboutHobbiesSystemProps) {
  const { gl } = useThree();
  const center = GALAXY_WORLD_SYSTEMS.about.center;
  const worldSunPos: [number, number, number] = [
    center[0] + LOCAL_SUN_OFFSET[0],
    center[1] + LOCAL_SUN_OFFSET[1],
    center[2] + LOCAL_SUN_OFFSET[2],
  ];

  const aboutGroupRef = useRef<THREE.Group>(null);
  const aboutSpinRef = useRef<THREE.Mesh>(null);
  const aboutCloudsRef = useRef<THREE.Mesh>(null);
  const moonGroupRefs = useRef<(THREE.Group | null)[]>([]);

  const textures = useLazyTextureSet(
    ABOUT_TEXTURES,
    textureTier,
    lazyLoadEnabled,
    gl.capabilities.getMaxAnisotropy(),
  );

  const moonSpecs = useMemo<MoonPhysicsSpec[]>(
    () =>
      HOBBIES.map(
        (h) =>
          HOBBY_MOON_PHYSICS[h.id] ?? {
            textureKey: 'moon',
            semiMajorAxis: h.orbitRadius,
            eccentricity: 0.06,
            inclination: h.inclination,
            ascendingNode: 0,
            initialMeanAnomaly: h.initialAngle,
            radius: h.size,
            colorTint: '#cfd4dc',
            roughness: 0.92,
          },
      ),
    [],
  );

  const meanAnomaliesRef = useRef<number[]>(moonSpecs.map((m) => m.initialMeanAnomaly));
  const timeScaleRefs = useRef<number[]>(moonSpecs.map(() => 1.0));
  const aboutHoverRef = useRef(0);

  const selectedAbout = selectedBody?.kind === 'about';
  const selectedHobbyId = selectedBody?.kind === 'hobby' ? selectedBody.data.id : null;

  const geometries = useMemo(() => {
    const unitSphere = new THREE.SphereGeometry(
      1,
      sphereSegments,
      Math.max(24, Math.floor(sphereSegments * 0.75)),
    );
    const moonOrbits = moonSpecs.map((m) => buildMoonOrbitGeo(m));
    return { unitSphere, moonOrbits };
  }, [sphereSegments, moonSpecs]);

  useEffect(() => {
    return () => {
      geometries.unitSphere.dispose();
      geometries.moonOrbits.forEach((g) => g.dispose());
    };
  }, [geometries]);

  const atmosphereMat = useMemo(
    () => createAtmosphereScatteringMaterial('#4fa3ff', worldSunPos, 0.88),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const orbitDefault = useMemo(() => createFadingOrbitLineMaterial('#c8d1e0', 0.14), []);
  const orbitActive = useMemo(() => createFadingOrbitLineMaterial('#FF4D00', 0.48), []);

  useEffect(() => {
    return () => {
      atmosphereMat.dispose();
      orbitDefault.dispose();
      orbitActive.dispose();
    };
  }, [atmosphereMat, orbitDefault, orbitActive]);

  const nightMat = useMemo(
    () => (textures.earth_night ? createEarthNightLightsMaterial(textures.earth_night, worldSunPos) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [textures.earth_night],
  );

  useEffect(() => {
    return () => {
      nightMat?.dispose();
    };
  }, [nightMat]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const motionDt = reducedMotion ? 0 : dt;

    const isAboutFocused = hoveredId === ABOUT_PLANET.id || selectedAbout;
    aboutHoverRef.current = damp(aboutHoverRef.current, isAboutFocused ? 1 : 0, 6.0, dt);
    atmosphereMat.uniforms.uHover.value = aboutHoverRef.current;

    // Realistic slow Earth self-rotation + slightly faster clouds
    if (aboutSpinRef.current) {
      aboutSpinRef.current.rotation.y += motionDt * 0.12;
    }
    if (aboutCloudsRef.current) {
      aboutCloudsRef.current.rotation.y += motionDt * 0.155;
    }

    // 5 Tidally-locked Keplerian moons (same face permanently toward parent planet)
    for (let i = 0; i < HOBBIES.length; i++) {
      const h = HOBBIES[i];
      const spec = moonSpecs[i];
      const isHovered = hoveredId === h.id;
      const isSelected = selectedHobbyId === h.id;

      timeScaleRefs.current[i] = computeHoverOrbitFactor(
        timeScaleRefs.current[i],
        isHovered,
        isSelected,
        reducedMotion,
        dt,
      );

      // Local Keplerian moon motion (T ~ a^1.5)
      const meanMotion = computeKeplerianMeanMotion(spec.semiMajorAxis, 7.2);
      meanAnomaliesRef.current[i] += motionDt * meanMotion * timeScaleRefs.current[i];

      const pos = computeKeplerianOrbitPos(
        spec.semiMajorAxis,
        spec.eccentricity,
        spec.inclination,
        spec.ascendingNode,
        meanAnomaliesRef.current[i],
      );

      const grp = moonGroupRefs.current[i];
      if (grp) {
        grp.position.set(pos.x, pos.y, pos.z);
        // Tidally locked: always face the central About Me planet
        grp.rotation.y = computeTidallyLockedYaw(pos);
        if (livePositionsRef?.current) {
          livePositionsRef.current[h.id] = {
            x: center[0] + pos.x,
            y: center[1] + pos.y,
            z: center[2] + pos.z,
          };
        }
      }
    }
  });

  const handleAboutClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (aboutGroupRef.current) {
      aboutGroupRef.current.getWorldPosition(_worldPos);
      onSelectAbout(ABOUT_PLANET, { x: _worldPos.x, y: _worldPos.y, z: _worldPos.z });
    }
  };

  const handleHobbyClick = (e: ThreeEvent<MouseEvent>, hobby: HobbyMoonData, idx: number) => {
    e.stopPropagation();
    const grp = moonGroupRefs.current[idx];
    if (grp) {
      grp.getWorldPosition(_worldPos);
      onSelectHobby(hobby, { x: _worldPos.x, y: _worldPos.y, z: _worldPos.z });
    }
  };

  const planetRadius = 2.35;

  return (
    <group position={center}>
      {/* Single distant solar light source for realistic day/night shadows & lunar eclipses */}
      <pointLight
        position={LOCAL_SUN_OFFSET}
        color="#fff4e4"
        intensity={36}
        decay={0.55}
        distance={115}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={12}
        shadow-camera-far={90}
        shadow-bias={-0.0005}
      />

      {/* Central Earth-Type PBR "About Me" Planet */}
      <group ref={aboutGroupRef}>
        <group rotation={[0, 0, (23.4 * Math.PI) / 180]}>
          <mesh
            ref={aboutSpinRef}
            scale={planetRadius}
            geometry={geometries.unitSphere}
            castShadow
            receiveShadow
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
              onHover({
                id: ABOUT_PLANET.id,
                kind: 'about',
                name: `About ${ABOUT_PLANET.name}`,
                subtitle: ABOUT_PLANET.tagline,
                accent: '#4fa3ff',
              });
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'auto';
              onHover(null);
            }}
            onClick={handleAboutClick}
          >
            <meshPhysicalMaterial
              key={`${textures.earth_day?.uuid ?? 'none'}-${textures.earth_normal?.uuid ?? 'none'}-${textures.earth_specular?.uuid ?? 'none'}`}
              map={textures.earth_day ?? null}
              normalMap={textures.earth_normal ?? null}
              normalScale={EARTH_NORMAL_SCALE}
              roughnessMap={textures.earth_specular ?? null}
              color={textures.earth_day ? '#ffffff' : '#7d818a'}
              roughness={0.84}
              metalness={0.04}
              clearcoat={0.14}
              clearcoatRoughness={0.42}
            />
          </mesh>

          {/* Dark-Side-Only City Lights */}
          {nightMat && (
            <mesh
              scale={planetRadius * 1.003}
              geometry={geometries.unitSphere}
              material={nightMat}
              raycast={() => null}
            />
          )}

          {/* Rotating Cloud Layer */}
          {textures.earth_clouds && (
            <mesh
              ref={aboutCloudsRef}
              scale={planetRadius * 1.015}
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

          {/* Thin Rayleigh Blue Fresnel Scattering Atmosphere */}
          <mesh
            scale={planetRadius * 1.032}
            geometry={geometries.unitSphere}
            material={atmosphereMat}
            raycast={() => null}
          />
        </group>
      </group>

      {/* 5 Tidally-Locked Realistic PBR Moons on Tilted Keplerian Orbits */}
      {HOBBIES.map((hobby, idx) => {
        const spec = moonSpecs[idx];
        const map = textures[spec.textureKey] ?? null;
        const isHighlighted = hoveredId === hobby.id || selectedHobbyId === hobby.id;

        return (
          <group key={hobby.id}>
            {showOrbitLines && (
              <lineLoop
                geometry={geometries.moonOrbits[idx]}
                material={isHighlighted ? orbitActive : orbitDefault}
              />
            )}
            <group
              ref={(el) => {
                moonGroupRefs.current[idx] = el;
              }}
            >
              <mesh
                scale={spec.radius}
                geometry={geometries.unitSphere}
                castShadow
                receiveShadow
                onPointerOver={(e) => {
                  e.stopPropagation();
                  document.body.style.cursor = 'pointer';
                  onHover({
                    id: hobby.id,
                    kind: 'hobby',
                    name: hobby.name,
                    subtitle: hobby.tagline,
                    accent: hobby.accent,
                  });
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  document.body.style.cursor = 'auto';
                  onHover(null);
                }}
                onClick={(e) => handleHobbyClick(e, hobby, idx)}
              >
                <meshStandardMaterial
                  key={`${map?.uuid ?? 'none'}-${textures.rock_normal?.uuid ?? 'none'}`}
                  map={map}
                  normalMap={textures.rock_normal ?? null}
                  normalScale={MOON_NORMAL_SCALE}
                  color={map ? spec.colorTint : '#7d818a'}
                  roughness={spec.roughness}
                  metalness={0.04}
                />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
}
