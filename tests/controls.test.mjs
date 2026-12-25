import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONTROLS, normalizeControls } from '../src/game/input/control-settings.ts';
import { joystickVector } from '../src/game/input/joystick-math.ts';

test('control preferences validate storage values and clamp limits', () => {
  assert.deepEqual(normalizeControls(null), DEFAULT_CONTROLS);
  assert.deepEqual(normalizeControls({
    zoom: 4, joystickSize: 61, buttonSize: 120, opacity: 12, mode: 'fixed', leftHanded: true,
  }), { zoom: 3, joystickSize: 80, buttonSize: 100, opacity: 25, mode: 'fixed', leftHanded: true, tapMove: true });
  assert.deepEqual(normalizeControls({
    zoom: '2', joystickSize: Infinity, buttonSize: NaN, opacity: '90', mode: 'bad', leftHanded: 'true',
  }), DEFAULT_CONTROLS);
  assert.equal(normalizeControls({ zoom: 1.24 }).zoom, 1.25);
  assert.equal(normalizeControls({tapMove:false}).tapMove,false);
});

test('joystick ignores drift and maps proportional movement to a unit circle', () => {
  assert.deepEqual(joystickVector(4, 3, 40), { x: 0, y: 0 });
  assert.deepEqual(joystickVector(-81, 0, 40), { x: -1, y: 0 });
  const slow = joystickVector(20, 0, 40);
  assert.ok(slow.x > 0 && slow.x < .5);
  const diagonal = joystickVector(80, 80, 40);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 1e-12);
  assert.equal(diagonal.x, diagonal.y);
});
