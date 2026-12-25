import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from '../src/game/alchemy/reaction.ts';
import { neutralBatch } from '../src/game/alchemy/batches.ts';
import { recipes } from '../src/game/alchemy/catalog.ts';
import { newAlchemy } from '../src/game/alchemy/brewing.ts';
import { purchase } from '../src/game/systems/supplier.ts';

test('each recipe finishes under observed stage control with repeatable results', () => {
  for (const recipe of recipes) {
    const charges = recipe.ingredients.map(() => ({ batch: neutralBatch, method: 'sliced' }));
    const actions = [];
    let state = simulate(charges, recipe.temperature, actions);
    while (state.stage < 4 && actions.length < 50) {
      actions.push({ heat: state.target, stir: [55,35,65,5][state.stage] });
      state = simulate(charges, recipe.temperature, actions);
    }
    assert.equal(state.stage, 4, recipe.id);
    assert.ok(state.quality >= 70, recipe.id);
    assert.deepEqual(simulate(charges, recipe.temperature, actions), state);
  }
});
test('rare stock refreshes next day and rejected purchases preserve balance and stock', () => {
  const state = newAlchemy();
  assert.equal(purchase(state, 0, 1, 'silverleaf', 'rare'), undefined);
  const first = purchase(state, 100, 1, 'silverleaf', 'rare');
  assert.equal(first.gold, 88);
  assert.equal(purchase(first.progress, first.gold, 1, 'silverleaf', 'rare'), undefined);
  assert.equal(purchase(first.progress, first.gold, 2, 'silverleaf', 'rare').gold, 76);
  assert.ok(state.bag.every(slot => slot === null));
});
test('workbench consumes only selected chest lots, failed duplicate selection leaves both containers intact', async () => {
  const {brewAtBench}=await import('../src/game/alchemy/workbench.ts');
  const state=newAlchemy();
  const pick=id=>({id,source:'chest',slot:state.chest.findIndex(s=>s?.id===id),method:'whole',batch:state.chest.find(s=>s?.id===id)?.batch});
  const base=pick('water'), leaf=pick('silverleaf'), resin=pick('amber-resin');
  state.chest[leaf.slot].quantity=1;
  const before=structuredClone(state);
  const input={base:'water',ingredients:[],mixing:50,temperature:55,actions:[{heat:55,stir:50}]};
  assert.equal(brewAtBench(state,base,[leaf,leaf],input).ok,false);
  const result=brewAtBench(state,base,[leaf,resin],input);
  assert.ok(result.ok);
  assert.equal(result.progress.chest[leaf.slot],null);
  assert.equal(result.progress.bag[0].id,'healing');
  assert.deepEqual(state,before);
});
