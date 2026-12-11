import type { SystemId } from '../../data/data';

export type RealPlanetArchetype =
  | 'earth'
  | 'mercury'
  | 'venus'
  | 'moon'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

export interface ProjectPhysicsSpec {
  archetype: RealPlanetArchetype;
  /** Semi-major axis in world units (wide astronomical spacing) */
  semiMajorAxis: number;
  /** Keplerian eccentricity (0.02 to 0.20) */
  eccentricity: number;
  /** Orbital inclination (radians) */
  inclination: number;
  /** Longitude of ascending node (radians) */
  ascendingNode: number;
  /** Initial mean anomaly (radians) */
  initialMeanAnomaly: number;
  /** Real-ish size contrast: rocky small (0.44-0.66), Earth mid (0.86-0.92), ice giants (1.32-1.46), gas giants (1.82-2.05) */
  radius: number;
  /** Axial obliquity in radians */
  axialTilt: number;
  /** Realistic slow self-rotation speed (rad/s, negative = retrograde like Venus) */
  rotationSpeed: number;
  /** Subtle color grading tint so every project planet has a distinct photoreal look */
  colorTint: string;
  /** Atmospheric scattering rim color (Earth-type & gas/ice giants) */
  atmosphereColor?: string;
  roughness: number;
  metalness: number;
  hasRings?: boolean;
  ringInnerRatio?: number;
  ringOuterRatio?: number;
  ringTint?: string;
  hasClouds?: boolean;
  hasNightLights?: boolean;
}

export interface MoonPhysicsSpec {
  textureKey: 'mercury' | 'mars' | 'moon';
  semiMajorAxis: number;
  eccentricity: number;
  inclination: number;
  ascendingNode: number;
  initialMeanAnomaly: number;
  radius: number;
  colorTint: string;
  roughness: number;
}

/**
 * Vast galactic system centers & initial far-out camera framing so each system feels expansive.
 * Keeps src/data/data.js untouched while upgrading spatial scale and depth.
 */
export const GALAXY_WORLD_SYSTEMS: Record<
  SystemId,
  {
    center: [number, number, number];
    overviewCamera: [number, number, number];
    overviewTarget: [number, number, number];
  }
> = {
  projects: {
    center: [0, 0, 0],
    overviewCamera: [0, 26, 68],
    overviewTarget: [0, 0, 0],
  },
  skills: {
    center: [112, 18, -78],
    overviewCamera: [112, 23, -52],
    overviewTarget: [112, 18, -78],
  },
  about: {
    center: [-102, -14, -70],
    overviewCamera: [-102, -4, -42],
    overviewTarget: [-102, -14, -70],
  },
  contact: {
    center: [10, 34, -124],
    overviewCamera: [15.5, 36.2, -115.5],
    overviewTarget: [10, 34, -124],
  },
};

export const SYSTEM_CENTERS_MAP: Record<SystemId, [number, number, number]> = {
  projects: GALAXY_WORLD_SYSTEMS.projects.center,
  skills: GALAXY_WORLD_SYSTEMS.skills.center,
  about: GALAXY_WORLD_SYSTEMS.about.center,
  contact: GALAXY_WORLD_SYSTEMS.contact.center,
};

/**
 * Real-planet PBR physics & visual mapping for all 11 project planets from data.js.
 * Zero procedural noise planet shaders — every body uses real NASA / Solar System Scope maps.
 */
export const PROJECT_PHYSICS_MAP: Record<string, ProjectPhysicsSpec> = {
  forge: {
    archetype: 'mercury',
    semiMajorAxis: 7.4,
    eccentricity: 0.18,
    inclination: 0.11,
    ascendingNode: 0.35,
    initialMeanAnomaly: 2.35,
    radius: 0.48,
    axialTilt: (2.1 * Math.PI) / 180,
    rotationSpeed: 0.08,
    colorTint: '#c9a38c',
    roughness: 0.92,
    metalness: 0.06,
  },
  aviaplan: {
    archetype: 'earth',
    semiMajorAxis: 11.4,
    eccentricity: 0.03,
    inclination: 0.04,
    ascendingNode: 1.0,
    initialMeanAnomaly: 5.35,
    radius: 0.92,
    axialTilt: (23.4 * Math.PI) / 180,
    rotationSpeed: 0.14,
    colorTint: '#ffffff',
    atmosphereColor: '#4fa3ff',
    roughness: 0.84,
    metalness: 0.04,
    hasClouds: true,
    hasNightLights: true,
  },
  roastmypitch: {
    archetype: 'venus',
    semiMajorAxis: 15.0,
    eccentricity: 0.05,
    inclination: -0.07,
    ascendingNode: 2.1,
    initialMeanAnomaly: 2.3,
    radius: 0.72,
    axialTilt: (177.3 * Math.PI) / 180,
    rotationSpeed: -0.05,
    colorTint: '#f2cfa0',
    atmosphereColor: '#e0a96d',
    roughness: 0.76,
    metalness: 0.02,
  },
  interviewai: {
    archetype: 'moon',
    semiMajorAxis: 18.8,
    eccentricity: 0.13,
    inclination: 0.09,
    ascendingNode: 3.1,
    initialMeanAnomaly: 3.85,
    radius: 0.52,
    axialTilt: (6.7 * Math.PI) / 180,
    rotationSpeed: 0.09,
    colorTint: '#d0d7e3',
    roughness: 0.94,
    metalness: 0.04,
  },
  hisaab: {
    archetype: 'mars',
    semiMajorAxis: 22.8,
    eccentricity: 0.09,
    inclination: -0.05,
    ascendingNode: 0.75,
    initialMeanAnomaly: 1.55,
    radius: 0.62,
    axialTilt: (25.2 * Math.PI) / 180,
    rotationSpeed: 0.13,
    colorTint: '#e3bca6',
    atmosphereColor: '#c97b59',
    roughness: 0.9,
    metalness: 0.03,
  },
  laya: {
    archetype: 'uranus',
    semiMajorAxis: 28.2,
    eccentricity: 0.06,
    inclination: 0.08,
    ascendingNode: 4.1,
    initialMeanAnomaly: 4.9,
    radius: 1.34,
    axialTilt: (97.8 * Math.PI) / 180,
    rotationSpeed: -0.18,
    colorTint: '#cde6f0',
    atmosphereColor: '#7dd3fc',
    roughness: 0.66,
    metalness: 0.02,
    hasRings: true,
    ringInnerRatio: 1.38,
    ringOuterRatio: 1.72,
    ringTint: '#a5c4d4',
  },
  'resq-mesh': {
    archetype: 'mars',
    semiMajorAxis: 33.4,
    eccentricity: 0.17,
    inclination: -0.12,
    ascendingNode: 2.65,
    initialMeanAnomaly: 0.45,
    radius: 0.56,
    axialTilt: (19.5 * Math.PI) / 180,
    rotationSpeed: 0.11,
    colorTint: '#b8765c',
    roughness: 0.92,
    metalness: 0.05,
  },
  // Gaussian Asteroid Belt occupies ~36.8 - 41.2 cleanly between RESQ-MESH and FasalSetu
  fasalsetu: {
    archetype: 'earth',
    semiMajorAxis: 44.2,
    eccentricity: 0.04,
    inclination: 0.05,
    ascendingNode: 5.0,
    initialMeanAnomaly: 3.15,
    radius: 0.94,
    axialTilt: (21.2 * Math.PI) / 180,
    rotationSpeed: 0.13,
    colorTint: '#dcf2e2',
    atmosphereColor: '#52b89a',
    roughness: 0.82,
    metalness: 0.04,
    hasClouds: true,
    hasNightLights: true,
  },
  ghostship: {
    archetype: 'neptune',
    semiMajorAxis: 50.6,
    eccentricity: 0.05,
    inclination: -0.06,
    ascendingNode: 1.65,
    initialMeanAnomaly: 5.95,
    radius: 1.48,
    axialTilt: (28.3 * Math.PI) / 180,
    rotationSpeed: 0.2,
    colorTint: '#9ec0f5',
    atmosphereColor: '#3b82f6',
    roughness: 0.62,
    metalness: 0.03,
  },
  jalrakshak: {
    archetype: 'jupiter',
    semiMajorAxis: 52.5,
    eccentricity: 0.07,
    inclination: 0.04,
    ascendingNode: 3.4,
    initialMeanAnomaly: 1.35,
    radius: 2.18,
    axialTilt: (3.1 * Math.PI) / 180,
    rotationSpeed: 0.26,
    colorTint: '#f2e8dc',
    atmosphereColor: '#d9b58f',
    roughness: 0.72,
    metalness: 0.02,
  },
  sara: {
    archetype: 'saturn',
    semiMajorAxis: 61.5,
    eccentricity: 0.08,
    inclination: 0.07,
    ascendingNode: 0.25,
    initialMeanAnomaly: 5.55,
    radius: 1.92,
    axialTilt: (26.7 * Math.PI) / 180,
    rotationSpeed: 0.23,
    colorTint: '#f5ebd6',
    atmosphereColor: '#d8be8f',
    roughness: 0.74,
    metalness: 0.02,
    hasRings: true,
    ringInnerRatio: 1.24,
    ringOuterRatio: 2.36,
    ringTint: '#f0e2c8',
  },
};

export const ASTEROID_BELT_CONFIG = {
  meanRadius: 38.8,
  radialStdDev: 1.15,
  verticalStdDev: 0.42,
} as const;

/**
 * 5 Tidally-locked real-texture moons orbiting the central About Me Earth planet.
 */
export const HOBBY_MOON_PHYSICS: Record<string, MoonPhysicsSpec> = {
  guitar: {
    textureKey: 'mercury',
    semiMajorAxis: 5.4,
    eccentricity: 0.06,
    inclination: 0.14,
    ascendingNode: 0.3,
    initialMeanAnomaly: 0.5,
    radius: 0.36,
    colorTint: '#d8b482',
    roughness: 0.9,
  },
  singing: {
    textureKey: 'mars',
    semiMajorAxis: 7.5,
    eccentricity: 0.09,
    inclination: -0.18,
    ascendingNode: 1.4,
    initialMeanAnomaly: 2.0,
    radius: 0.33,
    colorTint: '#cfa096',
    roughness: 0.91,
  },
  stargazing: {
    textureKey: 'moon',
    semiMajorAxis: 9.8,
    eccentricity: 0.05,
    inclination: 0.22,
    ascendingNode: 2.6,
    initialMeanAnomaly: 3.4,
    radius: 0.44,
    colorTint: '#b4c2d8',
    roughness: 0.93,
  },
  fitness: {
    textureKey: 'mercury',
    semiMajorAxis: 12.2,
    eccentricity: 0.14,
    inclination: -0.11,
    ascendingNode: 3.9,
    initialMeanAnomaly: 4.8,
    radius: 0.35,
    colorTint: '#8e8682',
    roughness: 0.95,
  },
  'model-un': {
    textureKey: 'moon',
    semiMajorAxis: 14.8,
    eccentricity: 0.07,
    inclination: 0.15,
    ascendingNode: 5.1,
    initialMeanAnomaly: 5.9,
    radius: 0.4,
    colorTint: '#d6e3ee',
    roughness: 0.88,
  },
};
