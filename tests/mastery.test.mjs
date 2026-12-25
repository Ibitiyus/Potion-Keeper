import test from 'node:test';
import assert from 'node:assert/strict';
import { brew, newAlchemy, previewReaction, quickBrew } from '../src/game/alchemy/brewing.ts';
import { extraParts, masteryRank, renameVariation, validResearch } from '../src/game/alchemy/mastery.ts';
import { addItems, emptySlots, validStack } from '../src/game/alchemy/inventory.ts';
import { neutralBatch } from '../src/game/alchemy/batches.ts';
import { recipeById } from '../src/game/alchemy/catalog.ts';

const base = { base:'water',ingredients:['silverleaf','amber-resin'],temperature:60,mixing:50,method:'whole',actions:[] };
const supply = state => ({...state,bag:['water','silverleaf','amber-resin','moon-cap','witchthorn'].reduce((bag,id)=>addItems(bag,{id,quantity:8}),emptySlots(24))});
function cook(state,values={}) {
  const input={...base,...values,actions:[]};
  for(let i=0;i<80;i++){
    const s=previewReaction(state,input);
    if(s.stage===4)break;
    input.actions.push({heat:Math.round(s.target),stir:[55,35,65,5][s.stage]});
  }
  const r=brew(state,input);
  assert.ok(r.ok);return r;
}

test('repeating a successful action sequence cannot farm mastery',()=>{
  let state=supply(newAlchemy());
  const r=cook(state);
  assert.equal(masteryRank(r.progress.mastery.healing),1);
  state=r.progress;
  for(let i=0;i<10;i++) state=quickBrew(supply(state),'healing').progress;
  assert.deepEqual(state.mastery.healing,r.progress.mastery.healing);
  assert.ok(validResearch(state));
});
test('authored variants retain their own replay, readable name and effect',()=>{
  const known=cook(supply(newAlchemy()));
  const r=cook(known.progress,{baseRecipe:'healing',ingredients:[...base.ingredients,'moon-cap']});
  const [id]=Object.keys(r.progress.variations);
  assert.equal(r.potion.potion.details.secondary,'sleep');
  const next=renameVariation(r.progress,id,'Лунный бальзам');
  assert.equal(next.variations[id].name,'Лунный бальзам');
  assert.equal(renameVariation(next,id,'  '),undefined);
  assert.equal(quickBrew(next,id).potion.potion.details.secondary,'sleep');
  assert.deepEqual(next.profiles.healing.ingredients,base.ingredients);
  assert.ok(validResearch(JSON.parse(JSON.stringify(next))));
  assert.ok(validStack(r.potion));
  assert.equal(validResearch({...next,variations:{[id]:{...next.variations[id],recipe:'wrong'}}}),false);
  assert.equal(validResearch({...next,profiles:{healing:{...base,actions:[{heat:-1,stir:10}]}}}),false);
  const conflict=cook(known.progress,{baseRecipe:'healing',ingredients:[...base.ingredients,'witchthorn']});
  assert.equal(conflict.potion.potion.details.sideEffect,'poison');
  assert.ok(conflict.potion.potion.quality<r.potion.potion.quality);
  assert.deepEqual(extraParts(recipeById.get('healing'),['amber-resin','silverleaf','silverleaf']),['silverleaf']);
});
test('quick profiles replay using fresh batch data and improved cauldron changes reaction',()=>{
  const state=supply(newAlchemy()), result=cook(state);
  const better={...result.progress,bag:state.bag.map(s=>s?.batch ? {...s,batch:{...neutralBatch,stability:85,purity:90}} : s)};
  const normal=quickBrew(result.progress,'healing'), high=quickBrew(better,'healing');
  assert.notDeepEqual(normal.potion.potion.details,high.potion.potion.details);
  const upgraded=quickBrew(result.progress,'healing',true);
  assert.ok(upgraded.potion.potion.details.stability>normal.potion.potion.details.stability);
});
test('late addition and individual preparations are recorded and alter the replay',()=>{
  const state=supply(newAlchemy());
  const actions=Array.from({length:8},()=>({heat:55,stir:40}));
  const early={...base,actions,steps:[{method:'sliced',at:0},{method:'extract',at:0}]};
  const late={...early,steps:[early.steps[0],{method:'extract',at:4}]};
  assert.notDeepEqual(previewReaction(state,early),previewReaction(state,late));
  assert.deepEqual(previewReaction(state,late),previewReaction(state,structuredClone(late)));
  assert.equal(brew(state,{...late,steps:[early.steps[0],{method:'extract',at:99}]}).ok,false);
});
test('masterpiece is reachable with sold stock, training, equipment and precision but not merely a fixed heat',()=>{
  const rich=supply(newAlchemy());
  const state={...rich,discovered:['healing'],mastery:{healing:{best:87,experiments:['a','b','c','d','e','f'],methods:['ground','whole','sliced'],properties:['heal'],variations:['variation:healing:moon-cap']}},
    bag:rich.bag.map(s=>s?.batch ? {...s,batch:{...neutralBatch,rarity:'fine',purity:85,saturation:60,stability:75}} : s)};
  const input={...base,actions:[]};
  let r;
  while((r=previewReaction(state,input,true)).stage<4 && input.actions.length<60){
    input.actions.push({heat:Math.round(r.target),stir:[55,35,65,5][r.stage]});
  }
  assert.equal(brew(state,input,true).potion.potion.quality,100);
  assert.ok(brew(state,{...input,actions:input.actions.map(()=>({heat:60,stir:50}))},true).potion.potion.quality<100);
});
test('mortar steadies only ground charges; component rarity reflects the batches consumed',()=>{
  const state=supply(newAlchemy());
  const input={...base,actions:[{heat:70,stir:50}]};
  const skilled=previewReaction(state,{...input,method:'ground'},false,['mortar']);
  assert.ok(skilled.stability>previewReaction(state,{...input,method:'ground'}).stability);
  assert.deepEqual(previewReaction(state,input,false,['mortar']),previewReaction(state,input));
  const split={...state,bag:state.bag.map(s=>s?.id==='silverleaf'?{...s,batch:{...neutralBatch,rarity:'rare'}}:s)};
  assert.equal(brew(split,input).potion.potion.details.componentRarity,50);
});
test('a series of genuinely different brews can traverse all six ranks',()=>{
  let state=supply(newAlchemy());
  const ranks=new Set([masteryRank(undefined,false)]);
  for(const [method,extra,reverse] of [['whole',null,false],['sliced',null,false],['ground',null,false],
    ['whole','moon-cap',false],['extract',null,true],['dried','moon-cap',true]]){
    const ingredients=reverse?[...base.ingredients].reverse():[...base.ingredients];
    if(extra) ingredients.push(extra);
    const r=cook(supply(state),{method,ingredients,...(extra?{baseRecipe:'healing'}:{})});
    state=r.progress; ranks.add(masteryRank(state.mastery.healing));
  }
  assert.deepEqual([...ranks],[0,1,2,3,4,5]);
});
