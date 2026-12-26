import test from 'node:test';
import assert from 'node:assert/strict';
import {newAlchemy} from '../src/game/alchemy/brewing.ts';
import {recipes} from '../src/game/alchemy/catalog.ts';
import {newProgression,advanceProgression,progressionView,recipeTree,setTutorial,selectGoal,validProgression,grantKnowledge} from '../src/game/alchemy/progression.ts';
import {studyIngredient,studyRecipe,compositionHint,recordExperiment,knownProperties,craftCatalyst} from '../src/game/alchemy/research.ts';
import {addItems,countItem} from '../src/game/alchemy/inventory.ts';
import {newTrade} from '../src/game/systems/trade.ts';
import {migrateSave,validSave} from '../src/game/systems/save-schema.ts';
const fresh=()=>({...newAlchemy(),progression:newProgression()});
const saleTrade=()=>({...newTrade(1,100),orders:[{id:'one',status:'sold'}]});
test('all 12 recipes have acyclic reachable progression prerequisites, no full lock reveal',()=>{
 assert.deepEqual(Object.keys(recipeTree).sort(),recipes.map(r=>r.id).sort());
 const descend=(id,seen=[])=>{assert.ok(!seen.includes(id));for(const parent of recipeTree[id].parents){assert.ok(recipeTree[parent]);descend(parent,[...seen,id])}};
 for(const id of Object.keys(recipeTree))descend(id);
 const view=progressionView(fresh());
 assert.equal(view.stage,'apprentice');assert.deepEqual(view.methods,['whole']);assert.equal(view.maxIngredients,2);assert.equal(view.goal.recipe,'healing');
 assert.equal(view.recipes.filter(r=>r.status!=='unknown').length,1);assert.ok(view.recipes.filter(r=>r.status==='unknown').every(r=>!r.clues.length));
});
test('healing discovery and real sale open studies; tutorial skipping does not authorize or invent progress',()=>{
 let a=fresh();assert.equal(setTutorial(a,'advance').progression.tutorial.step,'gather');
 a=setTutorial(a,'skip');assert.equal(progressionView(a).stage,'apprentice');assert.equal(studyIngredient(a,'silverleaf').ok,true);
 a=advanceProgression({...a,discovered:['healing']});assert.equal(a.progression.tutorial.step,'grimoire');assert.equal(progressionView(a).stage,'apprentice');
 a=advanceProgression(a,saleTrade());assert.equal(a.progression.stage,'journeyman');assert.equal(a.progression.tutorial.completed,true);
 assert.ok(progressionView(a).methods.includes('ground'));assert.ok(!progressionView(a).methods.includes('extract'));assert.equal(progressionView(a).maxIngredients,3);
 assert.equal(setTutorial(a,'repeat').progression.tutorial.completed,false);
});
test('research sample reveals property once, consumes no stock, unknown recipe does not leak composition',()=>{
 let a=advanceProgression({...fresh(),discovered:['healing']},saleTrade());
 const before=JSON.stringify(a.chest);const study=studyIngredient(a,'silverleaf');assert.ok(study.ok);assert.equal(JSON.stringify(study.progress.chest),before);assert.deepEqual(knownProperties(study.progress,'silverleaf'),['heal','cleanse']);assert.equal(studyIngredient(study.progress,'silverleaf').ok,false);
 assert.equal(studyRecipe(a,'curse-removal').ok,false);const r=studyRecipe(a,'mana-restoration');assert.ok(r.ok);assert.equal(progressionView(r.progress).recipes.find(x=>x.id==='mana-restoration').status,'researching');assert.ok(!r.progress.discovered.includes('mana-restoration'));
 a=selectGoal(r.progress,'mana-restoration');assert.equal(progressionView(a).goal.recipe,'mana-restoration');assert.ok(compositionHint(study.progress,['silverleaf']).some(x=>x.includes('очищающее')));
});
test('distinct experiments give one property, same fingerprint cannot farm discoveries',()=>{
 let a=fresh();const input={base:'water',ingredients:['silverleaf','amber-resin'],temperature:60,mixing:50};
 let b=recordExperiment(a,{...a,discovered:['healing']},input,'healing',50);
 assert.equal(Object.values(b.properties).flat().length,1);assert.deepEqual(b.progression.successful,['healing']);
 const c=recordExperiment(b,b,input,'healing',70);assert.deepEqual(c.properties,b.properties);assert.equal(c.progression.experiments.length,1);
 const d=recordExperiment(c,c,{...input,ingredients:['amber-resin','silverleaf']});assert.equal(Object.values(d.properties).flat().length,2);
});
test('advanced stages require varied recipe/property/trade milestones, then remain open',()=>{
 const t={...saleTrade(),trust:{agata:25}};let a=advanceProgression({...fresh(),discovered:['healing','venom','mana-restoration'],properties:{silverleaf:['cleanse'],'amber-resin':['stability']}},t);
 assert.equal(a.progression.stage,'alchemist');assert.ok(progressionView(a).methods.includes('dried'));
 a=advanceProgression({...a,discovered:['healing','venom','mana-restoration','antidote','magic-ward','peaceful-sleep'],properties:{...a.properties,'moon-cap':['mana'],firebloom:['strength'],witchthorn:['weaken']},progression:{...a.progression,successful:['healing','venom','mana-restoration']}},t);
 assert.equal(a.progression.stage,'master');assert.ok(progressionView(a).methods.includes('extract'));assert.equal(advanceProgression(a).progression.stage,'master');
 assert.equal(grantKnowledge(a,'curse-removal','order').progression.studies['curse-removal'][0],'order');
});
test('v4 migration preserves old state and tools, v5 protects progression shape',()=>{
 const a=fresh();delete a.progression;a.discovered=['healing','curse-removal'];
 const old={version:4,day:1,minute:480,position:{x:1,y:2},gold:100,volume:.5,objects:{},revision:2,alchemy:a,trade:newTrade(1,100)};
 const next=migrateSave(old);assert.equal(next.version,5);assert.equal(next.revision,2);assert.deepEqual(next.alchemy.discovered,a.discovered);assert.deepEqual(next.trade,old.trade);assert.deepEqual(next.alchemy.chest,a.chest);assert.ok(progressionView(next.alchemy).methods.includes('extract'));
 assert.ok(validSave(next));assert.ok(validProgression(next.alchemy.progression));assert.equal(validSave({...next,alchemy:{...next.alchemy,progression:{...next.alchemy.progression,stage:'bad'}}}),false);
});

test('basic study available from start, review can advance despite existing sales, advanced base only after unlock',()=>{
 let a=fresh();assert.ok(studyIngredient(a,'silverleaf').ok);assert.equal(progressionView(a).bases.includes('moon-water'),false);
 a=advanceProgression({...a,discovered:['healing']},saleTrade());assert.equal(a.progression.tutorial.completed,true);
 a=advanceProgression(setTutorial(a,'repeat'),saleTrade());assert.equal(a.progression.tutorial.step,'gather');assert.equal(a.progression.tutorial.reviewing,true);
 for(let i=0;i<4;i++)a=advanceProgression(setTutorial(a,'advance'),saleTrade());
 assert.equal(a.progression.tutorial.completed,true);
 a={...a,progression:{...a.progression,stage:'alchemist'}};assert.ok(progressionView(a).bases.includes('moon-water'));
});
test('catalyst crafting only advanced; consumes split residue atomically; insufficient never mutates',()=>{
 let a=fresh();a.bag=addItems(a.bag,{id:'alchemy-residue',quantity:1});a.chest=addItems(a.chest,{id:'alchemy-residue',quantity:2});
 assert.equal(craftCatalyst(a).ok,false);a={...a,progression:{...a.progression,stage:'alchemist'}};
 const next=craftCatalyst(a);assert.ok(next.ok);assert.equal(countItem(next.progress.bag,'residue-catalyst'),1);assert.equal(countItem(next.progress.bag,'alchemy-residue')+countItem(next.progress.chest,'alchemy-residue'),0);
 assert.equal(countItem(a.bag,'alchemy-residue')+countItem(a.chest,'alchemy-residue'),3);assert.equal(craftCatalyst(next.progress).progress,next.progress);
});
