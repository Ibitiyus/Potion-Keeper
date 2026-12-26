import test from 'node:test';
import assert from 'node:assert/strict';
import { newAlchemy, brew } from '../src/game/alchemy/brewing.ts';
import { addItems, emptySlots, countItem } from '../src/game/alchemy/inventory.ts';
import { recipeById } from '../src/game/alchemy/catalog.ts';
import { newProgression } from '../src/game/alchemy/progression.ts';
import { newTrade, openShop, closeShop, advanceTrade, nextTradeDay, selectVisibleCustomers, reputationLabel, validTrade,
  marketValue, quoteOffer, sellOffer, deferOrder, rejectOrder, stockDisplay, setDisplayPrice, takeDisplay, buyUpgrade, recordPurchase,
  tradeSummary, claimSupplies, recordBrew } from '../src/game/systems/trade.ts';

function fixture(day=1) {
  let a=newAlchemy(); const r=recipeById.get('healing');
  a={...a,bag:a.chest,chest:a.bag};
  const b=brew(a,{base:r.base,ingredients:r.ingredients,temperature:r.temperature,mixing:100});
  assert.ok(b.ok); const index=b.progress.bag.findIndex(s=>s?.potion);
  const gold=100; const t=openShop(newTrade(day,gold),b.progress,480);
  return {c:{trade:t,alchemy:b.progress,gold},index,order:t.orders[0],potion:b.potion};
}
test('opening produces a deterministic daily schedule, first buyer can use an actual potion',()=>{
  const {c,order}=fixture();
  assert.ok(validTrade(c.trade));assert.deepEqual(fixture().c.trade,c.trade);
  assert.equal(c.trade.orders.length,3); assert.equal(order.product,'healing');
  assert.equal(selectVisibleCustomers(c.trade,1,480).length,1);assert.equal(c.trade.visits.agata,1);
  assert.equal(selectVisibleCustomers(c.trade,2,480).length,0);
  assert.deepEqual(openShop(c.trade,c.alchemy,481),c.trade);
});
test('refused offer is deterministic and never removes a product; sale is indivisible and non-repeatable',()=>{
  const {c,order,index,potion}=fixture();const snapshot=structuredClone(c);
  const refusal=quoteOffer(c,order.id,'bag',index,150,480);
  assert.equal(refusal.accepted,false);assert.deepEqual(quoteOffer(c,order.id,'bag',index,150,480),refusal);
  assert.equal(sellOffer(c,order.id,'bag',index,150,480).ok,false); assert.deepEqual(snapshot,c);
  const q=quoteOffer(c,order.id,'bag',index,100,480);assert.ok(q.accepted);
  const sold=sellOffer(c,order.id,'bag',index,100,480);assert.ok(sold.ok);
  assert.equal(sold.gold-c.gold,q.price);assert.equal(countItem(sold.alchemy.bag,potion.id),0);
  assert.equal(sold.trade.trust.agata,4);assert.equal(sold.trade.reputation,5);
  assert.equal(sellOffer(sold,order.id,'bag',index,100,480).ok,false);assert.equal(sold.trade.journal.length,1);
  assert.ok(validTrade(JSON.parse(JSON.stringify(sold.trade))));
});
test('display transfers reserve exact stock, keep listed price, and never lose a potion in a full bag',()=>{
  const {c,order,index,potion}=fixture();
  const added=stockDisplay(c,index,1,80);assert.ok(added.ok);assert.equal(added.alchemy.bag[index],null);
  assert.deepEqual(added.trade.display[0].stack,potion);assert.equal(stockDisplay(added,index,1,80).ok,false);
  const tooFull={...added,alchemy:{...added.alchemy,bag:Array(24).fill({id:'water',quantity:1})}};
  assert.equal(takeDisplay(tooFull,0,1).ok,false);
  const returned=takeDisplay(added,0,1);assert.ok(returned.ok);assert.equal(returned.trade.display[0],null);
  assert.equal(countItem(returned.alchemy.bag,potion.id),1);assert.equal(setDisplayPrice(added,0,190).ok,false);
  const changed=setDisplayPrice(added,0,100);const deal=sellOffer(changed,order.id,'display',0,70,480);
  assert.ok(deal.ok);assert.equal(deal.trade.display[0],null);assert.equal(deal.gold,100+marketValue(potion));
});
test('closing stops new arrivals immediately; reopened shop never regenerates resolved orders',()=>{
  const {c,order}=fixture();let t=closeShop(c.trade,480);
  assert.equal(t.status,'closing');assert.equal(selectVisibleCustomers(t,1,600).length,1);
  const no=rejectOrder({...c,trade:t},order.id,600);assert.ok(no.ok);t=no.trade;assert.equal(t.status,'closed');
  t=openShop(t,c.alchemy,610);assert.equal(t.orders.length,3);
  assert.equal(selectVisibleCustomers(t,1,610).length,1);assert.equal(t.orders[0].status,'declined');
});
test('deferral survives reload, returns the next day, and never duplicates reward or permits infinite deferral',()=>{
  const {c,order,index}=fixture();const deferred=deferOrder(c,order.id,480);assert.ok(deferred.ok);
  let t=nextTradeDay(deferred.trade,2,c.gold);assert.ok(validTrade(t));assert.equal(t.history[0].order.status,'deferred');
  t=openShop(t,c.alchemy,480);assert.equal(selectVisibleCustomers(t,2,480)[0].id,order.id);
  assert.equal(deferOrder({...c,trade:t},order.id,480).ok,false);
  const sold=sellOffer({...c,trade:t},order.id,'bag',index,100,480);assert.ok(sold.ok);
  t=nextTradeDay(sold.trade,3,sold.gold);assert.equal(t.orders.length,0);assert.ok(t.history.some(h=>h.order.status==='sold'));
});
test('late opening does not pile up daytime visits at midnight, night trader only arrives at night',()=>{
  const {c}=fixture(2);
  assert.equal(selectVisibleCustomers(c.trade,2,1200).some(o=>o.archetype==='faceless'),false,'Ученику не дают ночной сложный заказ');
  c.alchemy={...c.alchemy,progression:newProgression(true)};
  c.trade=openShop(newTrade(2,c.gold),c.alchemy,480);
  assert.equal(selectVisibleCustomers(c.trade,2,900).some(o=>o.archetype==='faceless'),false);
  assert.equal(selectVisibleCustomers(c.trade,2,1200).some(o=>o.archetype==='faceless'),true);
  const t=openShop(newTrade(1,0),c.alchemy,1439);assert.equal(t.orders.length,1);
  assert.equal(advanceTrade(t,1439),t);
});
test('summary distinguishes gross revenue, spending and rewards; upgrades cannot double-purchase',()=>{
  const {c,index,order}=fixture();const sold=sellOffer(c,order.id,'bag',index,100,480);
  let t=recordPurchase(sold.trade,8,'seq-1');t=recordPurchase(t,8,'seq-1');
  t=recordBrew(t,87,true,1);const rich={...sold,gold:1000,trade:t};const chest=buyUpgrade(rich,'chest');assert.ok(chest.ok);
  assert.equal(chest.alchemy.chest.length,c.alchemy.chest.length+24);assert.equal(chest.gold,750);
  assert.equal(buyUpgrade(chest,'chest').ok,false);assert.equal(buyUpgrade(chest,'greenhouse').ok,false);
  const disp=buyUpgrade(chest,'display');assert.equal(disp.trade.display.length,12);assert.ok(validTrade(disp.trade));
  const s=tradeSummary(disp.trade);assert.equal(s.visits,1);assert.equal(s.sold,1);assert.equal(s.ingredients,8);
  assert.equal(s.improvements,450);assert.equal(s.net,s.revenue-458);assert.equal(s.recipes,1);assert.equal(s.mastery,1);assert.equal(s.bestBrew,87);
  assert.equal(reputationLabel(100),'Местный травник');assert.equal(reputationLabel(1000),'Легенда королевства');
});
test('safety net only if no sale or brew is possible, once per day; invalid persisted data fails validation',()=>{
  const {c}=fixture();assert.equal(claimSupplies({...c,gold:0}).ok,false);
  const empty={alchemy:{...c.alchemy,bag:emptySlots(24),chest:emptySlots(24)},gold:0,trade:newTrade(1,0)};
  const aid=claimSupplies(empty);assert.ok(aid.ok);assert.equal(claimSupplies({...empty,trade:aid.trade}).ok,false);
  assert.ok(validTrade(aid.trade));assert.equal(validTrade({...aid.trade,display:[]}),false);
  assert.equal(validTrade({...aid.trade,orders:[{}]}),false);assert.equal(validTrade({...aid.trade,trust:{}}),false);
  assert.equal(validTrade({...aid.trade,journal:[{id:'xx',day:1,kind:'sale',amount:-25}]}),false);
});
test('specific reaction properties affect market value and order fitness; alternatives make budget-sensitive substitutes',()=>{
  const {c,order,index,potion}=fixture();
  const stats=potion.potion, good={...potion,potion:{...stats,details:{purity:95,stability:95,toxicity:0,saturation:75}}};
  const bad={...potion,potion:{...stats,details:{purity:30,stability:20,toxicity:75,saturation:75,sideEffect:'drowsy'}}};
  assert.ok(marketValue(good)>marketValue(bad));
  const safe={...order,type:'safe',safe:true};
  const offer=(stack,o,p)=>quoteOffer({...c,trade:{...c.trade,orders:[o]},alchemy:{...c.alchemy,bag:[stack]}},o.id,'bag',0,p,480);
  assert.ok(offer(good,safe,100).accepted);assert.equal(offer(bad,safe,70).accepted,false);
  const symptom={...order,type:'symptom',requiredEffects:['cleanse'],alternatives:['heal']};
  assert.ok(offer(good,symptom,70).accepted);assert.equal(offer(good,symptom,150).accepted,false);
  const weak={...order,type:'power',minPower:stats.effect.power+1};assert.equal(offer(good,weak,70).accepted,false);
  const wrong=sellOffer(c,'1-2','bag',index,100,480);assert.equal(wrong.ok,false);
});
test('a late reopened urgent order receives its real hour; rare source batches earn a small capped premium',()=>{
  const {c,order,potion}=fixture();const o={...order,id:'1-6',type:'urgent',arrival:550,deadline:610,status:'paused',visited:false};
  const t=openShop({...c.trade,status:'closed',orders:[o]},c.alchemy,900);
  assert.equal(t.orders[0].deadline,960);assert.equal(selectVisibleCustomers(t,1,920).length,1);
  assert.equal(advanceTrade(t,961).orders[0].status,'expired');
  const grade=(n)=>({...potion,potion:{...potion.potion,details:{purity:50,stability:50,saturation:50,toxicity:0,componentRarity:n}}});
  assert.ok(marketValue(grade(100))>marketValue(grade(0)));assert.ok(marketValue(grade(100))<marketValue(grade(0))*1.13);
});
