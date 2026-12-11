import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASTEROID_BELT_BOUNDS,
  ASTEROID_COUNT,
  PLANET_SPECS,
  STAR_COUNT,
  computeOrbitalPosition,
  getSolarHoverPreset,
  interpolateSolarCamera,
} from './solarSystemMath';

test('PLANET_SPECS contains 6 planets obeying Keplerian decreasing angular velocity with radius', () => {
  assert.equal(PLANET_SPECS.length, 6);
  for (let i = 1; i < PLANET_SPECS.length; i++) {
    const inner = PLANET_SPECS[i - 1];
    const outer = PLANET_SPECS[i];
    assert.ok(
      outer.semiMajorAxis > inner.semiMajorAxis,
      `${outer.name} orbit radius must exceed ${inner.name}`,
    );
    assert.ok(
      inner.orbitalSpeed > outer.orbitalSpeed,
      `${inner.name} must orbit faster than ${outer.name}`,
    );
  }
});

test('Asteroid belt sits strictly between 4th planet (Mars) and 5th planet (Saturn) with 400 fragments', () => {
  const mars = PLANET_SPECS[3];
  const saturn = PLANET_SPECS[4];
  assert.equal(ASTEROID_COUNT, 400);
  assert.equal(STAR_COUNT, 2000);
  assert.ok(ASTEROID_BELT_BOUNDS.innerRadius > mars.semiMajorAxis);
  assert.ok(ASTEROID_BELT_BOUNDS.outerRadius < saturn.semiMajorAxis);
  assert.ok(Math.abs((saturn.axialTilt * 180) / Math.PI - 26.7) < 0.05);
});

test('computeOrbitalPosition produces continuous closed inclined elliptical trajectories', () => {
  const start = computeOrbitalPosition(8.75, 0, 0.05, 0.04);
  const fullRev = computeOrbitalPosition(8.75, Math.PI * 2, 0.05, 0.04);
  assert.ok(Math.abs(start.x - fullRev.x) < 1e-6);
  assert.ok(Math.abs(start.y - fullRev.y) < 1e-6);
  assert.ok(Math.abs(start.z - fullRev.z) < 1e-6);

  const quarter = computeOrbitalPosition(8.75, Math.PI / 2, 0.05, 0.04);
  assert.ok(quarter.y > 0, 'positive orbital inclination should lift +Z arc above ecliptic');
});

test('interpolateSolarCamera shifts solar system right in Hero, elevates top-down for Stack/Log, and flies close to Saturn in Contact', () => {
  const hero = interpolateSolarCamera(0);
  const topDown = interpolateSolarCamera(0.68);
  const contactPass = interpolateSolarCamera(1.0);

  assert.equal(hero.systemOffset.x, 2.2);
  assert.equal(hero.cameraPos.y, 3.5);
  assert.equal(hero.cameraPos.z, 11.0);
  assert.ok(topDown.cameraPos.y > 12, 'Stack & Log should transition to sweeping top-down flyby');
  assert.ok(
    contactPass.cameraPos.x > 5 && contactPass.cameraPos.y < 3,
    'Contact should drop down for a dramatic close pass near the ringed gas giant',
  );

  const idleHover = getSolarHoverPreset(null);
  const forgeHover = getSolarHoverPreset('forge');
  assert.ok(forgeHover.timeScale > idleHover.timeScale);
  assert.ok(forgeHover.coronaBoost > idleHover.coronaBoost);
});
