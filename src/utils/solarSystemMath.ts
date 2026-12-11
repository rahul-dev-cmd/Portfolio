import {
  type SectionStageId,
  type Vec3Tuple,
  clamp,
  lerp,
  smoothstep,
} from './sceneChoreography';

export type PlanetId = 'mercury' | 'venus' | 'earth' | 'mars' | 'saturn' | 'ice-giant';

export interface PlanetOrbitSpec {
  id: PlanetId;
  name: string;
  semiMajorAxis: number;
  eccentricity: number;
  inclination: number; // radians
  radius: number;
  axialTilt: number; // radians
  orbitalSpeed: number; // rad/s (Keplerian: inner faster than outer)
  rotationSpeed: number; // rad/s
  initialPhase: number; // radians
}

export interface SolarCameraKeyframe {
  scroll: number;
  cameraPos: Vec3Tuple;
  lookAt: Vec3Tuple;
  systemOffset: Vec3Tuple;
  orbitLineOpacity: number;
}

export interface SolarHoverPreset {
  timeScale: number;
  coronaBoost: number;
  orbitOpacityBoost: number;
}

export const ASTEROID_COUNT = 400;
export const STAR_COUNT = 2000;

/**
 * Six procedural planets following Keplerian orbital velocity ordering
 * (inner planets revolve substantially faster than outer planets).
 */
export const PLANET_SPECS: PlanetOrbitSpec[] = [
  {
    id: 'mercury',
    name: 'Mercury',
    semiMajorAxis: 2.35,
    eccentricity: 0.08,
    inclination: 0.085,
    radius: 0.22,
    axialTilt: 0.035,
    orbitalSpeed: 0.68,
    rotationSpeed: 0.24,
    initialPhase: 3.95,
  },
  {
    id: 'venus',
    name: 'Venus',
    semiMajorAxis: 3.45,
    eccentricity: 0.02,
    inclination: -0.05,
    radius: 0.36,
    axialTilt: 3.09,
    orbitalSpeed: 0.44,
    rotationSpeed: -0.14,
    initialPhase: 5.25,
  },
  {
    id: 'earth',
    name: 'Earth',
    semiMajorAxis: 4.85,
    eccentricity: 0.025,
    inclination: 0.03,
    radius: 0.43,
    axialTilt: 0.409, // 23.4 deg
    orbitalSpeed: 0.31,
    rotationSpeed: 0.85,
    initialPhase: 0.28,
  },
  {
    id: 'mars',
    name: 'Mars',
    semiMajorAxis: 6.2,
    eccentricity: 0.06,
    inclination: -0.065,
    radius: 0.3,
    axialTilt: 0.44, // 25.2 deg
    orbitalSpeed: 0.22,
    rotationSpeed: 0.78,
    initialPhase: 2.42,
  },
  {
    id: 'saturn',
    name: 'Saturn',
    semiMajorAxis: 8.75,
    eccentricity: 0.04,
    inclination: 0.048,
    radius: 0.82,
    axialTilt: (26.7 * Math.PI) / 180, // 26.7 deg exact tilt
    orbitalSpeed: 0.125,
    rotationSpeed: 1.15,
    initialPhase: 5.72,
  },
  {
    id: 'ice-giant',
    name: 'Ice Giant',
    semiMajorAxis: 11.45,
    eccentricity: 0.03,
    inclination: -0.075,
    radius: 0.6,
    axialTilt: 0.51,
    orbitalSpeed: 0.078,
    rotationSpeed: 0.9,
    initialPhase: 3.92,
  },
];

export const EARTH_MOON_SPEC = {
  orbitRadius: 0.86,
  radius: 0.115,
  orbitalSpeed: 1.75,
  inclination: 0.11,
} as const;

export const ASTEROID_BELT_BOUNDS = {
  innerRadius: 6.95,
  outerRadius: 7.75,
  verticalSpread: 0.34,
} as const;

/**
 * Computes elliptical 3D orbital coordinates on an inclined Keplerian plane.
 * Used identically by both the planet transforms and elliptical orbit path geometry.
 */
export function computeOrbitalPosition(
  semiMajorAxis: number,
  angle: number,
  inclination: number,
  eccentricity = 0,
): Vec3Tuple {
  const b = semiMajorAxis * Math.sqrt(Math.max(0.1, 1 - eccentricity * eccentricity));
  const c = semiMajorAxis * eccentricity;
  const localX = Math.cos(angle) * semiMajorAxis - c;
  const localZ = Math.sin(angle) * b;
  const y = localZ * Math.sin(inclination);
  const z = localZ * Math.cos(inclination);
  return { x: localX, y, z };
}

/**
 * Scroll-driven astronomical camera choreography:
 * 0.00 (Hero): Dramatic angled ecliptic view ([0, 3.5, 11]) with system shifted right (x: 2.2).
 * 0.34 (Work): Sweeping angled mid-elevation orbit framing the project index.
 * 0.68 (Stack & Log): Sweeping top-down observatory flyby highlighting concentric orbital paths & asteroid belt.
 * 1.00 (Contact): Cinematic close pass near the tilted ringed gas giant looking across the solar system.
 */
export const SOLAR_CAMERA_KEYFRAMES: SolarCameraKeyframe[] = [
  {
    scroll: 0.0,
    cameraPos: { x: 0.0, y: 3.5, z: 11.0 },
    lookAt: { x: 0.55, y: -0.1, z: 0.0 },
    systemOffset: { x: 2.2, y: -0.15, z: 0.0 },
    orbitLineOpacity: 0.12,
  },
  {
    scroll: 0.34,
    cameraPos: { x: -1.6, y: 5.4, z: 12.6 },
    lookAt: { x: 1.4, y: -0.15, z: -0.2 },
    systemOffset: { x: 2.35, y: 0.0, z: 0.0 },
    orbitLineOpacity: 0.15,
  },
  {
    scroll: 0.68,
    cameraPos: { x: 1.6, y: 13.8, z: 5.4 },
    lookAt: { x: 1.2, y: 0.0, z: 0.2 },
    systemOffset: { x: 1.2, y: 0.0, z: 0.0 },
    orbitLineOpacity: 0.2,
  },
  {
    scroll: 1.0,
    cameraPos: { x: 6.2, y: 2.35, z: 7.4 },
    lookAt: { x: 1.8, y: 0.0, z: -0.35 },
    systemOffset: { x: 0.5, y: 0.1, z: 0.0 },
    orbitLineOpacity: 0.14,
  },
];

function lerpVec3(a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

export function interpolateSolarCamera(scrollProgress: number): SolarCameraKeyframe {
  const s = clamp(scrollProgress, 0, 1);

  for (let i = 0; i < SOLAR_CAMERA_KEYFRAMES.length - 1; i++) {
    const a = SOLAR_CAMERA_KEYFRAMES[i];
    const b = SOLAR_CAMERA_KEYFRAMES[i + 1];
    if (s >= a.scroll && s <= b.scroll) {
      const span = Math.max(0.0001, b.scroll - a.scroll);
      const t = smoothstep((s - a.scroll) / span);
      return {
        scroll: s,
        cameraPos: lerpVec3(a.cameraPos, b.cameraPos, t),
        lookAt: lerpVec3(a.lookAt, b.lookAt, t),
        systemOffset: lerpVec3(a.systemOffset, b.systemOffset, t),
        orbitLineOpacity: lerp(a.orbitLineOpacity, b.orbitLineOpacity, t),
      };
    }
  }

  return SOLAR_CAMERA_KEYFRAMES[SOLAR_CAMERA_KEYFRAMES.length - 1];
}

export function solarScrollToStage(scrollProgress: number): SectionStageId {
  const s = clamp(scrollProgress, 0, 1);
  if (s < 0.22) return 'hero';
  if (s < 0.54) return 'work';
  if (s < 0.74) return 'stack';
  if (s < 0.89) return 'log';
  return 'contact';
}

const DEFAULT_SOLAR_HOVER: SolarHoverPreset = {
  timeScale: 1.0,
  coronaBoost: 0.0,
  orbitOpacityBoost: 0.0,
};

const PROJECT_SOLAR_HOVER: Record<string, SolarHoverPreset> = {
  'roast-my-pitch': { timeScale: 2.6, coronaBoost: 0.45, orbitOpacityBoost: 0.08 },
  'autostream-agent': { timeScale: 2.1, coronaBoost: 0.3, orbitOpacityBoost: 0.07 },
  'learnlens-ai': { timeScale: 2.4, coronaBoost: 0.38, orbitOpacityBoost: 0.09 },
  forge: { timeScale: 2.9, coronaBoost: 0.52, orbitOpacityBoost: 0.1 },
};

export function getSolarHoverPreset(projectId: string | null): SolarHoverPreset {
  if (!projectId) return DEFAULT_SOLAR_HOVER;
  return PROJECT_SOLAR_HOVER[projectId] ?? DEFAULT_SOLAR_HOVER;
}
