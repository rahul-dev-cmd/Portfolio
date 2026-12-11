import test from 'node:test';
import assert from 'node:assert/strict';
import {
  apertureStopToClosure,
  computeExplodeOffset,
  createInitialLensState,
  dampScalar,
  formatFStop,
  getNextExpandedProject,
  stepLensKinematics,
} from './opticsMath';

test('dampScalar converges monotonically toward target without overshoot', () => {
  let value = 0;
  for (let i = 0; i < 60; i++) {
    const next = dampScalar(value, 1, 6, 1 / 60);
    assert.ok(next > value && next <= 1);
    value = next;
  }
  assert.ok(value > 0.99);
});

test('stepLensKinematics imparts counter-rotating inertia from scroll impulse and decays smoothly', () => {
  const initial = createInitialLensState();
  const pulsed = stepLensKinematics(
    initial,
    {
      pointerX: 0,
      pointerY: 0,
      scrollProgress: 0.2,
      scrollImpulse: 220,
      apertureStop: 2.8,
      mode: 'assembled',
    },
    1 / 60,
  );

  assert.ok(pulsed.scrollMomentum > 0, 'scroll momentum should be positive after downward scroll');
  assert.ok(pulsed.focusAngle > initial.focusAngle, 'focus barrel should advance positively');
  assert.ok(
    pulsed.apertureRingAngle < initial.apertureRingAngle,
    'aperture ring should counter-rotate against focus barrel',
  );

  // Decay over time with zero scroll impulse
  let settled = pulsed;
  for (let i = 0; i < 180; i++) {
    settled = stepLensKinematics(
      settled,
      {
        pointerX: 0,
        pointerY: 0,
        scrollProgress: 0.2,
        scrollImpulse: 0,
        apertureStop: 2.8,
        mode: 'assembled',
      },
      1 / 60,
    );
  }
  assert.equal(settled.scrollMomentum, 0, 'scroll momentum should decay cleanly to rest');
});

test('iris closure and explode progress respond to optical detents', () => {
  let state = createInitialLensState();
  for (let i = 0; i < 90; i++) {
    state = stepLensKinematics(
      state,
      {
        pointerX: 0.5,
        pointerY: -0.5,
        scrollProgress: 0,
        scrollImpulse: 0,
        apertureStop: 8.0,
        mode: 'exploded',
      },
      1 / 60,
    );
  }

  assert.ok(
    Math.abs(state.irisClosure - apertureStopToClosure(8.0)) < 0.01,
    'iris should converge to f/8.0 closure',
  );
  assert.ok(state.explodeProgress > 0.98, 'explode progress should converge to 1');
  assert.ok(computeExplodeOffset(2, state.explodeProgress) > 0.65);
  assert.ok(computeExplodeOffset(-2, state.explodeProgress) < -0.65);
  assert.equal(formatFStop(1.4), 'f/1.4');
  assert.equal(formatFStop(8.0), 'f/8.0');
});

test('getNextExpandedProject toggles and switches cleanly', () => {
  assert.equal(getNextExpandedProject(null, 'roast-my-pitch'), 'roast-my-pitch');
  assert.equal(getNextExpandedProject('roast-my-pitch', 'roast-my-pitch'), null);
  assert.equal(getNextExpandedProject('roast-my-pitch', 'forge'), 'forge');
});
