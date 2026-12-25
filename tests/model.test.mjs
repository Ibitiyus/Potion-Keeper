import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { limitVector, nearestInteractive } from '../src/game/model.ts';
import { INTERACTION_RANGE, TILE_SIZE } from '../src/game/metrics.ts';

const shop = JSON.parse(readFileSync(new URL('../src/data/shop.json', import.meta.url), 'utf8'));

test('movement caps diagonal speed and preserves partial joystick deflection', () => {
  assert.deepEqual(limitVector(0, 0), { x: 0, y: 0 });
  assert.deepEqual(limitVector(0.3, -0.5), { x: 0.3, y: -0.5 });
  const diagonal = limitVector(1, -1);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 1e-12);
  assert.equal(diagonal.x, -diagonal.y);
});

test('interaction chooses the nearest labeled footprint and includes the range boundary', () => {
  const desk = shop.objects.find((object) => object.id === 'desk');
  const decorative = { ...desk, x: desk.x - 20, label: undefined };
  const closer = { ...desk, id: 'other', y: desk.y + 10 };
  const edge = { x: desk.x - desk.width / 2, y: desk.y + desk.radius };
  assert.equal(nearestInteractive(edge, [decorative, desk], INTERACTION_RANGE), desk);
  assert.equal(nearestInteractive(edge, [desk, closer], INTERACTION_RANGE), closer);
  assert.equal(nearestInteractive({ ...edge, y: edge.y + 1 }, [desk], INTERACTION_RANGE), undefined);
  assert.equal(nearestInteractive(edge, [decorative], INTERACTION_RANGE), undefined);
});

test('shop data has unique props and a spawn clear of colliders', () => {
  const { columns, rows, spawn, walls, objects } = shop;
  const ids = new Set(objects.map(({ id }) => id));
  assert.equal(ids.size, objects.length);
  const known = new Set(['shelf', 'desk', 'cauldron', 'counter', 'crate', 'plant', 'books', 'hearth', 'bed', 'door']);
  for (const object of objects) {
    assert.ok(known.has(object.kind));
    assert.equal(Boolean(object.label), Boolean(object.text));
  }

  const colliders = [...walls, ...objects.map((object) => ({
    ...object, x: object.x - object.width / 2, y: object.y - object.height,
  }))];
  for (const { x, y, width, height } of colliders) {
    assert.ok(x >= 0 && y >= 0 && width > 0 && height > 0);
    assert.ok(x + width <= columns * TILE_SIZE && y + height <= rows * TILE_SIZE);
    assert.ok(spawn.x < x - 7 || spawn.x > x + width + 7 || spawn.y < y || spawn.y - 9 > y + height);
  }
  assert.ok(spawn.x > 0 && spawn.x < columns * TILE_SIZE);
  assert.ok(spawn.y > 0 && spawn.y < rows * TILE_SIZE);
});
