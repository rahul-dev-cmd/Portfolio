import test from 'node:test';
import assert from 'node:assert/strict';
import { HOBBIES, PROJECTS, SKILLS } from '../data/data';
import {
  buildUniqueSkillEdges,
  computeFlightDelta,
  computeHoverOrbitFactor,
  computeKeplerianMeanMotion,
  computeKeplerianOrbitPos,
  computeTidallyLockedYaw,
  evaluateCameraFlyTo,
  findNearestSystemId,
  getConnectedSkillIds,
  getPerformanceBudget,
  sampleGaussian,
  solveKeplerEquation,
} from './galaxyMath';

test('Kepler solver satisfies M = E - e*sin(E) and planets move faster at perihelion than aphelion', () => {
  const e = 0.18;
  for (const M of [0, 0.5, 1.4, 2.7, -1.1]) {
    const E = solveKeplerEquation(M, e);
    const reconstructed = E - e * Math.sin(E);
    assert.ok(Math.abs(reconstructed - M) < 1e-10, `Kepler residual too large for M=${M}`);
  }

  // Angular step near perihelion (M=0) must produce greater speed than near aphelion (M=PI)
  const dt = 0.01;
  const p0 = computeKeplerianOrbitPos(10, 0.18, 0.05, 0, 0);
  const p1 = computeKeplerianOrbitPos(10, 0.18, 0.05, 0, dt);
  const periDist = Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);

  const a0 = computeKeplerianOrbitPos(10, 0.18, 0.05, 0, Math.PI);
  const a1 = computeKeplerianOrbitPos(10, 0.18, 0.05, 0, Math.PI + dt);
  const aphDist = Math.hypot(a1.x - a0.x, a1.y - a0.y, a1.z - a0.z);

  assert.ok(periDist > aphDist * 1.35, 'Planet must move substantially faster near perihelion');

  // Kepler's 3rd Law: T ~ a^1.5 => n_inner / n_outer === (a_outer / a_inner)^1.5
  const nInner = computeKeplerianMeanMotion(6);
  const nOuter = computeKeplerianMeanMotion(24);
  const expectedRatio = Math.pow(24 / 6, 1.5); // 8.0
  assert.ok(Math.abs(nInner / nOuter - expectedRatio) < 1e-9);
});

test('Data integrity: 11 projects, 5 hobbies, tidally locked yaw, and Gaussian asteroid sampling', () => {
  assert.equal(PROJECTS.length, 11);
  assert.equal(HOBBIES.length, 5);

  const yawX = computeTidallyLockedYaw({ x: 5, y: 0, z: 0 });
  assert.ok(Math.abs(yawX - -Math.PI / 2) < 1e-6);

  const g = sampleGaussian(0.5, 0.25, 39.2, 1.05);
  assert.ok(Number.isFinite(g));
});

test('Skill constellation graph resolves symmetric connected neighbors and unique undirected edges', () => {
  const connected = getConnectedSkillIds('fastapi', SKILLS);
  assert.ok(connected.has('fastapi'));
  assert.ok(connected.has('python'));
  assert.ok(connected.has('docker'));
  assert.equal(connected.has('threejs'), false);

  const edges = buildUniqueSkillEdges(SKILLS);
  assert.equal(edges.length, new Set(edges.map((e) => e.key)).size);
});

test('evaluateCameraFlyTo applies +15deg FOV boost only on inter-system warp and transient DoF during fly-to', () => {
  const interFlight = {
    active: true,
    startTime: 10,
    duration: 1.5,
    fromPos: { x: 0, y: 26, z: 68 },
    toPos: { x: 112, y: 26, z: -50 },
    fromTarget: { x: 0, y: 0, z: 0 },
    toTarget: { x: 112, y: 18, z: -78 },
    isInterSystem: true,
  };

  const mid = evaluateCameraFlyTo(interFlight, 10.75);
  const end = evaluateCameraFlyTo(interFlight, 11.5);

  assert.ok(mid.warpIntensity > 0.95);
  assert.ok(mid.fovBoostDeg > 14.2 && mid.fovBoostDeg <= 15.01);
  assert.ok(mid.dofIntensity > 0.9);
  assert.equal(end.done, true);
  assert.equal(end.warpIntensity, 0);
  assert.equal(end.fovBoostDeg, 0);
  assert.equal(end.dofIntensity, 0);

  // Intra-system fly-to should NOT trigger warp streaks or FOV boost, only subtle DoF
  const intraFlight = { ...interFlight, isInterSystem: false };
  const intraMid = evaluateCameraFlyTo(intraFlight, 10.75);
  assert.equal(intraMid.warpIntensity, 0);
  assert.equal(intraMid.fovBoostDeg, 0);
  assert.ok(intraMid.dofIntensity > 0.9);
});

test('Hover slowdown eases smoothly over ~0.5s, WASD flight normalizes diagonals, and Lite mode disables orbit lines + uses 1K textures', () => {
  const afterHalfSec = computeHoverOrbitFactor(1.0, true, false, false, 0.5);
  assert.ok(afterHalfSec > 0.14 && afterHalfSec < 0.25);

  const delta = computeFlightDelta(
    { forward: true, backward: false, left: false, right: true, up: false, down: false },
    { x: 0, y: 0, z: -1 },
    { x: 1, y: 0, z: 0 },
    10,
    0.5,
  );
  assert.ok(Math.abs(Math.hypot(delta.x, delta.y, delta.z) - 5) < 1e-6);

  const nearest = findNearestSystemId(
    { x: 112, y: 18, z: -78 },
    {
      projects: [0, 0, 0],
      skills: [112, 18, -78],
      about: [-102, -14, -70],
      contact: [10, 34, -124],
    },
  );
  assert.equal(nearest, 'skills');

  const lite = getPerformanceBudget({
    liteMode: true,
    isMobile: false,
    isSoftwareGl: false,
    reducedMotion: false,
  });
  assert.equal(lite.textureTier, '1k');
  assert.equal(lite.showOrbitLines, false);
  assert.equal(lite.enablePostProcessing, false);
});
