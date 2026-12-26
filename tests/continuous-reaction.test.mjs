import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateContinuous, REACTION_STEP_MS } from '../src/game/alchemy/reaction.ts';
import { neutralBatch } from '../src/game/alchemy/batches.ts';
import { brew, newAlchemy, previewReaction, quickBrew } from '../src/game/alchemy/brewing.ts';
import { brewAtBench } from '../src/game/alchemy/workbench.ts';
import { countItem } from '../src/game/alchemy/inventory.ts';
const charges=(method='whole')=>[0,1].map(()=>({method,batch:neutralBatch}));
const action=(s)=>({heat:Math.max(0,Math.min(100,(s.target-20)/.8)),stir:[65,0,65,0][s.stage]});
function cook(state,input) {
  input={...input,actions:[]};
  let s=previewReaction(state,input);
  while(!s.ready&&!s.critical&&input.actions.length<720) {
    input.actions.push(action(s));
    s=previewReaction(state,input);
  }
  return {input,s};
}
const healing={base:'water',ingredients:['silverleaf','amber-resin'],temperature:60,mixing:0,method:'whole',simulationVersion:2};
test('fixed simulation ticks and pause / FPS chunking are deterministic',()=>{
  let state=simulateContinuous(charges(),60,[]);
  const a=[];
  for(let i=0;i<36;i++){a.push(action(state));state=simulateContinuous(charges(),60,a);}
  const traceA=a.flatMap((x)=>[x]);
  const traceB=Array.from({length:6},(_,i)=>a.slice(i*6,i*6+6)).flat();
  assert.deepEqual(simulateContinuous(charges(),60,traceB),simulateContinuous(charges(),60,traceA));
  assert.equal(state.elapsed,36*REACTION_STEP_MS/1000);
  assert.deepEqual(state,simulateContinuous(charges(),60,a)); // no active ticks => pause
  assert.ok(state.stage>=1);
  assert.ok(simulateContinuous(charges(),60,[{heat:100,stir:0}]).temperature<30);
});
test('neutral correct first recipe reaches ready in 20–35s and discovers',()=>{
  const state=newAlchemy(), {input,s}=cook(state,healing);
  assert.ok(s.ready && s.elapsed>=20 && s.elapsed<=35,s.elapsed);
  const r=brew(state,input);
  assert.ok(r.ok && r.potion.id==='healing' && r.discovered);
  assert.equal(countItem(state.chest,'water')-countItem(r.progress.chest,'water'),1);
  assert.equal(countItem(r.progress.bag,'healing'),1);
  assert.equal(Object.values(r.progress.properties).flat().length,1);
  assert.equal(r.progress.profiles.healing.sources,undefined);
  assert.equal(r.progress.profiles.healing.simulationVersion,2);
  assert.equal(r.progress.progression.successful[0],'healing');
});
test('preparation and stirring affect process, not only temperature',()=>{
  const a=Array(12).fill({heat:65,stir:65});
  const whole=simulateContinuous(charges(),60,a),ground=simulateContinuous(charges('ground'),60,a);
  const dried=simulateContinuous(charges('dried'),60,a);
  assert.ok(ground.dissolution>whole.dissolution || ground.stage>whole.stage);
  assert.ok(dried.stability>whole.stability);
  assert.ok(simulateContinuous(charges(),60,Array(40).fill({heat:65,stir:0})).sediment>whole.sediment);
  assert.notDeepEqual(ground,whole);
});
test('noncritical poor control or premature bottling still gives usable potion; critical heat does not',()=>{
  const state=newAlchemy(), weak=brew(state,{...healing,actions:Array(48).fill({heat:35,stir:0})});
  assert.ok(weak.ok && weak.potion.id==='healing' && weak.potion.potion.quality>=20);
  assert.equal(brew(state,{...healing,actions:[]}).ok,false);
  const failed=brew(state,{...healing,actions:Array(400).fill({heat:100,stir:100})});
  assert.ok(failed.ok && failed.potion.id==='unstable-mixture');
  assert.equal(countItem(failed.progress.bag,'unstable-mixture'),0);
  assert.equal(failed.progress.discovered.length,0);
  assert.deepEqual(failed.potion.sample.ingredients,healing.ingredients);
});
test('exact source slots consume the correct rare batch and reject stale/insufficient sources',()=>{
  const state=newAlchemy();
  const slot=state.chest.findIndex(s=>s?.id==='silverleaf'), water=state.chest.findIndex(s=>s?.id==='water'),
    amber=state.chest.findIndex(s=>s?.id==='amber-resin');
  state.bag[0]={id:'silverleaf',quantity:1,batch:{...neutralBatch,rarity:'rare',purity:97}};
  const sources=[{container:'chest',slot:water},{container:'bag',slot:0},{container:'chest',slot:amber}];
  const {input}=cook(state,{...healing,sources});
  const result=brew(state,input);
  assert.ok(result.ok && result.potion.potion.details.componentRarity===50);
  assert.equal(result.progress.bag.filter(s=>s?.id==='silverleaf').length,0);
  assert.equal(result.progress.chest[slot].quantity,state.chest[slot].quantity);
  assert.deepEqual(brew(state,{...input,sources:[...sources.slice(0,1),{container:'bag',slot:9},...sources.slice(2)]}),{ok:false,reason:'missing'});
  const portion=(s,id,source='chest')=>({source,slot:s,id,batch:state[source][s]?.batch,method:'whole'});
  assert.equal(brewAtBench(state,portion(water,'water'),[portion(0,'silverleaf','bag'),portion(amber,'amber-resin')],{...input,base:'',ingredients:[]}).ok,true);
});
test('quick brewing reuses recorded fixed step profile with newly selected stock',()=>{
  const state=newAlchemy(), {input}=cook(state,healing),r=brew(state,input);
  const altered={...r.progress,chest:r.progress.chest.map(s=>s?.id==='silverleaf'?{...s,batch:{...neutralBatch,saturation:97,stability:18}}:s)};
  const normal=quickBrew(r.progress,'healing'), changed=quickBrew(altered,'healing');
  assert.ok(normal.ok && changed.ok);
  assert.notDeepEqual(changed.potion.potion.details,normal.potion.potion.details);
  assert.deepEqual(normal,quickBrew(r.progress,'healing'));
});
test('alternative base and crafted catalyst are gated, consumed once and change the outcome',()=>{
  const base=newAlchemy(), slot=base.chest.findIndex(s=>!s);
  base.chest[slot]={id:'moon-water',quantity:2};
  base.bag[0]={id:'residue-catalyst',quantity:1};
  const enhanced={...healing,base:'moon-water',catalyst:true};
  const {input}=cook(base,enhanced);
  assert.equal(brew(base,input).ok,false);
  const advanced={...base,progression:{...base.progression,stage:'alchemist'}};
  const {s}=cook(advanced,enhanced),normal=cook(advanced,healing).s;
  assert.ok(s.elapsed>normal.elapsed && s.stability>normal.stability && s.purity<normal.purity);
  const r=brew(advanced,input);
  assert.ok(r.ok && r.potion.id==='healing');
  assert.equal(countItem(r.progress.chest,'moon-water'),1);
  assert.equal(countItem(r.progress.bag,'residue-catalyst'),0);
  assert.deepEqual(brew(r.progress,input),{ok:false,reason:'missing'});
});
test('late addition does not recalculate a past reaction with the finished recipe',()=>{
  const state=newAlchemy(), actions=Array(40).fill({heat:55,stir:65});
  const first={...healing,ingredients:['silverleaf'],actions,steps:[{method:'whole',at:0}]};
  const late={...healing,actions,steps:[{method:'whole',at:0},{method:'whole',at:40}]};
  const before=previewReaction(state,first),added=previewReaction(state,late);
  assert.equal(added.temperature,before.temperature); // no instantaneous heating of the historical liquid
  assert.equal(added.elapsed,before.elapsed);
  assert.equal(added.progress,before.progress);
  assert.ok(added.dissolution<before.dissolution);
});
