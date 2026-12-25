import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameClock, DAY_MS, shadeAt } from '../src/game/systems/clock.ts';
import { validSave } from '../src/game/systems/saves.ts';
import { footprint } from '../src/game/model.ts';

test('clock advances proportionally, rolls over and sleeps to 08:00', () => {
  const clock = new GameClock();
  assert.equal(clock.minute, 480);
  clock.advance(DAY_MS / 4);
  assert.equal(clock.minute, 840);
  clock.advance(DAY_MS);
  assert.equal(clock.day, 2);
  assert.equal(clock.weather, 'rain');
  clock.rest();
  assert.equal(clock.minute, 480);
  assert.equal(clock.weather, 'fog');
  assert.equal(clock.day, 3);
  assert.ok(shadeAt(120) > shadeAt(480) && shadeAt(480) > shadeAt(720));
  assert.ok(Math.abs(shadeAt(479.99) - shadeAt(480)) < .001);
});

test('save validation protects unknown versions and malformed state', () => {
  const save = { version: 1, day: 1, minute: 480, gold: 0, volume: .5,
    position: { x: 16, y: 32 }, objects: { bed: 2 } };
  assert.ok(validSave(save));
  for (const change of [{ version: 2 }, { day: 0 }, { minute: 1440 }, { gold: -1 }, { volume: 2 },
    { position: { x: Infinity, y: 0 } }, { objects: { bed: -1 } }]) {
    assert.equal(validSave({ ...save, ...change }), false);
  }
});

test('cat route has clearance from all walls and furniture', () => {
  const data = JSON.parse(readFileSync(new URL('../src/data/shop.json', import.meta.url), 'utf8'));
  const boxes = [...data.walls, ...data.objects.map(footprint)];
  for (let i = 0; i < data.catRoute.length; i++) {
    const a = data.catRoute[i];
    const b = data.catRoute[(i + 1) % data.catRoute.length];
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
    for (let j = 0; j <= steps; j++) {
      const x = a.x + (b.x - a.x) * j / steps;
      const y = a.y + (b.y - a.y) * j / steps;
      assert.ok(!boxes.some(box => x + 7 > box.x && x - 7 < box.x + box.width
        && y > box.y && y - 5 < box.y + box.height), `segment ${i} at ${x},${y}`);
    }
  }
});
