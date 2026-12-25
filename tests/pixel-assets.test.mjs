import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const items = JSON.parse(await readFile(new URL('../src/data/alchemy/items.json', import.meta.url), 'utf8'));
test('all alchemy catalog sprites have distinct, local 32×32 pixel artwork', async () => {
  const keys = [...new Set([...items.map(item => item.icon), 'cauldron'])];
  const sprites = await Promise.all(keys.map(async key => {
    const sprite = await readFile(new URL(`../public/art/alchemy/${key}.svg`, import.meta.url), 'utf8');
    assert.match(sprite, /viewBox="0 0 32 32"/);
    assert.match(sprite, /shape-rendering="crispEdges"/);
    assert.ok(sprite.includes('<path'));
    assert.doesNotMatch(sprite, /<image|<script|href=/);
    return sprite;
  }));
  assert.equal(new Set(sprites).size, keys.length);
});
