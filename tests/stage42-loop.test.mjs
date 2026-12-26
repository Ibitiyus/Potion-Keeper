import test from 'node:test';
import assert from 'node:assert/strict';
import {brew,newAlchemy,previewReaction,quickBrew} from '../src/game/alchemy/brewing.ts';
import {advanceProgression,progressionView,selectGoal,setTutorial} from '../src/game/alchemy/progression.ts';
import {studyIngredient,studyRecipe} from '../src/game/alchemy/research.ts';
import {buyUpgrade,newTrade,openShop,sellOffer,tradeSummary} from '../src/game/systems/trade.ts';
import {resolveUnstableBrew} from '../src/game/alchemy/residue.ts';
import {countItem} from '../src/game/alchemy/inventory.ts';
import {migrateSave,validSave} from '../src/game/systems/save-schema.ts';
const cook=(a,ingredients,method='whole')=>{
 const input={base:'water',ingredients,method,simulationVersion:2,temperature:55,mixing:0,actions:[]};let state=previewReaction(a,input);
 while(!state.ready&&!state.critical&&input.actions.length<720){input.actions.push({heat:Math.max(0,Math.min(100,(state.target-20)/.8)),stir:[65,0,65,0][state.stage]});state=previewReaction(a,input)}
 assert.ok(state.ready||state.critical);return brew(a,input);
};

test('new player follows Agata, brews from chest, sells, researches, experiments, recycles, upgrades, restores without dupes',()=>{
 let alchemy=newAlchemy(),gold=100,trade=newTrade(1,gold);
 assert.equal(progressionView(alchemy,trade).goal.id,'tutorial-gather');
 const first=cook(alchemy,['silverleaf','amber-resin']);assert.ok(first.ok&&first.discovered);assert.equal(first.potion.id,'healing');
 alchemy=advanceProgression(first.progress,trade);assert.equal(alchemy.progression.tutorial.step,'grimoire');
 alchemy=setTutorial(alchemy,'advance');assert.equal(alchemy.progression.tutorial.step,'sell');
 trade=openShop(trade,alchemy,480);const order=trade.orders[0];assert.equal(order.customerId,'agata');assert.equal(order.product,'healing');
 const slot=alchemy.bag.findIndex(x=>x?.id==='healing');const sale=sellOffer({trade,alchemy,gold},order.id,'bag',slot,100,order.arrival);assert.ok(sale.ok,sale.reason);
 alchemy=advanceProgression(sale.alchemy,sale.trade);trade=sale.trade;gold=sale.gold;
 assert.equal(progressionView(alchemy,trade).stage,'journeyman');assert.equal(countItem(alchemy.bag,'healing'),0);assert.equal(alchemy.progression.tutorial.completed,true);assert.ok(gold>100);
 const property=studyIngredient(alchemy,'moon-cap',trade);assert.ok(property.ok);alchemy=property.progress;assert.ok(alchemy.properties['moon-cap'].includes('mana'));
 const research=studyRecipe(alchemy,'mana-restoration',trade);assert.ok(research.ok);alchemy=selectGoal(research.progress,'mana-restoration',trade);assert.equal(progressionView(alchemy,trade).goal.recipe,'mana-restoration');
 const discovered=cook(alchemy,['moon-cap','azure-crystal'],'ground');assert.ok(discovered.ok&&discovered.potion.id==='mana-restoration'&&discovered.discovered);alchemy=advanceProgression(discovered.progress,trade);
 const fail=cook(alchemy,['silverleaf','silverleaf']);assert.ok(fail.ok&&fail.potion.id==='unstable-mixture');assert.equal(countItem(fail.progress.bag,'unstable-mixture'),0);
 const recycled=resolveUnstableBrew(fail.progress,fail.potion,'recycle');assert.ok(recycled);assert.equal(countItem(recycled.bag,'alchemy-residue'),1);alchemy=advanceProgression(recycled,trade);
 const quick=quickBrew(alchemy,'healing');assert.ok(quick.ok);alchemy=quick.progress;
 // A first sale often covers the basic thermometer; if not, another real sale does.
 const second=trade.orders.find(o=>o.status==='waiting'&&o.product==='healing');if(second&&gold<120){const sold=sellOffer({trade,alchemy,gold},second.id,'bag',alchemy.bag.findIndex(x=>x?.id==='healing'),100,second.arrival);assert.ok(sold.ok,sold.reason);alchemy=sold.alchemy;gold=sold.gold;trade=sold.trade;}
 const upgraded=buyUpgrade({trade,alchemy,gold},'thermometer');assert.ok(upgraded.ok,upgraded.reason);alchemy=advanceProgression(upgraded.alchemy,upgraded.trade);trade=upgraded.trade;gold=upgraded.gold;assert.ok(trade.upgrades.includes('thermometer'));assert.equal(trade.startGold+tradeSummary(trade).net,gold);
 const snapshot={version:5,day:1,minute:480,position:{x:386,y:244},gold,volume:.5,objects:{},revision:1,alchemy,trade};
 assert.ok(validSave(snapshot));assert.deepEqual(migrateSave(structuredClone(snapshot)),snapshot);
});

test('continuous experiments report the property actually recorded in the result',()=>{
 const a=newAlchemy(),result=cook(a,['silverleaf','amber-resin']);
 assert.ok(result.ok);
 const gained=Object.values(result.progress.properties).flat();
 assert.ok(gained.length>0);
 assert.ok(result.analysis.some(line=>line.startsWith('Новые свойства:')));
});
