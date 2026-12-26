import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addItems,countItem,emptySlots,stackMatches,transferStack,validStack} from '../src/game/alchemy/inventory.ts';
import {analyzeSample,isUnstable,processMixtures,RESIDUE_ID,resolveUnstableBrew,UNSTABLE_ID} from '../src/game/alchemy/residue.ts';
import {itemById} from '../src/game/alchemy/catalog.ts';

const sample=(quantity=1,quality=15,ingredients=['silverleaf','amber-resin'])=>({id:UNSTABLE_ID,quantity,
  potion:{quality,value:4,effect:{id:'unstable',power:0,seconds:0},
    details:{purity:10,stability:30,toxicity:50,saturation:25}},
  sample:{base:'water',ingredients}
});
const healing={id:'healing',quantity:1,potion:{quality:60,value:15,effect:{id:'heal',power:10,seconds:30}}};
const progress=(bag)=>({bag,chest:emptySlots(2),discovered:['healing'],properties:{},stats:{}});
const residue=(quantity)=>({id:RESIDUE_ID,quantity});

test('one material stack independent of failed potion stats or source recipe',()=>{
 assert.equal(itemById.get(RESIDUE_ID).baseValue,0);
 assert.equal(itemById.get(RESIDUE_ID).category,'material');
 const original=[residue(6),sample(3,10),sample(2,5,['frostbane','witchthorn']),healing];
 const snapshot=structuredClone(original);
 const result=processMixtures(original,[{index:1,quantity:3},{index:2,quantity:2}],'recycle');
 assert.equal(result.mixtures,5);assert.equal(result.residue,5);
 assert.equal(countItem(result.slots,RESIDUE_ID),11);
 assert.equal(result.slots.filter(s=>s?.id===RESIDUE_ID).length,1);
 assert.equal(countItem(result.slots,UNSTABLE_ID),0);
 assert.deepEqual(result.slots[3],healing);
 assert.deepEqual(original,snapshot);
});

test('bulk processing validates the entire selection; no second use or working potion consumption',()=>{
 const original=[sample(4),healing,null];
 const valid=[{index:0,quantity:4}];
 for(const invalid of [[],[{index:0,quantity:0}],[{index:0,quantity:4.5}],[{index:0,quantity:5}],[{index:0,quantity:2},{index:0,quantity:2}],[{index:1,quantity:1}],[{index:0,quantity:1},{index:1,quantity:1}],[{index:2,quantity:1}],[{index:-1,quantity:1}],[{index:3,quantity:1}]]){
   assert.equal(processMixtures(original,invalid,'recycle'),undefined);
   assert.equal(processMixtures(original,invalid,'discard'),undefined);
 }
 const first=processMixtures(original,valid,'recycle');
 assert.ok(first);assert.equal(processMixtures(first.slots,valid,'recycle'),undefined);
 assert.ok(isUnstable(original[0]));
 assert.equal(countItem(first.slots,RESIDUE_ID),4);
});

test('full bag: new-space check is atomic; partial disposal and later full stack recycling remain possible',()=>{
 const original=[sample(2),{id:'water',quantity:2},residue(999)];
 const snapshot=structuredClone(original);
 assert.equal(processMixtures(original,[{index:0,quantity:1}],'recycle'),undefined);
 assert.deepEqual(original,snapshot);
 const discard=processMixtures(original,[{index:0,quantity:1}],'discard');
 assert.equal(discard.residue,0);assert.equal(discard.mixtures,1);assert.equal(countItem(discard.slots,UNSTABLE_ID),1);
 const result=processMixtures(discard.slots,[{index:0,quantity:1}],'recycle');
 assert.equal(countItem(result.slots,RESIDUE_ID),1000);
 assert.equal(countItem(result.slots,UNSTABLE_ID),0);
 assert.deepEqual(result.slots[1],original[1]);
});

test('failed brew is resolved on consumed progress only, with no automatic output and discard always available',()=>{
 const consumed=progress([residue(9),null]);
 const snapshot=structuredClone(consumed);
 const potion=sample();
 const recycled=resolveUnstableBrew(consumed,potion,'recycle');
 assert.equal(countItem(recycled.bag,RESIDUE_ID),10);
 assert.equal(countItem(recycled.bag,UNSTABLE_ID),0);
 const retained=resolveUnstableBrew(consumed,potion,'keep');
 assert.equal(countItem(retained.bag,RESIDUE_ID),9);
 assert.deepEqual(retained.bag[1],potion);
 const full=progress([{id:'water',quantity:2},healing]);
 assert.equal(resolveUnstableBrew(full,potion,'recycle'),undefined);
 assert.equal(resolveUnstableBrew(full,potion,'keep'),undefined);
 assert.equal(resolveUnstableBrew(full,potion,'discard'),full);
 assert.equal(resolveUnstableBrew(full,healing,'discard'),undefined);
 assert.deepEqual(consumed,snapshot);
});

test('legacy samples, exact new sample composition, repeatable hints without mutation or points',()=>{
 const original=sample();
 const legacy={...original,sample:undefined};
 assert.equal(validStack(original),true);
 assert.equal(validStack(legacy),true);
 assert.equal(validStack({...original,sample:{base:'water',ingredients:['silverleaf','not-an-item']}}),false);
 assert.equal(validStack({...healing,sample:original.sample}),false);
 assert.equal(validStack({...residue(1),sample:original.sample}),false);
 assert.equal(stackMatches(original,legacy),false);
 assert.equal(stackMatches(original,structuredClone(original)),true);
 assert.equal(stackMatches(original,sample(1,15,['amber-resin','silverleaf'])),false);
 const before=structuredClone(original);
 const first=analyzeSample(original);
 assert.ok(first.some(s=>s.includes(itemById.get('silverleaf').name)));
 assert.ok(first.some(s=>s.includes('нагрев')));
 assert.deepEqual(analyzeSample(original),first);
 assert.deepEqual(original,before);
 assert.ok(analyzeSample(legacy).some(s=>s.includes('состав опыта не записан')));
 assert.deepEqual(analyzeSample(healing),[]);
});

test('residue can be deposited and withdrawn as a regular fungible item',()=>{
 const a=[residue(5),null],b=[residue(8),null];
 const result=transferStack(a,b,0,3);
 assert.equal(countItem(result[0],RESIDUE_ID),2);
 assert.equal(countItem(result[1],RESIDUE_ID),11);
 assert.equal(result[1].filter(s=>s?.id===RESIDUE_ID).length,1);
 assert.equal(addItems(b,{...residue(1),batch:{}}),undefined);
});

test('actual failed brew consumes charges once, leaves the result uninserted until player choice',async()=>{
 const {brew}=await import('../src/game/alchemy/brewing.ts');
 const state=progress([{id:'water',quantity:2},{id:'silverleaf',quantity:3}]);
 const original=structuredClone(state);
 const result=brew(state,{base:'water',ingredients:['silverleaf','silverleaf'],temperature:55,mixing:100});
 assert.equal(result.ok,true);
 assert.equal(result.potion.id,UNSTABLE_ID);
 assert.deepEqual(result.potion.sample,{base:'water',ingredients:['silverleaf','silverleaf']});
 assert.equal(countItem(result.progress.bag,'water'),1);
 assert.equal(countItem(result.progress.bag,'silverleaf'),1);
 assert.equal(countItem(result.progress.bag,UNSTABLE_ID),0);
 // Both still occupied: even with no spare bag slots the operation can complete
 // by discarding, while recycle/keep are correctly unavailable.
 assert.equal(resolveUnstableBrew(result.progress,result.potion,'recycle'),undefined);
 assert.equal(resolveUnstableBrew(result.progress,result.potion,'keep'),undefined);
 assert.equal(resolveUnstableBrew(result.progress,result.potion,'discard'),result.progress);
 assert.deepEqual(state,original);
});
