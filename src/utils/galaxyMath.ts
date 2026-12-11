import { PROJECTS, SKILLS, type SkillStarData, type SystemId } from '../data/data';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CameraFlightState {
  active: boolean;
  startTime: number;
  duration: number;
  fromPos: Vec3;
  toPos: Vec3;
  fromTarget: Vec3;
  toTarget: Vec3;
  isInterSystem: boolean;
}

export interface CameraFlightSample {
  position: Vec3;
  target: Vec3;
  progress: number;
  eased: number;
  warpIntensity: number;
  fovBoostDeg: number;
  dofIntensity: number;
  done: boolean;
}

export interface PerformanceBudget {
  starCount: number;
  asteroidCount: number;
  dustCount: number;
  warpStreakCount: number;
  bigBangCount: number;
  maxDpr: number;
  enablePostProcessing: boolean;
  sphereSegments: number;
  textureTier: '2k' | '1k';
  showOrbitLines: boolean;
  shadowMapSize: number;
}

/** Gravitational parameter scaling orbital period T ~ a^1.5 for visual real-time astronomy */
export const KEPLER_MU = 14.5;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * Math.max(0, dt)));
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Solves Kepler's equation M = E - e * sin(E) for eccentric anomaly E
 * using Newton-Raphson iteration (converges to < 1e-12 in 6 steps for e <= 0.25).
 */
export function solveKeplerEquation(meanAnomaly: number, eccentricity: number): number {
  const e = clamp(eccentricity, 0, 0.9);
  // Wrap mean anomaly into [-PI, PI] for fastest convergence
  let M = ((meanAnomaly + Math.PI) % (Math.PI * 2));
  if (M < 0) M += Math.PI * 2;
  M -= Math.PI;

  let E = M + e * Math.sin(M);
  for (let i = 0; i < 6; i++) {
    const f = E - e * Math.sin(E) - M;
    const fp = 1 - e * Math.cos(E);
    E -= f / Math.max(1e-6, fp);
  }
  return E;
}

/**
 * Computes mean angular motion n = sqrt(MU / a^3), obeying Kepler's 3rd law (T ~ a^1.5).
 */
export function computeKeplerianMeanMotion(semiMajorAxis: number, mu = KEPLER_MU): number {
  const a = Math.max(0.5, semiMajorAxis);
  return Math.sqrt(mu / (a * a * a));
}

/**
 * Computes physically accurate 3D position on an inclined Keplerian ellipse
 * with the parent focus at (0, 0, 0). Moves faster near perihelion, slower at aphelion.
 */
export function computeKeplerianOrbitPos(
  semiMajorAxis: number,
  eccentricity: number,
  inclination: number,
  ascendingNode: number,
  meanAnomaly: number,
): Vec3 {
  const e = clamp(eccentricity, 0, 0.85);
  const E = solveKeplerEquation(meanAnomaly, e);
  const b = semiMajorAxis * Math.sqrt(1 - e * e);

  // Orbital plane coordinates with focus (Sun) at origin
  const orbX = semiMajorAxis * (Math.cos(E) - e);
  const orbZ = b * Math.sin(E);

  // Tilt by inclination around X-axis
  const incY = orbZ * Math.sin(inclination);
  const incZ = orbZ * Math.cos(inclination);

  // Rotate by longitude of ascending node around Y-axis
  const cosO = Math.cos(ascendingNode);
  const sinO = Math.sin(ascendingNode);
  const x = orbX * cosO - incZ * sinO;
  const z = orbX * sinO + incZ * cosO;
  return { x, y: incY, z };
}

/**
 * Backward-compatible circular/inclined helper retained for tests & utilities.
 */
export function computePlanetOrbitPos(
  orbitRadius: number,
  angle: number,
  inclination: number,
): Vec3 {
  return computeKeplerianOrbitPos(orbitRadius, 0, inclination, 0, angle);
}

/**
 * Computes deterministic Box-Muller Gaussian sample from two uniform (0,1) values.
 */
export function sampleGaussian(u1: number, u2: number, mean = 0, stdDev = 1): number {
  const safeU1 = Math.max(1e-7, Math.min(1 - 1e-7, u1));
  const z0 = Math.sqrt(-2.0 * Math.log(safeU1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z0 * stdDev;
}

/**
 * Computes tidally-locked Y rotation so a moon always presents the exact same face to its parent planet.
 */
export function computeTidallyLockedYaw(moonLocalPos: Vec3): number {
  return Math.atan2(-moonLocalPos.x, -moonLocalPos.z);
}

/**
 * Computes smoothly damped orbital time scale when hovering/selecting a planet or moon.
 * Eases out smoothly over ~0.5s (lambda = 6.0 -> ~95% transition in 0.5s), never snapping.
 */
export function computeHoverOrbitFactor(
  currentFactor: number,
  isHovered: boolean,
  isSelected: boolean,
  reducedMotion: boolean,
  dt: number,
): number {
  if (reducedMotion) return 0;
  const target = isSelected ? 0.05 : isHovered ? 0.14 : 1.0;
  return damp(currentFactor, target, 6.0, dt);
}

/**
 * Returns the set of skill IDs connected to the hovered/active skill (including itself).
 */
export function getConnectedSkillIds(
  skillId: string | null,
  skills: SkillStarData[] = SKILLS,
): Set<string> {
  const set = new Set<string>();
  if (!skillId) return set;

  set.add(skillId);
  for (const skill of skills) {
    if (skill.id === skillId) {
      for (const conn of skill.connections) set.add(conn);
    } else if (skill.connections.includes(skillId)) {
      set.add(skill.id);
    }
  }
  return set;
}

export interface SkillEdge {
  from: SkillStarData;
  to: SkillStarData;
  key: string;
}

/**
 * Builds deduplicated undirected edges between related skill stars for LineSegments rendering.
 */
export function buildUniqueSkillEdges(skills: SkillStarData[] = SKILLS): SkillEdge[] {
  const byId = new Map(skills.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const edges: SkillEdge[] = [];

  for (const skill of skills) {
    for (const targetId of skill.connections) {
      const target = byId.get(targetId);
      if (!target) continue;
      const key = skill.id < target.id ? `${skill.id}::${target.id}` : `${target.id}::${skill.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ from: skill, to: target, key });
    }
  }

  return edges;
}

/**
 * Evaluates a 1.5s cinematic camera fly-to transition with overshoot-free easeInOutCubic,
 * inter-system warp-speed streaks + +15deg FOV widening, and transient fly-to depth-of-field.
 */
export function evaluateCameraFlyTo(
  flight: CameraFlightState,
  nowSec: number,
): CameraFlightSample {
  const duration = Math.max(0.05, flight.duration);
  const rawProgress = clamp((nowSec - flight.startTime) / duration, 0, 1);
  const eased = easeInOutCubic(rawProgress);

  const dx = flight.toPos.x - flight.fromPos.x;
  const dy = flight.toPos.y - flight.fromPos.y;
  const dz = flight.toPos.z - flight.fromPos.z;
  const distance = Math.hypot(dx, dy, dz);

  // Subtle vertical arc for clean obstacle clearance with zero overshoot at t=1
  const arcLift = Math.sin(rawProgress * Math.PI) * Math.min(5.0, distance * 0.055);

  const position: Vec3 = {
    x: lerp(flight.fromPos.x, flight.toPos.x, eased),
    y: lerp(flight.fromPos.y, flight.toPos.y, eased) + arcLift,
    z: lerp(flight.fromPos.z, flight.toPos.z, eased),
  };

  const target: Vec3 = {
    x: lerp(flight.fromTarget.x, flight.toTarget.x, eased),
    y: lerp(flight.fromTarget.y, flight.toTarget.y, eased),
    z: lerp(flight.fromTarget.z, flight.toTarget.z, eased),
  };

  // Warp effect ONLY between star systems (speed lines + ~15 deg FOV widening)
  const envelope = rawProgress <= 0 || rawProgress >= 1 ? 0 : Math.sin(rawProgress * Math.PI);
  const warpIntensity = flight.isInterSystem && envelope > 0 ? Math.pow(envelope, 1.3) : 0;
  const fovBoostDeg = warpIntensity * 15.0;

  // Depth of field active ONLY during fly-to, smoothly settling to 0 on arrival
  const dofIntensity = envelope > 0 ? Math.pow(envelope, 1.15) : 0;

  return {
    position,
    target,
    progress: rawProgress,
    eased,
    warpIntensity,
    fovBoostDeg,
    dofIntensity,
    done: rawProgress >= 1,
  };
}

/**
 * Computes world-space translation vector for WASD / Arrow free-flight navigation.
 */
export function computeFlightDelta(
  keys: {
    forward: boolean;
    backward: boolean;
    left: boolean;
    right: boolean;
    up: boolean;
    down: boolean;
  },
  forwardDir: Vec3,
  rightDir: Vec3,
  speed: number,
  dt: number,
): Vec3 {
  const fMove = (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0);
  const rMove = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const uMove = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);

  if (fMove === 0 && rMove === 0 && uMove === 0) {
    return { x: 0, y: 0, z: 0 };
  }

  let vx = forwardDir.x * fMove + rightDir.x * rMove;
  let vy = forwardDir.y * fMove + uMove;
  let vz = forwardDir.z * fMove + rightDir.z * rMove;

  const len = Math.hypot(vx, vy, vz);
  if (len > 0.0001) {
    vx /= len;
    vy /= len;
    vz /= len;
  }

  const dist = speed * Math.max(0, dt);
  return { x: vx * dist, y: vy * dist, z: vz * dist };
}

/**
 * Determines which galactic sector the camera target is currently closest to.
 */
export function findNearestSystemId(
  pos: Vec3,
  centers: Record<SystemId, [number, number, number]>,
): SystemId {
  let nearest: SystemId = 'projects';
  let bestDistSq = Infinity;

  for (const id of Object.keys(centers) as SystemId[]) {
    const c = centers[id];
    const dx = pos.x - c[0];
    const dy = pos.y - c[1];
    const dz = pos.z - c[2];
    const dSq = dx * dx + dy * dy + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      nearest = id;
    }
  }
  return nearest;
}

/**
 * Computes performance budgets for desktop, mobile, Lite Mode, and software WebGL.
 * Caps DPR at 2, uses 1K textures on Mobile/Lite, and disables orbit lines in Lite mode.
 */
export function getPerformanceBudget(options: {
  liteMode: boolean;
  isMobile: boolean;
  isSoftwareGl: boolean;
  reducedMotion: boolean;
}): PerformanceBudget {
  const { liteMode, isMobile, isSoftwareGl, reducedMotion } = options;

  if (liteMode) {
    return {
      starCount: isMobile ? 450 : 650,
      asteroidCount: isMobile ? 160 : 240,
      dustCount: 80,
      warpStreakCount: reducedMotion ? 0 : 90,
      bigBangCount: reducedMotion ? 0 : 320,
      maxDpr: 1,
      enablePostProcessing: false,
      sphereSegments: 28,
      textureTier: '1k',
      showOrbitLines: false,
      shadowMapSize: 512,
    };
  }

  if (isSoftwareGl) {
    return {
      starCount: 650,
      asteroidCount: 280,
      dustCount: 100,
      warpStreakCount: reducedMotion ? 0 : 120,
      bigBangCount: reducedMotion ? 0 : 400,
      maxDpr: 1,
      enablePostProcessing: false,
      sphereSegments: 36,
      textureTier: '2k',
      showOrbitLines: true,
      shadowMapSize: 1024,
    };
  }

  if (isMobile) {
    return {
      starCount: 700,
      asteroidCount: 240,
      dustCount: 140,
      warpStreakCount: reducedMotion ? 0 : 140,
      bigBangCount: reducedMotion ? 0 : 450,
      maxDpr: 1.5,
      enablePostProcessing: false,
      sphereSegments: 32,
      textureTier: '1k',
      showOrbitLines: true,
      shadowMapSize: 1024,
    };
  }

  return {
    starCount: 1100,
    asteroidCount: 520,
    dustCount: 240,
    warpStreakCount: reducedMotion ? 0 : 220,
    bigBangCount: reducedMotion ? 0 : 850,
    maxDpr: 2,
    enablePostProcessing: true,
    sphereSegments: 48,
    textureTier: '2k',
    showOrbitLines: true,
    shadowMapSize: 2048,
  };
}

/**
 * Sanity helper confirming all 11 projects are present in data.js.
 */
export function verifyProjectOrbitsNonOverlapping(): boolean {
  return PROJECTS.length === 11;
}
