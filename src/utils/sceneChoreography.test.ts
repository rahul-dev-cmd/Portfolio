import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getProjectShaderPreset,
  interpolateCameraChoreography,
  scrollProgressToStage,
  stepDragInertia,
} from './sceneChoreography';

test('interpolateCameraChoreography transitions smoothly across Hero, Work, Stack/Log, and Contact', () => {
  const hero = interpolateCameraChoreography(0);
  const work = interpolateCameraChoreography(0.34);
  const stackIso = interpolateCameraChoreography(0.68);
  const contact = interpolateCameraChoreography(1.0);

  assert.ok(hero.cameraPos.z < work.cameraPos.z, 'Work pulls camera back from Hero close-up');
  assert.ok(
    work.sculpturePos.x > hero.sculpturePos.x,
    'Work shifts sculpture further right to frame project list',
  );
  assert.ok(
    stackIso.cameraPos.y > 2.5 && stackIso.wireframeOpacity > 0.7 && stackIso.gridOpacity > 0.5,
    'Stack & Log elevates camera into isometric architectural wireframe & grid view',
  );
  assert.ok(
    contact.cameraPos.z > work.cameraPos.z,
    'Contact zooms out further for ambient framing',
  );
});

test('scrollProgressToStage maps normalized scroll offsets to portfolio sections', () => {
  assert.equal(scrollProgressToStage(0.05), 'hero');
  assert.equal(scrollProgressToStage(0.35), 'work');
  assert.equal(scrollProgressToStage(0.62), 'stack');
  assert.equal(scrollProgressToStage(0.8), 'log');
  assert.equal(scrollProgressToStage(0.96), 'contact');
});

test('getProjectShaderPreset boosts ripple distortion and rim intensity on project hover', () => {
  const idle = getProjectShaderPreset(null);
  const roast = getProjectShaderPreset('roast-my-pitch');
  const forge = getProjectShaderPreset('forge');

  assert.ok(roast.waveSpeed > idle.waveSpeed);
  assert.ok(roast.rimIntensity > idle.rimIntensity);
  assert.ok(forge.waveAmp > idle.waveAmp);
  assert.deepEqual(getProjectShaderPreset('unknown-id'), idle);
});

test('stepDragInertia integrates rotational velocity and decays cleanly to rest', () => {
  let state = { rotX: 0.25, rotY: 0, velX: 0.4, velY: 1.6 };
  for (let i = 0; i < 180; i++) {
    state = stepDragInertia(state, false, 1 / 60);
  }
  assert.equal(state.velX, 0);
  assert.equal(state.velY, 0);
  assert.ok(Math.abs(state.rotX) < 0.05, 'pitch relaxes smoothly back toward horizon');
  assert.ok(state.rotY > 0.3, 'yaw preserves smooth momentum glide');
});
