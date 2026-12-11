export type SectionStageId = 'hero' | 'work' | 'stack' | 'log' | 'contact';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface CameraKeyframe {
  scroll: number;
  cameraPos: Vec3Tuple;
  lookAt: Vec3Tuple;
  sculpturePos: Vec3Tuple;
  sculptureScale: number;
  wireframeOpacity: number;
  gridOpacity: number;
}

export interface ProjectShaderPreset {
  waveSpeed: number;
  waveAmp: number;
  waveFreq: number;
  rimIntensity: number;
  ringSpinBoost: number;
}

export interface DragOrbitState {
  rotX: number;
  rotY: number;
  velX: number;
  velY: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

export function dampScalar(current: number, target: number, lambda: number, dt: number): number {
  const safeDt = clamp(dt, 0, 0.1);
  return current + (target - current) * (1 - Math.exp(-lambda * safeDt));
}

/**
 * Scroll-driven 4-stage camera choreography:
 * 0.00 (Hero): Close-up dramatic hero angle of the rippling liquid-metal sculpture.
 * 0.34 (Work): Pulls back and shifts right so the 3D form frames the project list.
 * 0.68 (Stack & Log): Orbits into an isometric wireframe & spatial coordinate grid view.
 * 1.00 (Contact): Smooth zoom-out with balanced ambient framing.
 */
export const CAMERA_KEYFRAMES: CameraKeyframe[] = [
  {
    scroll: 0.0,
    cameraPos: { x: 0.2, y: 0.14, z: 5.85 },
    lookAt: { x: -0.62, y: 0.0, z: 0.0 },
    sculpturePos: { x: 1.25, y: 0.04, z: 0.0 },
    sculptureScale: 1.04,
    wireframeOpacity: 0.28,
    gridOpacity: 0.16,
  },
  {
    scroll: 0.34,
    cameraPos: { x: -0.9, y: 0.32, z: 6.35 },
    lookAt: { x: 0.45, y: -0.05, z: 0.0 },
    sculpturePos: { x: 2.05, y: 0.08, z: -0.45 },
    sculptureScale: 0.96,
    wireframeOpacity: 0.42,
    gridOpacity: 0.26,
  },
  {
    scroll: 0.68,
    cameraPos: { x: 3.35, y: 3.2, z: 5.15 },
    lookAt: { x: 0.05, y: -0.15, z: 0.0 },
    sculpturePos: { x: 0.45, y: -0.1, z: -0.35 },
    sculptureScale: 0.86,
    wireframeOpacity: 0.78,
    gridOpacity: 0.62,
  },
  {
    scroll: 1.0,
    cameraPos: { x: 0.0, y: 0.42, z: 7.55 },
    lookAt: { x: 0.0, y: 0.0, z: 0.0 },
    sculpturePos: { x: 0.0, y: 0.12, z: -0.75 },
    sculptureScale: 0.94,
    wireframeOpacity: 0.46,
    gridOpacity: 0.3,
  },
];

function lerpVec3(a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

/**
 * Smoothly interpolates the 3D camera pose, sculpture placement, and wireframe/grid presence
 * along normalized page scroll progress [0..1].
 */
export function interpolateCameraChoreography(scrollProgress: number): CameraKeyframe {
  const s = clamp(scrollProgress, 0, 1);

  for (let i = 0; i < CAMERA_KEYFRAMES.length - 1; i++) {
    const a = CAMERA_KEYFRAMES[i];
    const b = CAMERA_KEYFRAMES[i + 1];
    if (s >= a.scroll && s <= b.scroll) {
      const span = Math.max(0.0001, b.scroll - a.scroll);
      const localT = smoothstep((s - a.scroll) / span);
      return {
        scroll: s,
        cameraPos: lerpVec3(a.cameraPos, b.cameraPos, localT),
        lookAt: lerpVec3(a.lookAt, b.lookAt, localT),
        sculpturePos: lerpVec3(a.sculpturePos, b.sculpturePos, localT),
        sculptureScale: lerp(a.sculptureScale, b.sculptureScale, localT),
        wireframeOpacity: lerp(a.wireframeOpacity, b.wireframeOpacity, localT),
        gridOpacity: lerp(a.gridOpacity, b.gridOpacity, localT),
      };
    }
  }

  return CAMERA_KEYFRAMES[CAMERA_KEYFRAMES.length - 1];
}

export function scrollProgressToStage(scrollProgress: number): SectionStageId {
  const s = clamp(scrollProgress, 0, 1);
  if (s < 0.22) return 'hero';
  if (s < 0.54) return 'work';
  if (s < 0.74) return 'stack';
  if (s < 0.89) return 'log';
  return 'contact';
}

const DEFAULT_SHADER_PRESET: ProjectShaderPreset = {
  waveSpeed: 0.48,
  waveAmp: 0.13,
  waveFreq: 0.76,
  rimIntensity: 3.4,
  ringSpinBoost: 1.0,
};

const PROJECT_SHADER_PRESETS: Record<string, ProjectShaderPreset> = {
  'roast-my-pitch': {
    waveSpeed: 1.15,
    waveAmp: 0.23,
    waveFreq: 1.12,
    rimIntensity: 7.6,
    ringSpinBoost: 2.5,
  },
  'autostream-agent': {
    waveSpeed: 0.85,
    waveAmp: 0.2,
    waveFreq: 0.96,
    rimIntensity: 6.4,
    ringSpinBoost: 2.0,
  },
  'learnlens-ai': {
    waveSpeed: 1.0,
    waveAmp: 0.18,
    waveFreq: 1.32,
    rimIntensity: 6.9,
    ringSpinBoost: 2.2,
  },
  forge: {
    waveSpeed: 0.78,
    waveAmp: 0.25,
    waveFreq: 0.88,
    rimIntensity: 8.2,
    ringSpinBoost: 2.7,
  },
};

export function getProjectShaderPreset(projectId: string | null): ProjectShaderPreset {
  if (!projectId) return DEFAULT_SHADER_PRESET;
  return PROJECT_SHADER_PRESETS[projectId] ?? DEFAULT_SHADER_PRESET;
}

/**
 * Steps interactive drag/orbit momentum with smooth viscous damping and spring-back limits.
 */
export function stepDragInertia(
  state: DragOrbitState,
  isDragging: boolean,
  dt: number,
): DragOrbitState {
  const safeDt = clamp(dt, 0.001, 0.1);
  if (isDragging) {
    return {
      rotX: clamp(state.rotX, -0.85, 0.85),
      rotY: state.rotY,
      velX: state.velX,
      velY: state.velY,
    };
  }

  const decay = Math.exp(-3.2 * safeDt);
  const nextVelX = state.velX * decay;
  const nextVelY = state.velY * decay;
  const nextRotX = dampScalar(clamp(state.rotX + nextVelX * safeDt, -0.85, 0.85), 0, 1.4, safeDt);
  const nextRotY = state.rotY + nextVelY * safeDt;

  return {
    rotX: nextRotX,
    rotY: nextRotY,
    velX: Math.abs(nextVelX) < 0.0004 ? 0 : nextVelX,
    velY: Math.abs(nextVelY) < 0.0004 ? 0 : nextVelY,
  };
}
