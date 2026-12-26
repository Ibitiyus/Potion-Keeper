import test from 'node:test';
import assert from 'node:assert/strict';
import { emptySlots, addItems, countItem } from '../src/game/alchemy/inventory.ts';
import { newAlchemy, brew } from '../src/game/alchemy/brewing.ts';
import { newProgression } from '../src/game/alchemy/progression.ts';
import { recipeById } from '../src/game/alchemy/catalog.ts';
import { purchase, priceOf, supplyAvailability, supplyBatch } from '../src/game/systems/supplier.ts';
import { newTrade, openShop, buyUpgrade, claimSupplies, supplyAidAvailability, quoteOffer, sellOffer, nextTradeDay, marketValue, validTrade } from '../src/game/systems/trade.ts';

test('novice only receives a healing request from Agata, even with no stock and no discovered formula',()=>{
 let a=newAlchemy();
 const trade=openShop(newTrade(1,100),a,480);
 assert.equal(trade.orders[0].customerId,'agata');
 assert.ok(trade.orders.every(o=>o.product==='healing'&&o.quantity===1&&o.minQuality===20&&['potion','symptom'].includes(o.type)));
 assert.equal(trade.orders[0].knowledge,'peaceful-sleep');assert.ok(validTrade(trade));
 assert.ok(trade.orders.every(o=>o.customerId!=='faceless'));
});
test('first healing sale advances progression and gives a research clue, not an already-learned formula',()=>{
 let a=newAlchemy();a={...a,bag:a.chest,chest:a.bag};const r=recipeById.get('healing');
 const result=brew(a,{base:r.base,ingredients:r.ingredients,temperature:r.temperature,mixing:100});assert.ok(result.ok);
 a=result.progress;
 const gold=100;const trade=openShop(newTrade(1,gold),a,480),order=trade.orders[0];
 const slot=a.bag.findIndex(s=>s?.id==='healing');const ctx={trade,alchemy:a,gold};
 const quote=quoteOffer(ctx,order.id,'bag',slot,100,480);assert.ok(quote.accepted);
 const sold=sellOffer(ctx,order.id,'bag',slot,100,480);assert.ok(sold.ok);
 assert.ok(sold.gold>gold);assert.equal(sold.alchemy.progression.stage,'journeyman');
 assert.ok(sold.alchemy.progression.studies['peaceful-sleep'].includes('order'));
 assert.ok(!sold.alchemy.discovered.includes('peaceful-sleep'));
 assert.equal(sellOffer(sold,order.id,'bag',slot,100,480).ok,false);
});
test('only learned formulas and actually held stock are sold in a developed shop',()=>{
 const a={...newAlchemy(),progression:{...newProgression(),stage:'alchemist'},discovered:['healing','peaceful-sleep']};
 for(let day=2;day<8;day++){
  const t=openShop(newTrade(day,100),a,480);
  assert.ok(t.orders.length);
  assert.ok(t.orders.every(o=>a.discovered.includes(o.product)&&o.type!=='combined'&&o.type!=='urgent'&&o.quantity===1));
 }
});
test('emergency aid works even with too little positive gold; gives only missing material, never duplicate',()=>{
 let a={...newAlchemy(),bag:emptySlots(24),chest:emptySlots(24)};
 a={...a,bag:addItems(a.bag,{id:'water',quantity:1})};
 const ctx={alchemy:a,trade:newTrade(1,1),gold:1},avail=supplyAidAvailability(ctx);
 assert.ok(avail.ok);assert.deepEqual(avail.missing.sort(),['amber-resin','silverleaf']);
 const aid=claimSupplies(ctx);assert.ok(aid.ok);
 assert.equal(aid.gold,1);assert.equal(countItem(aid.alchemy.bag,'water'),1);
 assert.equal(countItem(aid.alchemy.bag,'silverleaf'),1);assert.equal(claimSupplies(aid).ok,false);
 assert.equal(claimSupplies({...ctx,gold:100,trade:newTrade(1,100)}).ok,false);
 const next=nextTradeDay(aid.trade,2,aid.gold);assert.equal(claimSupplies({...aid,trade:next}).ok,false);
});
test('supplier has truthful quantities, single rare limit, less stable rare lots, and prevents invalid numbers or overspend',()=>{
 const a=newAlchemy(),p=purchase(a,100,1,'silverleaf','common',3);assert.ok(p);
 assert.equal(p.gold,100-3*priceOf('silverleaf','common'));assert.equal(countItem(p.progress.bag,'silverleaf'),3);
 assert.equal(p.progress.purchases[0].cost,3*priceOf('silverleaf','common'));
 assert.equal(purchase(a,100,1,'silverleaf','rare',2),undefined);
 assert.equal(purchase(a,100,1,'silverleaf','common',-1),undefined);
 assert.equal(purchase(a,100,1,'silverleaf','common',1.5),undefined);
 assert.equal(purchase(a,0,1,'silverleaf','common'),undefined);
 assert.ok(supplyBatch('rare').saturation>supplyBatch('fine').saturation);
 assert.ok(supplyBatch('rare').stability<supplyBatch('fine').stability);
 assert.ok(!supplyAvailability(a,100,1,'moon-water','common').ok);
 const advanced={...a,progression:{...newProgression(),stage:'alchemist'}};
 assert.ok(supplyAvailability(advanced,100,1,'moon-water','common').ok);
 assert.ok(!supplyAvailability(advanced,100,1,'moon-water','rare').ok);
 const base=purchase(advanced,100,1,'moon-water','common',2);assert.ok(base);
 assert.equal(base.progress.bag.find(s=>s?.id==='moon-water').batch,undefined);
});
test('basic healing price leaves funds to experiment, and advanced equipment gates are not retroactive',()=>{
 const a=newAlchemy(),r=recipeById.get('healing');const bag=a.chest;const b=brew({...a,bag,chest:a.bag},{...r,ingredients:r.ingredients,temperature:r.temperature,mixing:100});assert.ok(b.ok);
 const cost=priceOf('water','common')+priceOf('silverleaf','common')+priceOf('amber-resin','common');
 assert.ok(marketValue(b.potion)>cost);
 const ctx={trade:newTrade(1,500),alchemy:a,gold:500};
 assert.equal(buyUpgrade(ctx,'analyzer').ok,false);assert.ok(buyUpgrade(ctx,'thermometer').ok);
 assert.equal(buyUpgrade({...ctx,alchemy:{...a,progression:newProgression(true)}},'analyzer').ok,true);
});
