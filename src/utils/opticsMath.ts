export type LensMode = 'assembled' | 'exploded';
export type ApertureStop = 1.4 | 2.8 | 8.0;

export interface LensKinematicsState {
  /** Outer anodized focus barrel Z rotation (radians) */
  focusAngle: number;
  /** Brushed gunmetal aperture ring Z rotation (radians) */
  apertureRingAngle: number;
  /** Inner calibration gimbal Z rotation (radians) */
  gimbalAngle: number;
  /** Angular velocity accumulated from scroll momentum (rad/s) */
  scrollMomentum: number;
  /** Current assembly X tilt (pitch, radians) */
  tiltX: number;
  /** Current assembly Y tilt (yaw, radians) */
  tiltY: number;
  /** Smoothly damped iris blade closure [0 = wide f/1.4, 1 = tight f/8.0] */
  irisClosure: number;
  /** Smoothly damped explode separation [0 = assembled, 1 = exploded] */
  explodeProgress: number;
}

export interface LensTargetState {
  pointerX: number; // normalized [-1, 1]
  pointerY: number; // normalized [-1, 1]
  scrollProgress: number; // [0, 1+]
  scrollImpulse: number; // velocity impulse from scroll delta
  apertureStop: ApertureStop;
  mode: LensMode;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Frame-rate-independent exponential damping (matches THREE.MathUtils.damp).
 */
export function dampScalar(current: number, target: number, lambda: number, dt: number): number {
  const safeDt = Math.max(0, Math.min(dt, 0.1));
  return current + (target - current) * (1 - Math.exp(-lambda * safeDt));
}

/**
 * Maps an optical f-stop to normalized iris blade closure [0..1].
 * f/1.4 -> 0.08 (wide open), f/2.8 -> 0.44, f/8.0 -> 0.86 (stopped down).
 */
export function apertureStopToClosure(stop: ApertureStop): number {
  switch (stop) {
    case 1.4:
      return 0.08;
    case 2.8:
      return 0.44;
    case 8.0:
      return 0.86;
  }
}

export function formatFStop(stop: ApertureStop): string {
  return `f/${stop.toFixed(1)}`;
}

/**
 * Computes physical axial Z offset for a mechanical layer in exploded inspection view.
 * Layer 0 is the center prism; positive layers extend forward, negative layers extend rear.
 */
export function computeExplodeOffset(layerSignedIndex: number, explodeProgress: number): number {
  const clamped = clamp(explodeProgress, 0, 1);
  return layerSignedIndex * 0.34 * clamped;
}

export function createInitialLensState(): LensKinematicsState {
  return {
    focusAngle: 0.42,
    apertureRingAngle: -0.25,
    gimbalAngle: 0.18,
    scrollMomentum: 0,
    tiltX: 0.24,
    tiltY: -0.58,
    irisClosure: apertureStopToClosure(2.8),
    explodeProgress: 0,
  };
}

/**
 * Steps the optical lens assembly kinematics forward with weighted mechanical inertia.
 * Returns a new state object (pure function, deterministic & unit-testable).
 */
export function stepLensKinematics(
  state: LensKinematicsState,
  target: LensTargetState,
  dt: number,
): LensKinematicsState {
  const safeDt = clamp(dt, 0.001, 0.1);

  // Heavy mechanical momentum: inject bounded scroll velocity, decay with viscous drag
  const injectedMomentum = clamp(state.scrollMomentum + target.scrollImpulse * 0.0045, -3.2, 3.2);
  const nextMomentum = injectedMomentum * Math.exp(-3.4 * safeDt);

  // Slow baseline Leica-like calibration drift + scroll-driven angular displacement
  const baseIdleRate = 0.065;
  const targetFocusAngle =
    state.focusAngle + (baseIdleRate + nextMomentum * 0.85) * safeDt;
  const targetApertureAngle =
    state.apertureRingAngle + (-baseIdleRate * 0.55 - nextMomentum * 1.15) * safeDt;
  const targetGimbalAngle =
    state.gimbalAngle + (baseIdleRate * 1.35 + nextMomentum * 0.45) * safeDt;

  // Gentle weighted parallax tilt (rests at an architectural 3/4 studio view angle)
  const restTiltX = 0.24;
  const restTiltY = -0.58;
  const desiredTiltX = restTiltX + clamp(target.pointerY, -1, 1) * 0.2;
  const desiredTiltY = restTiltY + clamp(target.pointerX, -1, 1) * 0.28;

  const targetClosure = apertureStopToClosure(target.apertureStop);
  const targetExplode = target.mode === 'exploded' ? 1 : 0;

  return {
    focusAngle: targetFocusAngle,
    apertureRingAngle: targetApertureAngle,
    gimbalAngle: targetGimbalAngle,
    scrollMomentum: Math.abs(nextMomentum) < 0.0005 ? 0 : nextMomentum,
    tiltX: dampScalar(state.tiltX, desiredTiltX, 4.2, safeDt),
    tiltY: dampScalar(state.tiltY, desiredTiltY, 4.2, safeDt),
    irisClosure: dampScalar(state.irisClosure, targetClosure, 6.5, safeDt),
    explodeProgress: dampScalar(state.explodeProgress, targetExplode, 5.2, safeDt),
  };
}

/**
 * Pure toggle helper for the Selected Systems architectural index accordion.
 */
export function getNextExpandedProject(currentId: string | null, clickedId: string): string | null {
  return currentId === clickedId ? null : clickedId;
}

/**
 * Probes WebGL2 renderer string to detect CPU software WebGL (SwiftShader/llvmpipe/WARP).
 * Frees the temporary probe context immediately.
 */
let cachedSoftwareGl: boolean | null = null;
export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}
