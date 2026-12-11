import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { detectSoftwareWebGL } from '../../utils/opticsMath';
import {
  type DragOrbitState,
  type SectionStageId,
  dampScalar,
  lerp,
  smoothstep,
  stepDragInertia,
} from '../../utils/sceneChoreography';
import {
  ASTEROID_BELT_BOUNDS,
  ASTEROID_COUNT,
  EARTH_MOON_SPEC,
  PLANET_SPECS,
  STAR_COUNT,
  computeOrbitalPosition,
  getSolarHoverPreset,
  interpolateSolarCamera,
  solarScrollToStage,
} from '../../utils/solarSystemMath';
import { createSolarProceduralTextures } from './planetTextures';

interface SolarSystemCanvasProps {
  hoveredProjectId: string | null;
  onStageChange?: (stage: SectionStageId) => void;
}

const SIMPLEX_3D_CHUNK = /* glsl */ `
vec3 mod289V3(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289V4(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permuteV4(vec4 x) { return mod289V4(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrtV4(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise3D(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289V3(i);
  vec4 p = permuteV4(
    permuteV4(
      permuteV4(i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0)
    )
    + i.x + vec4(0.0, i1.x, i2.x, 1.0)
  );
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrtV4(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

// Reusable scratch objects outside render loop (zero GC churn)
const _dummy = new THREE.Object3D();
const _targetLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3(0.55, -0.1, 0);
const _sunWorldPos = new THREE.Vector3();
const _saturnWorldPos = new THREE.Vector3();

interface AsteroidSeed {
  radius: number;
  angle: number;
  speed: number;
  yOffset: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
}

function buildRadialRingGeometry(innerR: number, outerR: number, segments = 128): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(innerR, outerR, segments, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r = v.length();
    const u = THREE.MathUtils.clamp((r - innerR) / (outerR - innerR), 0, 1);
    uv.setXY(i, u, 0.5);
  }
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function buildOrbitLineGeometry(
  semiMajorAxis: number,
  inclination: number,
  eccentricity: number,
  segments = 160,
): THREE.BufferGeometry {
  const pts: number[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const p = computeOrbitalPosition(semiMajorAxis, theta, inclination, eccentricity);
    pts.push(p.x, p.y, p.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}

interface SolarRigProps {
  hoveredProjectId: string | null;
  isSoftwareGl: boolean;
  scrollProgressRef: React.RefObject<number>;
  pointerRef: React.RefObject<{ x: number; y: number }>;
  dragStateRef: React.RefObject<DragOrbitState>;
  isDraggingRef: React.RefObject<boolean>;
  onStageChange?: (stage: SectionStageId) => void;
}

function SolarSystemRig({
  hoveredProjectId,
  isSoftwareGl,
  scrollProgressRef,
  pointerRef,
  dragStateRef,
  isDraggingRef,
  onStageChange,
}: SolarRigProps) {
  const { camera, gl, invalidate } = useThree();

  const systemRootRef = useRef<THREE.Group>(null);
  const sunMeshRef = useRef<THREE.Mesh>(null);
  const planetOrbitGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const planetSpinMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const moonPivotRef = useRef<THREE.Group>(null);
  const moonMeshRef = useRef<THREE.Mesh>(null);
  const asteroidMeshRef = useRef<THREE.InstancedMesh>(null);
  const starfieldRef = useRef<THREE.Points>(null);

  const hoveredRef = useRef<string | null>(hoveredProjectId);
  hoveredRef.current = hoveredProjectId;

  const simRef = useRef({
    orbitalTime: 0,
    shaderTime: 1.5,
    timeScale: 1.0,
    coronaBoost: 0.0,
    orbitOpacity: 0.12,
    lastStage: 'hero' as SectionStageId,
  });

  // 100% procedural planetary textures
  const textures = useMemo(() => {
    return createSolarProceduralTextures(gl.capabilities.getMaxAnisotropy());
  }, [gl]);

  useEffect(() => {
    return () => {
      textures.dispose();
    };
  }, [textures]);

  // Deterministic asteroid seeds (400 tumbling rocky fragments between Mars and Saturn)
  const asteroids = useMemo<AsteroidSeed[]>(() => {
    let seed = 88217;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const list: AsteroidSeed[] = [];
    for (let i = 0; i < ASTEROID_COUNT; i++) {
      const r =
        ASTEROID_BELT_BOUNDS.innerRadius +
        rand() * (ASTEROID_BELT_BOUNDS.outerRadius - ASTEROID_BELT_BOUNDS.innerRadius);
      // Keplerian angular speed scaled to belt radius
      const speed = 0.165 * Math.pow(7.35 / r, 1.5);
      const baseScale = 0.42 + Math.pow(rand(), 1.9) * 0.85;
      list.push({
        radius: r,
        angle: rand() * Math.PI * 2,
        speed,
        yOffset: (rand() - 0.5) * ASTEROID_BELT_BOUNDS.verticalSpread,
        scaleX: baseScale * (0.75 + rand() * 0.55),
        scaleY: baseScale * (0.65 + rand() * 0.5),
        scaleZ: baseScale * (0.75 + rand() * 0.55),
        rotX: rand() * Math.PI * 2,
        rotY: rand() * Math.PI * 2,
        rotZ: rand() * Math.PI * 2,
        spinX: (rand() - 0.5) * 1.1,
        spinY: (rand() - 0.5) * 1.1,
      });
    }
    return list;
  }, []);

  // Geometries
  const geometries = useMemo(() => {
    const sunSphere = new THREE.SphereGeometry(1.24, 64, 48);
    const coronaSphere = new THREE.SphereGeometry(1.78, 48, 36);
    const unitSphere = new THREE.SphereGeometry(1, 48, 36);
    const moonSphere = new THREE.SphereGeometry(EARTH_MOON_SPEC.radius, 24, 18);
    const saturnRings = buildRadialRingGeometry(1.16, 2.26, 128);
    const asteroidRock = new THREE.DodecahedronGeometry(0.036, 0);

    const orbitLines = PLANET_SPECS.map((p) =>
      buildOrbitLineGeometry(p.semiMajorAxis, p.inclination, p.eccentricity, 160),
    );
    const moonOrbitLine = buildOrbitLineGeometry(
      EARTH_MOON_SPEC.orbitRadius,
      EARTH_MOON_SPEC.inclination,
      0,
      72,
    );

    // 2,000 multi-layered crisp pinpoint deep-space stars
    let seed = 19451;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const starPositions = new Float32Array(STAR_COUNT * 3);
    const starColors = new Float32Array(STAR_COUNT * 3);
    const starSizes = new Float32Array(STAR_COUNT);

    const starPalette = [
      new THREE.Color('#FFF8EE'), // warm white
      new THREE.Color('#D6E4FF'), // cool blue-white
      new THREE.Color('#FFE4B8'), // faint gold
      new THREE.Color('#F4F4F5'), // neutral crisp white
      new THREE.Color('#B8D0F8'), // faint B-type blue
    ];

    for (let i = 0; i < STAR_COUNT; i++) {
      // Uniform spherical shell distribution across layered deep-space distances (34..78)
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const dist = 34 + Math.pow(rand(), 0.7) * 44;

      starPositions[i * 3] = dist * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = dist * Math.cos(phi);
      starPositions[i * 3 + 2] = dist * Math.sin(phi) * Math.sin(theta);

      const c = starPalette[Math.floor(rand() * starPalette.length)];
      const brightness = 0.68 + rand() * 0.32;
      starColors[i * 3] = c.r * brightness;
      starColors[i * 3 + 1] = c.g * brightness;
      starColors[i * 3 + 2] = c.b * brightness;

      starSizes[i] = 1.25 + Math.pow(rand(), 2.8) * 2.35;
    }

    const starfield = new THREE.BufferGeometry();
    starfield.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starfield.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    starfield.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));

    return {
      sunSphere,
      coronaSphere,
      unitSphere,
      moonSphere,
      saturnRings,
      asteroidRock,
      orbitLines,
      moonOrbitLine,
      starfield,
    };
  }, []);

  useEffect(() => {
    return () => {
      geometries.sunSphere.dispose();
      geometries.coronaSphere.dispose();
      geometries.unitSphere.dispose();
      geometries.moonSphere.dispose();
      geometries.saturnRings.dispose();
      geometries.asteroidRock.dispose();
      geometries.moonOrbitLine.dispose();
      geometries.starfield.dispose();
      geometries.orbitLines.forEach((g) => g.dispose());
    };
  }, [geometries]);

  // Materials & Custom Animated GLSL Shaders
  const materials = useMemo(() => {
    // 1. Animated GLSL Solar Photosphere Shader (turbulent plasma granulation + #FFB700 / #FF4D00 corona rim)
    const sunSurface = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCoronaBoost: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        varying vec3 vViewDir;
        void main() {
          vLocalPos = normalize(position);
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        ${SIMPLEX_3D_CHUNK}
        uniform float uTime;
        uniform float uCoronaBoost;
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        varying vec3 vViewDir;

        void main() {
          vec3 p = vLocalPos * 3.6;
          float n1 = snoise3D(p + vec3(uTime * 0.22, -uTime * 0.14, uTime * 0.18));
          float n2 = snoise3D(p * 2.35 - vec3(uTime * 0.32, uTime * 0.26, -uTime * 0.2)) * 0.5;
          float n3 = snoise3D(p * 5.2 + vec3(0.0, uTime * 0.4, uTime * 0.35)) * 0.25;
          float plasma = clamp((n1 + n2 + n3) * 0.42 + 0.52, 0.0, 1.0);

          float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
          float rim = pow(1.0 - ndv, 2.2);

          vec3 deepOrange = vec3(0.86, 0.2, 0.0);
          vec3 signalOrange = vec3(1.0, 0.302, 0.0);
          vec3 solarGold = vec3(1.0, 0.718, 0.0);
          vec3 whiteHot = vec3(1.0, 0.96, 0.82);

          vec3 col = mix(deepOrange, solarGold, smoothstep(0.18, 0.72, plasma));
          col = mix(col, whiteHot, smoothstep(0.72, 0.96, plasma));
          // Limb darkening with warm #FF4D00 solar chromosphere edge
          col = mix(col, signalOrange * (1.28 + uCoronaBoost * 0.45), rim * 0.88);
          col *= (1.12 + uCoronaBoost * 0.2);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    // 2. Solar Corona Atmospheric Rim Shell
    const sunCorona = new THREE.ShaderMaterial({
      uniforms: {
        uCoronaBoost: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uCoronaBoost;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          // BackSide sphere: rim strongest near inner solar edge, fading cleanly to 0 at outer boundary
          float intensity = clamp(dot(normalize(-vNormal), normalize(vViewDir)), 0.0, 1.0);
          float glow = pow(intensity, 3.4);
          vec3 col = mix(vec3(1.0, 0.302, 0.0), vec3(1.0, 0.718, 0.0), pow(intensity, 2.0));
          gl_FragColor = vec4(col * (0.95 + uCoronaBoost * 0.4), glow * 0.62);
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    // 3. Mercury (cratered dark basalt, roughness 0.9)
    const mercury = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      map: textures.mercuryMap,
      bumpMap: textures.mercuryBump,
      bumpScale: 0.025,
      emissive: new THREE.Color('#1d1917'),
      emissiveIntensity: 0.32,
      roughness: 0.9,
      metalness: 0.05,
    });

    // 4. Venus (swirled atmospheric band shader in muted gold/ochre with solar day/night + limb scatter)
    const venus = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunPos: { value: new THREE.Vector3(2.2, -0.15, 0) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vLocalPos;
        varying vec3 vViewDir;
        void main() {
          vLocalPos = normalize(position);
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPosition.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vec4 mvPos = viewMatrix * worldPosition;
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        ${SIMPLEX_3D_CHUNK}
        uniform float uTime;
        uniform vec3 uSunPos;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vLocalPos;
        varying vec3 vViewDir;

        void main() {
          vec3 n = normalize(vWorldNormal);
          vec3 lightDir = normalize(uSunPos - vWorldPos);
          float ndl = dot(n, lightDir);
          float dayMask = smoothstep(-0.15, 0.32, ndl);
          float diffuse = max(ndl, 0.0);

          vec3 viewN = normalize((viewMatrix * vec4(n, 0.0)).xyz);
          float rim = pow(1.0 - clamp(dot(viewN, normalize(vViewDir)), 0.0, 1.0), 3.0);

          float swirl = snoise3D(vec3(vLocalPos.x * 2.4 + uTime * 0.08, vLocalPos.y * 4.8, vLocalPos.z * 2.4)) * 0.32;
          float bands = sin((vLocalPos.y + swirl) * 14.0) * 0.5 + 0.5;
          float fine = snoise3D(vLocalPos * 6.5 - vec3(uTime * 0.12, 0.0, 0.0)) * 0.5 + 0.5;

          vec3 ochreDark = vec3(0.54, 0.38, 0.18);
          vec3 mutedGold = vec3(0.84, 0.67, 0.38);
          vec3 creamHaze = vec3(0.95, 0.85, 0.62);

          vec3 albedo = mix(ochreDark, mutedGold, bands * 0.72 + fine * 0.28);
          albedo = mix(albedo, creamHaze, smoothstep(0.68, 0.95, bands));

          vec3 lit = albedo * (0.075 + diffuse * 1.18 * dayMask) + vec3(0.92, 0.64, 0.28) * rim * 0.32;
          gl_FragColor = vec4(lit, 1.0);
        }
      `,
    });

    // 5. Earth (procedural continents + specular ocean reflection via roughnessMap)
    const earth = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      map: textures.earthMap,
      roughnessMap: textures.earthRoughness,
      bumpMap: textures.earthBump,
      bumpScale: 0.02,
      roughness: 1.0,
      metalness: 0.12,
    });

    // Earth thin atmospheric Fresnel rim glow (day-side illuminated)
    const earthAtmosphere = new THREE.ShaderMaterial({
      uniforms: {
        uSunPos: { value: new THREE.Vector3(2.2, -0.15, 0) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPosition.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vec4 mvPos = viewMatrix * worldPosition;
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunPos;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vViewDir;
        void main() {
          vec3 n = normalize(vWorldNormal);
          vec3 lightDir = normalize(uSunPos - vWorldPos);
          float daySide = smoothstep(-0.25, 0.45, dot(n, lightDir));
          vec3 viewN = normalize((viewMatrix * vec4(n, 0.0)).xyz);
          float fresnel = pow(1.0 - clamp(dot(viewN, normalize(vViewDir)), 0.0, 1.0), 3.4);
          vec3 skyBlue = vec3(0.35, 0.68, 1.0);
          gl_FragColor = vec4(skyBlue * fresnel * (0.2 + daySide * 0.95), fresnel * (0.18 + daySide * 0.72));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    // 6. Moon
    const moon = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      map: textures.moonMap,
      bumpMap: textures.moonBump,
      bumpScale: 0.015,
      roughness: 0.92,
      metalness: 0.02,
    });

    // 7. Mars (iron-oxide #C1440E terrain + polar caps)
    const mars = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      map: textures.marsMap,
      bumpMap: textures.marsBump,
      bumpScale: 0.026,
      roughness: 0.88,
      metalness: 0.04,
    });

    // 8. Saturn sphere (banded cream/bronze)
    const saturn = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      map: textures.saturnMap,
      roughness: 0.72,
      metalness: 0.04,
    });

    // Saturn translucent concentric rings with analytical planet-sphere shadow casting!
    const saturnRings = new THREE.ShaderMaterial({
      uniforms: {
        uRingMap: { value: textures.saturnRingMap },
        uSunPos: { value: new THREE.Vector3(2.2, -0.15, 0) },
        uPlanetPos: { value: new THREE.Vector3(10, 0, 0) },
        uPlanetRadius: { value: PLANET_SPECS[4].radius * 0.98 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uRingMap;
        uniform vec3 uSunPos;
        uniform vec3 uPlanetPos;
        uniform float uPlanetRadius;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        void main() {
          vec4 tex = texture2D(uRingMap, vUv);
          if (tex.a < 0.02) discard;

          // Ray-sphere analytical shadow test from ring point toward Sun against Saturn's sphere
          vec3 toSun = normalize(uSunPos - vWorldPos);
          vec3 oc = vWorldPos - uPlanetPos;
          float b = dot(oc, toSun);
          float c = dot(oc, oc) - uPlanetRadius * uPlanetRadius;
          float shadow = 1.0;
          if (b < 0.0) {
            float distSq = dot(oc, oc) - b * b;
            float rSq = uPlanetRadius * uPlanetRadius;
            // Soft penumbra edge
            shadow = smoothstep(rSq * 0.92, rSq * 1.08, distSq);
          }

          float lit = 0.09 + 0.98 * shadow;
          gl_FragColor = vec4(tex.rgb * lit, tex.a * 0.92);
        }
      `,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });

    // 9. Ice Giant (deep slate-teal / cobalt)
    const iceGiant = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      map: textures.iceGiantMap,
      roughness: 0.62,
      metalness: 0.08,
    });

    // 10. Asteroid Belt rocky material (per-instance color variation applied via setColorAt)
    const asteroid = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      roughness: 0.92,
      metalness: 0.08,
      flatShading: true,
    });

    // 11. Crisp hair-thin elliptical orbit path line (#ffffff at 0.12 opacity)
    const orbitLine = new THREE.LineBasicMaterial({
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });

    const moonOrbitLine = new THREE.LineBasicMaterial({
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });

    // 12. 2,000 pinpoint deep-space stars (clean circular anti-aliased pinpoints, zero cartoon blobs)
    const starfield = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute float aSize;
        varying vec3 vColor;
        void main() {
          vColor = color;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * (64.0 / max(-mvPosition.z, 1.0)), 1.25, 3.6);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float alpha = smoothstep(0.5, 0.06, d);
          gl_FragColor = vec4(vColor, alpha * 0.96);
        }
      `,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });

    return {
      sunSurface,
      sunCorona,
      mercury,
      venus,
      earth,
      earthAtmosphere,
      moon,
      mars,
      saturn,
      saturnRings,
      iceGiant,
      asteroid,
      orbitLine,
      moonOrbitLine,
      starfield,
    };
  }, [textures]);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  // Seed initial asteroid colors (per-instance basalt/iron variation)
  useEffect(() => {
    const mesh = asteroidMeshRef.current;
    if (!mesh) return;
    let seed = 51923;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const tmpColor = new THREE.Color();
    for (let i = 0; i < ASTEROID_COUNT; i++) {
      const shade = 0.22 + rand() * 0.26;
      tmpColor.setRGB(shade * 1.04, shade * 0.97, shade * 0.9);
      mesh.setColorAt(i, tmpColor);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);

  // Core simulation step (Keplerian motion, planetary axial spins, asteroid belt, scroll camera)
  const stepScene = (dt: number) => {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.08);
    const sim = simRef.current;
    const hoverPreset = getSolarHoverPreset(hoveredRef.current);

    sim.timeScale = dampScalar(sim.timeScale, hoverPreset.timeScale, 4.2, safeDt);
    sim.coronaBoost = dampScalar(sim.coronaBoost, hoverPreset.coronaBoost, 4.5, safeDt);

    sim.orbitalTime += safeDt * sim.timeScale;
    sim.shaderTime += safeDt * (0.85 + sim.timeScale * 0.25);

    // 1. Update Sun animated plasma uniforms
    materials.sunSurface.uniforms.uTime.value = sim.shaderTime;
    materials.sunSurface.uniforms.uCoronaBoost.value = sim.coronaBoost;
    materials.sunCorona.uniforms.uCoronaBoost.value = sim.coronaBoost;
    materials.venus.uniforms.uTime.value = sim.shaderTime;

    if (sunMeshRef.current) {
      sunMeshRef.current.rotation.y += safeDt * 0.08;
    }

    // 2. Keplerian planetary orbital motion & axial rotation (computed before camera so Contact tracks Saturn live)
    let saturnLocalX = 0;
    let saturnLocalY = 0;
    let saturnLocalZ = 0;

    for (let i = 0; i < PLANET_SPECS.length; i++) {
      const spec = PLANET_SPECS[i];
      const orbitGroup = planetOrbitGroupRefs.current[i];
      const spinMesh = planetSpinMeshRefs.current[i];
      const angle = spec.initialPhase + sim.orbitalTime * spec.orbitalSpeed;
      const pos = computeOrbitalPosition(
        spec.semiMajorAxis,
        angle,
        spec.inclination,
        spec.eccentricity,
      );
      if (i === 4) {
        saturnLocalX = pos.x;
        saturnLocalY = pos.y;
        saturnLocalZ = pos.z;
      }
      if (orbitGroup) {
        orbitGroup.position.set(pos.x, pos.y, pos.z);
      }
      if (spinMesh) {
        spinMesh.rotation.y += safeDt * spec.rotationSpeed * (0.7 + sim.timeScale * 0.3);
      }
    }

    // Earth's orbiting Moon
    if (moonPivotRef.current) {
      const moonAngle = 0.8 + sim.orbitalTime * EARTH_MOON_SPEC.orbitalSpeed;
      const mp = computeOrbitalPosition(
        EARTH_MOON_SPEC.orbitRadius,
        moonAngle,
        EARTH_MOON_SPEC.inclination,
        0,
      );
      moonPivotRef.current.position.set(mp.x, mp.y, mp.z);
    }
    if (moonMeshRef.current) {
      moonMeshRef.current.rotation.y += safeDt * 0.35;
    }

    // 3. Scroll-driven astronomical camera choreography + live Saturn close-pass in Contact
    const scrollP = scrollProgressRef.current ?? 0;
    const kf = interpolateSolarCamera(scrollP);
    const stage = solarScrollToStage(scrollP);
    if (stage !== sim.lastStage) {
      sim.lastStage = stage;
      onStageChange?.(stage);
    }

    const px = pointerRef.current?.x ?? 0;
    const py = pointerRef.current?.y ?? 0;

    if (dragStateRef.current) {
      dragStateRef.current = stepDragInertia(
        dragStateRef.current,
        Boolean(isDraggingRef.current),
        safeDt,
      );
    }

    if (systemRootRef.current) {
      systemRootRef.current.position.x = dampScalar(
        systemRootRef.current.position.x,
        kf.systemOffset.x,
        4.2,
        safeDt,
      );
      systemRootRef.current.position.y = dampScalar(
        systemRootRef.current.position.y,
        kf.systemOffset.y,
        4.2,
        safeDt,
      );
      systemRootRef.current.position.z = dampScalar(
        systemRootRef.current.position.z,
        kf.systemOffset.z,
        4.2,
        safeDt,
      );
      systemRootRef.current.rotation.x = dampScalar(
        systemRootRef.current.rotation.x,
        (dragStateRef.current?.rotX ?? 0) * 0.65,
        4.5,
        safeDt,
      );
      systemRootRef.current.rotation.y = dampScalar(
        systemRootRef.current.rotation.y,
        (dragStateRef.current?.rotY ?? 0) * 0.85,
        4.5,
        safeDt,
      );
      systemRootRef.current.updateMatrixWorld(true);
    }

    // Sync world-space Sun & Saturn positions for custom planetary lighting, ring shadows & Saturn flyby
    if (sunMeshRef.current) {
      sunMeshRef.current.getWorldPosition(_sunWorldPos);
      materials.venus.uniforms.uSunPos.value.copy(_sunWorldPos);
      materials.earthAtmosphere.uniforms.uSunPos.value.copy(_sunWorldPos);
      materials.saturnRings.uniforms.uSunPos.value.copy(_sunWorldPos);
    }
    const saturnGroup = planetOrbitGroupRefs.current[4];
    if (saturnGroup) {
      saturnGroup.getWorldPosition(_saturnWorldPos);
      materials.saturnRings.uniforms.uPlanetPos.value.copy(_saturnWorldPos);
    } else {
      _saturnWorldPos.set(
        kf.systemOffset.x + saturnLocalX,
        kf.systemOffset.y + saturnLocalY,
        kf.systemOffset.z + saturnLocalZ,
      );
    }

    // Blend smoothly into a cinematic close pass around Saturn's live rings as user scrolls to Contact
    const saturnPassWeight = smoothstep((scrollP - 0.74) / 0.24);
    let targetCamX = kf.cameraPos.x;
    let targetCamY = kf.cameraPos.y;
    let targetCamZ = kf.cameraPos.z;
    let targetLookX = kf.lookAt.x;
    let targetLookY = kf.lookAt.y;
    let targetLookZ = kf.lookAt.z;

    if (saturnPassWeight > 0.001) {
      const rx = _saturnWorldPos.x - _sunWorldPos.x;
      const rz = _saturnWorldPos.z - _sunWorldPos.z;
      const rLen = Math.hypot(rx, rz) || 1;
      const radX = rx / rLen;
      const radZ = rz / rLen;
      // Tangent perpendicular to Sun-Saturn axis so Saturn is dramatically side-lit with visible ring shadow
      const tanX = -radZ;
      const tanZ = radX;

      // Vantage beside and slightly above Saturn's tilted ring plane, looking back across Saturn & rings
      const satCamX = _saturnWorldPos.x + tanX * 3.85 + radX * 2.15;
      const satCamY = _saturnWorldPos.y + 1.55;
      const satCamZ = _saturnWorldPos.z + tanZ * 3.85 + radZ * 2.15;

      // Frame Saturn slightly right-of-center so Contact headline & cards stay crisp on the left
      const satLookX = _saturnWorldPos.x - radX * 1.15 - tanX * 0.45;
      const satLookY = _saturnWorldPos.y - 0.15;
      const satLookZ = _saturnWorldPos.z - radZ * 1.15 - tanZ * 0.45;

      targetCamX = lerp(targetCamX, satCamX, saturnPassWeight);
      targetCamY = lerp(targetCamY, satCamY, saturnPassWeight);
      targetCamZ = lerp(targetCamZ, satCamZ, saturnPassWeight);
      targetLookX = lerp(targetLookX, satLookX, saturnPassWeight);
      targetLookY = lerp(targetLookY, satLookY, saturnPassWeight);
      targetLookZ = lerp(targetLookZ, satLookZ, saturnPassWeight);
    }

    const camLambda = 4.4;
    camera.position.x = dampScalar(camera.position.x, targetCamX + px * 0.6, camLambda, safeDt);
    camera.position.y = dampScalar(camera.position.y, targetCamY - py * 0.4, camLambda, safeDt);
    camera.position.z = dampScalar(camera.position.z, targetCamZ, camLambda, safeDt);

    _targetLookAt.set(targetLookX, targetLookY, targetLookZ);
    _currentLookAt.x = dampScalar(_currentLookAt.x, _targetLookAt.x, camLambda, safeDt);
    _currentLookAt.y = dampScalar(_currentLookAt.y, _targetLookAt.y, camLambda, safeDt);
    _currentLookAt.z = dampScalar(_currentLookAt.z, _targetLookAt.z, camLambda, safeDt);
    camera.lookAt(_currentLookAt);

    // Subtle deep-space starfield counter-drift
    if (starfieldRef.current) {
      starfieldRef.current.rotation.y = sim.orbitalTime * 0.004 + px * 0.02;
      starfieldRef.current.rotation.x = py * 0.015;
    }

    // Orbit line subtle luminance modulation
    sim.orbitOpacity = dampScalar(
      sim.orbitOpacity,
      kf.orbitLineOpacity + hoverPreset.orbitOpacityBoost,
      4.5,
      safeDt,
    );
    materials.orbitLine.opacity = sim.orbitOpacity;

    // 4. Update 400-fragment tumbling InstancedMesh asteroid belt
    const beltMesh = asteroidMeshRef.current;
    if (beltMesh) {
      const t = sim.orbitalTime;
      for (let i = 0; i < ASTEROID_COUNT; i++) {
        const a = asteroids[i];
        const theta = a.angle + t * a.speed;
        _dummy.position.set(Math.cos(theta) * a.radius, a.yOffset, Math.sin(theta) * a.radius);
        _dummy.rotation.set(a.rotX + t * a.spinX, a.rotY + t * a.spinY, a.rotZ);
        _dummy.scale.set(a.scaleX, a.scaleY, a.scaleZ);
        _dummy.updateMatrix();
        beltMesh.setMatrixAt(i, _dummy.matrix);
      }
      beltMesh.instanceMatrix.needsUpdate = true;
    }
  };

  // GPU continuous 60 FPS loop
  useFrame((_, delta) => {
    if (isSoftwareGl) return;
    stepScene(delta);
  });

  // Software-WebGL paced loop (afterDraw fenceSync so SwiftShader never stalls Playwright)
  useEffect(() => {
    if (!isSoftwareGl) return;
    let cancelled = false;
    let timerId = 0;

    // Snap initial Hero camera & offset immediately so first paint is exact
    const initialKf = interpolateSolarCamera(scrollProgressRef.current ?? 0);
    camera.position.set(initialKf.cameraPos.x, initialKf.cameraPos.y, initialKf.cameraPos.z);
    _currentLookAt.set(initialKf.lookAt.x, initialKf.lookAt.y, initialKf.lookAt.z);
    camera.lookAt(_currentLookAt);
    if (systemRootRef.current) {
      systemRootRef.current.position.set(
        initialKf.systemOffset.x,
        initialKf.systemOffset.y,
        initialKf.systemOffset.z,
      );
    }

    const afterDraw = (cb: () => void) => {
      const rawGl = gl.getContext() as WebGL2RenderingContext | null;
      if (!rawGl || typeof rawGl.fenceSync !== 'function') {
        timerId = window.setTimeout(cb, 110);
        return;
      }
      const sync = rawGl.fenceSync(rawGl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      rawGl.flush();
      const poll = () => {
        if (cancelled) {
          if (sync) rawGl.deleteSync(sync);
          return;
        }
        const status = sync ? rawGl.getSyncParameter(sync, rawGl.SYNC_STATUS) : rawGl.SIGNALED;
        if (status === rawGl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 8);
        } else {
          if (sync) rawGl.deleteSync(sync);
          timerId = window.setTimeout(cb, 110);
        }
      };
      timerId = window.setTimeout(poll, 8);
    };

    const tick = () => {
      if (cancelled) return;
      stepScene(0.08);
      invalidate();
      afterDraw(tick);
    };

    tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSoftwareGl, gl, camera, invalidate]);

  const planetMaterials = [
    materials.mercury,
    materials.venus,
    materials.earth,
    materials.mars,
    materials.saturn,
    materials.iceGiant,
  ];

  return (
    <>
      <color attach="background" args={['#06070A']} />

      {/* Ultra-low deep-space ambient floor so planetary night-sides stay in dramatic shadow */}
      <ambientLight intensity={0.14} color="#8FA2C2" />

      {/* 2,000-Star Multi-Layered Deep-Space Starfield */}
      <points ref={starfieldRef} geometry={geometries.starfield} material={materials.starfield} />

      {/* Heliocentric Solar System Assembly (positioned at x: 2.2 in Hero for editorial balance) */}
      <group ref={systemRootRef} position={[2.2, -0.15, 0]}>
        {/* Central Star (The Sun) + Animated GLSL Corona + Warm Central PointLight */}
        <mesh ref={sunMeshRef} geometry={geometries.sunSphere} material={materials.sunSurface} />
        <mesh geometry={geometries.coronaSphere} material={materials.sunCorona} />

        {/* Central Solar Light illuminating every planet's day-side with physical decay 1.5 */}
        <pointLight
          position={[0, 0, 0]}
          color="#FFF0D4"
          intensity={56}
          decay={1.5}
          distance={0}
        />
        {/* Warm golden-amber near-corona fill */}
        <pointLight
          position={[0, 0, 0]}
          color="#FFB700"
          intensity={3.5}
          decay={1.5}
          distance={24}
        />

        {/* 6 Crisp Hair-Thin Elliptical Orbit Lines */}
        {geometries.orbitLines.map((lineGeo, idx) => (
          <lineLoop key={PLANET_SPECS[idx].id} geometry={lineGeo} material={materials.orbitLine} />
        ))}

        {/* 400-Fragment InstancedMesh Asteroid Belt between Mars & Saturn */}
        <instancedMesh
          ref={asteroidMeshRef}
          args={[geometries.asteroidRock, materials.asteroid, ASTEROID_COUNT]}
          frustumCulled={false}
        />

        {/* 6 Distinct Procedural Orbiting Planets */}
        {PLANET_SPECS.map((spec, idx) => (
          <group
            key={spec.id}
            ref={(el) => {
              planetOrbitGroupRefs.current[idx] = el;
            }}
          >
            {/* Axial Tilt Container */}
            <group rotation={[0, 0, spec.axialTilt]}>
              <mesh
                ref={(el) => {
                  planetSpinMeshRefs.current[idx] = el;
                }}
                scale={spec.radius}
                geometry={geometries.unitSphere}
                material={planetMaterials[idx]}
              />

              {/* Earth Thin Atmospheric Fresnel Rim Glow */}
              {spec.id === 'earth' && (
                <mesh
                  scale={spec.radius * 1.055}
                  geometry={geometries.unitSphere}
                  material={materials.earthAtmosphere}
                />
              )}

              {/* Saturn Translucent Concentric Rings with Analytical Planet Shadow Casting */}
              {spec.id === 'saturn' && (
                <mesh
                  geometry={geometries.saturnRings}
                  material={materials.saturnRings}
                  renderOrder={2}
                />
              )}
            </group>

            {/* Earth's Orbiting Moon + Subtle Lunar Orbit Path */}
            {spec.id === 'earth' && (
              <>
                <lineLoop geometry={geometries.moonOrbitLine} material={materials.moonOrbitLine} />
                <group ref={moonPivotRef}>
                  <mesh
                    ref={moonMeshRef}
                    geometry={geometries.moonSphere}
                    material={materials.moon}
                  />
                </group>
              </>
            )}
          </group>
        ))}
      </group>
    </>
  );
}

export function SolarSystemCanvas({ hoveredProjectId, onStageChange }: SolarSystemCanvasProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const [stage, setStage] = useState<SectionStageId>('hero');
  const [webglLost, setWebglLost] = useState(false);

  const scrollProgressRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  const dragStateRef = useRef<DragOrbitState>({ rotX: 0, rotY: 0, velX: 0, velY: 0 });
  const isDraggingRef = useRef(false);
  const lastDragPosRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const updateScroll = () => {
      const y = window.scrollY;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollProgressRef.current = Math.min(1, Math.max(0, y / maxScroll));
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = (e.clientY / window.innerHeight) * 2 - 1;

      if (isDraggingRef.current) {
        const dx = e.clientX - lastDragPosRef.current.x;
        const dy = e.clientY - lastDragPosRef.current.y;
        lastDragPosRef.current = { x: e.clientX, y: e.clientY };
        dragStateRef.current.rotY += dx * 0.0045;
        dragStateRef.current.rotX = Math.max(
          -0.65,
          Math.min(0.65, dragStateRef.current.rotX + dy * 0.0038),
        );
        dragStateRef.current.velY = dx * 0.075;
        dragStateRef.current.velX = dy * 0.055;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('a, button, input, textarea, select')) return;
      isDraggingRef.current = true;
      lastDragPosRef.current = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = () => {
      isDraggingRef.current = false;
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });

    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleStageChange = (nextStage: SectionStageId) => {
    setStage(nextStage);
    onStageChange?.(nextStage);
  };

  if (webglLost) {
    return (
      <div
        data-testid="living-3d-canvas"
        data-stage={stage}
        data-hover-project={hoveredProjectId ?? 'none'}
        className="pointer-events-none fixed inset-0 z-0 bg-[#06070A]"
      />
    );
  }

  return (
    <div
      data-testid="living-3d-canvas"
      data-stage={stage}
      data-hover-project={hoveredProjectId ?? 'none'}
      className="pointer-events-none fixed inset-0 z-0 h-screen w-screen overflow-hidden bg-[#06070A]"
    >
      <Canvas
        frameloop={isSoftwareGl ? 'demand' : 'always'}
        dpr={isSoftwareGl ? 1 : [1, 1.5]}
        camera={{ position: [0.0, 3.5, 11.0], fov: 42, near: 0.1, far: 160 }}
        gl={{
          antialias: !isSoftwareGl,
          alpha: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setWebglLost(true);
          });
        }}
      >
        <SolarSystemRig
          hoveredProjectId={hoveredProjectId}
          isSoftwareGl={isSoftwareGl}
          scrollProgressRef={scrollProgressRef}
          pointerRef={pointerRef}
          dragStateRef={dragStateRef}
          isDraggingRef={isDraggingRef}
          onStageChange={handleStageChange}
        />
      </Canvas>

      {/* Subtle left-edge readability scrim keeping the Hero headline crisp against deep space */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(6,7,10,0.72)_0%,rgba(6,7,10,0.22)_46%,rgba(6,7,10,0.0)_100%)]"
      />
    </div>
  );
}
