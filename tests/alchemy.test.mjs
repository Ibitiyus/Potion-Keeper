import { test } from 'node:test';
import assert from 'node:assert/strict';
import { items, recipes, effects, verifyCatalog, itemById } from '../src/game/alchemy/catalog.ts';
import { addItems, countItem, emptySlots, moveStack, sortSlots, transferStack } from '../src/game/alchemy/inventory.ts';
import { brew, calculateQuality, effectStrength, findRecipe, newAlchemy, potionValue, qualityLabel, quickBrew } from '../src/game/alchemy/brewing.ts';
import { migrateSave, validSave } from '../src/game/systems/save-schema.ts';

const correct = { base: 'water', ingredients: ['silverleaf', 'amber-resin'], temperature: 60, mixing: 100 };
const supplies = (slots = 6) => {
  const state = newAlchemy();
  state.bag = emptySlots(slots);
  for (const id of ['water', 'silverleaf', 'amber-resin']) {
    state.bag = addItems(state.bag, { id, quantity: 3 });
  }
  return state;
};

test('catalog validates unique items and all twelve data-defined recipes', () => {
  assert.equal(items.filter(item => item.category === 'ingredient').length, 8);
  assert.equal(recipes.length, 12);
  assert.doesNotThrow(() => verifyCatalog(items, recipes, effects));
  assert.throws(() => verifyCatalog([...items, items[0]], recipes, effects));
  assert.throws(() => verifyCatalog(items, [...recipes, { ...recipes[0], id: 'alternate' }], effects));
  assert.throws(() => verifyCatalog(items, [{ ...recipes[0], ingredients: ['unknown', 'silverleaf'] }], effects));
  for (const recipe of recipes) {
    assert.equal(findRecipe(recipe.base, recipe.ingredients.toReversed()), recipe);
  }
  assert.equal(findRecipe('water', ['amber-resin', 'silverleaf', 'silverleaf']), undefined);
  assert.equal(itemById.get('curse-removal').baseValue, 150);
});

test('quality, value and effect strength are deterministic and distinguish all grades', () => {
  const recipe = findRecipe(correct.base, correct.ingredients);
  assert.equal(calculateQuality(60, 100, recipe), 100);
  assert.equal(calculateQuality(65, 60, recipe), 70);
  assert.equal(calculateQuality(5, 0, recipe), 0);
  assert.equal(calculateQuality(60, 100, { temperature: 60, stability: 45 }), 45);
  assert.deepEqual([0, 19, 20, 39, 40, 69, 70, 89, 90, 99, 100].map(qualityLabel),
    ['Испорченное', 'Испорченное', 'Низкое', 'Низкое', 'Обычное', 'Обычное',
      'Хорошее', 'Хорошее', 'Превосходное', 'Превосходное', 'Идеальное']);
  assert.ok(potionValue(30, 100) > potionValue(30, 20));
  assert.deepEqual(effectStrength({ id: 'heal', power: 50, seconds: 60 }, 60),
    { id: 'heal', power: 30, seconds: 36 });
});

test('brewing commits consumption, result, discovered recipe and properties together', () => {
  const state = supplies();
  const result = brew(state, correct);
  assert.ok(result.ok);
  for (const id of ['water', 'silverleaf', 'amber-resin']) {
    assert.equal(countItem(state.bag, id), 3);
    assert.equal(countItem(result.progress.bag, id), 2);
  }
  assert.equal(countItem(result.progress.bag, 'healing'), 1);
  assert.deepEqual(result.progress.discovered, ['healing']);
  assert.deepEqual(result.progress.properties['silverleaf'], ['cleanse']);
  assert.deepEqual(result.progress.stats.healing, { count: 1, best: 100 });
  assert.deepEqual(brew(state, { ...correct, ingredients: correct.ingredients.toReversed() }), result);
});

test('full bag and insufficient supplies leave progress intact, but a freed slot can hold the potion', () => {
  const full = supplies(3);
  const snapshot = structuredClone(full);
  assert.deepEqual(brew(full, correct), { ok: false, reason: 'space' });
  assert.deepEqual(brew({...full,chest:emptySlots(full.chest.length)}, { ...correct, ingredients: ['silverleaf', 'frostbane'] }), { ok: false, reason: 'missing' });
  assert.deepEqual(full, snapshot);
  full.bag[0].quantity = 1;
  assert.ok(brew(full, correct).ok);
});

test('unknown combinations create unstable mixtures and ruined batches do not discover recipes', () => {
  const state = supplies();
  const unknown = brew(state, { ...correct, ingredients: ['silverleaf', 'silverleaf'] });
  assert.ok(unknown.ok);
  assert.equal(unknown.potion.id, 'unstable-mixture');
  assert.equal(unknown.potion.potion.quality, 45);
  assert.deepEqual(unknown.progress.discovered, []);
  const ruined = brew(state, { ...correct, temperature: 0, mixing: 0 });
  assert.ok(ruined.ok);
  assert.deepEqual(ruined.progress.properties, {});
  assert.deepEqual(ruined.progress.discovered, []);
});

test('quick brewing requires a discovered recipe and produces consistent quality below manual maximum', () => {
  const state = supplies();
  assert.deepEqual(quickBrew(state, 'healing'), { ok: false, reason: 'unknown' });
  const first = brew(state, correct);
  assert.ok(first.ok);
  const quick = quickBrew(first.progress, 'healing');
  assert.ok(quick.ok);
  assert.ok(quick.potion.potion.quality >= 40 && quick.potion.potion.quality < 100);
  assert.deepEqual(quick.progress.stats.healing, { count: 2, best: 100 });
  assert.equal(quick.progress.bag.filter(stack => stack?.id === 'healing').length, 2);
  assert.deepEqual(quick, quickBrew(first.progress, 'healing'));
});

test('stacks split, merge to capacity, swap slots and transfer without loss', () => {
  const original = [{ id: 'silverleaf', quantity: 17 }, null, { id: 'water', quantity: 5 }];
  const divided = moveStack(original, 0, 1, 4);
  assert.deepEqual(divided.map(stack => stack?.quantity), [13, 4, 5]);
  assert.deepEqual(moveStack(divided, 1, 0), original);
  assert.deepEqual(moveStack(original, 0, 2).map(stack => stack?.id), ['water', undefined, 'silverleaf']);
  assert.equal(moveStack(original, 0, 2, 1), undefined);
  const ontoFull = [{ id: 'silverleaf', quantity: 20 }];
  assert.equal(transferStack(original, ontoFull, 0, 1), undefined);
  const moved = transferStack(original, [{ id: 'silverleaf', quantity: 18 }, null], 0, 4);
  assert.deepEqual(moved.map(slots => countItem(slots, 'silverleaf')), [13, 22]);
  assert.equal(countItem(original, 'silverleaf'), 17);
  assert.equal(countItem(sortSlots(divided), 'silverleaf'), 17);
});

test('matching potion variants stack but changed value, power or duration remains distinct', () => {
  const result = brew(supplies(), correct);
  const original = result.potion;
  const potion = original.potion;
  for (const changed of [{ ...potion, value: potion.value + 1 },
    { ...potion, effect: { ...potion.effect, power: 99 } },
    { ...potion, effect: { ...potion.effect, seconds: 10 } }]) {
    const bag = addItems([original, null], { ...original, potion: changed });
    assert.equal(bag[1].quantity, 1);
  }
  assert.equal(addItems([original], original)[0].quantity, 2);
});

test('v1 save migration preserves world and provisions the chest; a v2 reload cannot refill it', () => {
  const legacy = { version: 1, day: 8, minute: 820.25, position: { x: 120, y: 180 },
    gold: 70, volume: .4, objects: { bed: 6 } };
  const migrated = migrateSave(legacy);
  const { alchemy, revision, trade, ...world } = migrated;
  assert.equal(trade.startGold, legacy.gold);
  assert.equal(trade.day, legacy.day);
  assert.deepEqual(world, { ...legacy, version: 5 });
  assert.equal(revision, 0);
  assert.equal(alchemy.bag.length, 24);
  assert.equal(countItem(alchemy.chest, 'water'), 24);
  const depleted = { ...migrated, revision: 1, alchemy: { ...alchemy, chest: emptySlots(24) } };
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(depleted))), depleted);
  assert.equal(validSave({ ...depleted, alchemy: { ...alchemy, bag: [{ id: 'water', quantity: 99 }] } }), false);
  assert.throws(() => migrateSave({ ...legacy, version: 3 }));
});

test('v2 snapshots preserve brewed variants, recipe history, and property discoveries', () => {
  const state = newAlchemy();
  for (const id of ['water', 'silverleaf', 'amber-resin']) state.bag = addItems(state.bag, { id, quantity: 2 });
  const result = brew(state, correct);
  assert.ok(result.ok);
  const snapshot = { version: 2, revision: 4, day: 1, minute: 480, position: { x: 386, y: 244 },
    gold: 0, volume: .6, objects: {}, alchemy: result.progress };
  const migrated = migrateSave(JSON.parse(JSON.stringify(snapshot)));
  const { trade, ...rest } = migrated;
  assert.equal(trade.startGold, snapshot.gold);
  assert.deepEqual({...rest,alchemy:{...rest.alchemy,progression:undefined}}, { ...snapshot, version: 5,alchemy:{...snapshot.alchemy,progression:undefined} });
  assert.equal(rest.alchemy.progression.legacy,true);
});

test('legacy ingredient stacks migrate without losing quantity and different purity stays separate', () => {
  const state = newAlchemy();
  state.bag[0] = { id: 'silverleaf', quantity: 3 };
  const save = migrateSave({ version: 2, revision: 9, day: 2, minute: 500,
    position: { x: 200, y: 180 }, gold: 0, volume: .5, objects: {}, alchemy: state });
  const stack = save.alchemy.bag[0];
  assert.equal(stack.batch.purity, 50);
  assert.equal(save.gold, 0);
  const added = addItems(save.alchemy.bag, { ...stack, batch: { ...stack.batch, purity: 90 } });
  assert.equal(added[0].quantity, 3);
  assert.equal(added[1].quantity, 3);
  assert.equal(addItems(added, { ...stack, batch: { ...stack.batch, stability: 101 } }), undefined);
});

test('v3 migration preserves purchases, gold and researched potion; v4 supports expanded chest and guarded trade', async () => {
  const { newTrade, buyUpgrade, validTrade } = await import('../src/game/systems/trade.ts');
  const state = newAlchemy();
  for (const id of ['water', 'silverleaf', 'amber-resin']) state.bag = addItems(state.bag, { id, quantity: 2 });
  const result = brew(state, correct);
  assert.ok(result.ok);
  const old = { version: 3, revision: 42, day: 6, minute: 820.25, position: { x: 265, y: 245 },
    gold: 500, volume: .6, objects: { counter: 1 }, alchemy: { ...result.progress, purchases: [{ day: 6, id: 'water', grade: 'common', cost: 1 }] } };
  const migrated=migrateSave(JSON.parse(JSON.stringify(old)));
  assert.equal(migrated.version,5);
  assert.equal(migrated.revision,42);
  assert.equal(migrated.gold,500);
  assert.deepEqual({...migrated.alchemy,progression:undefined},{...old.alchemy,progression:undefined});
  assert.equal(migrated.alchemy.progression.legacy,true);
  assert.deepEqual(migrated.trade,newTrade(6,500));
  const expanded=buyUpgrade({trade:migrated.trade,alchemy:migrated.alchemy,gold:migrated.gold},'chest');
  assert.ok(expanded.ok);
  const saved={...migrated,trade:expanded.trade,alchemy:expanded.alchemy,gold:expanded.gold};
  assert.ok(validTrade(saved.trade));
  assert.equal(saved.alchemy.chest.length,48);
  assert.ok(validSave(saved));
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(saved))),saved);
  assert.equal(validSave({...saved,alchemy:{...saved.alchemy,chest:saved.alchemy.chest.slice(0,24)}}),false);
  assert.equal(validSave({...saved,trade:{...saved.trade,day:7}}),false);
});
