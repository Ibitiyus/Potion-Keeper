import data from '../../data/trade.json' with { type: 'json' };
import type { AlchemyProgress } from '../alchemy/brewing.ts';
import { masteryRank } from '../alchemy/mastery.ts';
import { countItem, addItems, remainingStack, validStack, type PotionDetails, type Stack } from '../alchemy/inventory.ts';
import { integer, itemById, effectById, record, recipes, recipeById } from '../alchemy/catalog.ts';

export const CUSTOMERS = data.customers;
export const UPGRADES = data.upgrades;
export const customerById = new Map(CUSTOMERS.map(c => [c.id, c]));
const kinds = ['potion', 'symptom', 'quality', 'power', 'duration', 'safe', 'combined', 'bulk', 'urgent', 'tomorrow'] as const;
type Kind = typeof kinds[number];
type Status = 'waiting' | 'paused' | 'sold' | 'declined' | 'expired' | 'deferred';
export interface Order {
  id:string; customerId:string; type:Kind; description:string; product:string; requiredEffects:string[]; alternatives:string[];
  minQuality:number; minPower:number; minSeconds:number; safe:boolean; quantity:number; budget:number; reward:number;
  arrival:number; dueDay:number; deadline:number; status:Status; visited:boolean; deferredOnce:boolean; optional:boolean;
}
interface Entry {id:string; day:number; kind:'sale'|'ingredients'|'improvement'|'reward'; amount:number}
interface Listed {stack:Stack; percent:number}
export interface TradeState {
  day:number; status:'closed'|'open'|'closing'; reputation:number; startReputation:number; startGold:number;
  trust:Record<string,number>; visits:Record<string,number>; upgrades:string[]; orders:Order[];
  history:{day:number;order:Order}[]; display:(Listed|null)[]; journal:Entry[]; bestBrew:number; recipes:number; mastery:number;
}
export interface TradeContext {trade:TradeState; alchemy:AlchemyProgress; gold:number}
export interface TradeResult extends TradeContext {ok:boolean; reason:string}
export type OfferSource = 'bag'|'display';
export const hasUpgrade = (t:TradeState, id:string) => t.upgrades.includes(id);
export const reputationLabel = (n:number) => n>=1000?'Легенда королевства':n>=500?'Мастер алхимии':n>=250?'Уважаемый алхимик':n>=100?'Местный травник':'Неизвестный алхимик';
const zeroByNpc = () => Object.fromEntries(CUSTOMERS.map(c=>[c.id,0]));
export const newTrade = (day:number,gold:number):TradeState => ({day,startGold:gold,startReputation:0,status:'closed',reputation:0,
  trust:zeroByNpc(),visits:zeroByNpc(),upgrades:[],orders:[],history:[],display:Array(6).fill(null),journal:[],bestBrew:0,recipes:0,mastery:0});
const minuteOf = (n:number) => Math.min(1439,Math.max(0,Math.floor(n)));
const goodMinute = (n:number) => Number.isFinite(n) && n>=0 && n<1440;
const clamp = (n:number,a:number,b:number) => Math.min(b,Math.max(a,n));
const nice = (id:string) => itemById.get(id)?.name ?? id;
const amountLeft = (slots:(Stack|null)[],id:string) => countItem(slots,id);
const symptoms:Record<string,string> = data.symptoms;

function createOrders(t:TradeState,a:AlchemyProgress,minute:number):Order[] {
  const available=[...a.bag,...a.chest];
  const ready=[...available,...t.display.map(x=>x?.stack??null)].filter((s):s is Stack=>!!s&&marketValue(s)>0);
  const inStock=recipes.filter(r=>ready.some(s=>s.id===r.product));
  const possible=recipes.filter(r=>[r.base,...r.ingredients].every(id=>amountLeft(available,id)>0));
  const known=possible.filter(r=>a.discovered.includes(r.id));
  const options=inStock.length?[...new Set([...inStock,...known])]:known.length?known:possible.length?possible:[recipes[0]];
  const count=data.minimumVisitors+((t.day-1)%data.visitorVariation)+(hasUpgrade(t,'sign')?1:0);
  const visitors=['agata','edgar','corvus','mira'];
  const output:Order[]=[];
  for(let i=0;i<count;i++) {
    // At most one night customer. A late opening still presents feasible ordinary orders immediately.
    const npc=customerById.get(i===count-1 && (t.day%2===0||minute>=data.nightStart)?'faceless':visitors[(t.day+i-1)%visitors.length])!;
    const pool=i===0&&inStock.length?inStock:options;
    const fav=pool.filter(r=>npc.effects.includes(r.effect.id));
    const pick=fav.length?fav:pool;
    const r=pick[(t.day+i-1)%pick.length], effect=r.effect.id;
    const skilled=masteryRank(a.mastery?.[r.id],a.discovered.includes(r.id))>=2 || t.reputation>=50 || t.trust[npc.id]>=15;
    let type:Kind=kinds[(t.day-1+i)%kinds.length];
    if(type==='combined' && (!skilled||!inStock.length)) type='symptom';
    if(type==='duration' && !r.effect.seconds) type='power';
    if(type==='power' && !r.effect.power) type='quality';
    if(minute+i*data.arrivalInterval>1439) break;
    const arrival=minuteOf(Math.max(minute+i*data.arrivalInterval,npc.id==='faceless'?data.nightStart:0));
    const minQuality=type==='quality'?(skilled?65:35):20;
    const minPower=type==='power'?Math.max(1,Math.floor(r.effect.power*(skilled?.65:.3))):0;
    const minSeconds=type==='duration'?Math.max(1,Math.round(r.effect.seconds*(skilled?.65:.3))):0;
    const quantity=type==='bulk'?2:1;
    const combined=ready.find(x=>x.id===r.product && x.potion?.details?.secondary)?.potion?.details?.secondary ??
      inStock.find(x=>x.effect.id!==effect)?.effect.id ?? (effect==='heal'?'ward':'heal');
    const requiredEffects=type==='combined'?[effect,combined]:[effect];
    const alternative:Record<string,string>={heal:'cleanse',ward:'invisible',mana:'magic',spirit:'remove-curse',cleanse:'heal'};
    let description=type==='symptom'?symptoms[effect]:nice(r.product);
    if(type==='quality') description+=' · качество от '+minQuality;
    if(type==='power') description+=' · сила от '+minPower;
    if(type==='duration') description+=' · эффект от '+minSeconds+' с';
    if(type==='bulk') description+=' · нужны две одинаковые склянки';
    if(type==='safe') description+=' · без побочных эффектов';
    if(type==='combined') description+=' · нужен второй эффект: '+(effectById.get(combined)?.name??combined);
    if(type==='urgent') description+=' · в течение часа';
    if(type==='tomorrow') description+=' · можно принести завтра';
    const budget=(Math.max(npc.budget,Math.ceil(itemById.get(r.product)!.baseValue*1.25))+Math.floor(t.trust[npc.id]/5))*quantity;
    output.push({id:t.day+'-'+i,customerId:npc.id,type,description,product:r.product,requiredEffects,alternatives:type==='symptom'&&alternative[effect]?[alternative[effect]]:[],
      quantity,minQuality,minPower,minSeconds,safe:type==='safe',reward:type==='combined'?12:type==='urgent'?5:0,budget,arrival,dueDay:t.day+(type==='tomorrow'?1:0),
      deadline:type==='urgent'?Math.min(1439,arrival+60):1439,status:'waiting',visited:false,deferredOnce:false,optional:type==='combined'||(!ready.some(s=>s.id===r.product && s.quantity>=quantity && s.potion!.quality>=minQuality) && ![r.base,...r.ingredients].every(id=>amountLeft(available,id)>=quantity))});
  }
  return output;
}
export function advanceTrade(t:TradeState, minute:number):TradeState {
  if(!goodMinute(minute)||t.status==='closed') return t;
  let changed=false; const visits={...t.visits};
  const orders=t.orders.map(o=>{
    if(o.status!=='waiting'||o.arrival>minute) return o;
    let next=o;
    if(!next.visited){next={...next,visited:true};visits[o.customerId]++;changed=true;}
    if(o.dueDay<t.day || (o.dueDay===t.day && Math.floor(minute)>o.deadline)) {next={...next,status:'expired'};changed=true;}
    return next;
  });
  const status=t.status==='closing'&&!orders.some(o=>o.status==='waiting')?'closed':t.status;
  return !changed&&status===t.status?t:{...t,status,orders,visits};
}
export function openShop(t:TradeState,a:AlchemyProgress,minute:number):TradeState {
  if(t.status!=='closed'||!goodMinute(minute)) return t;
  const m=minuteOf(minute);
  const alreadyGenerated=t.orders.some(o=>o.id.startsWith(t.day+'-'));
  let n=0;
  const carry=t.orders.map(o=>{
    if(o.status!=='paused') return o;
    const time=Math.max(m+n++*data.arrivalInterval,o.customerId==='faceless'?data.nightStart:0);
    return time>1439?o:{...o,status:'waiting' as const,arrival:time,deadline:o.type==='urgent'?Math.min(1439,time+60):o.deadline};
  });
  const orders=alreadyGenerated?carry:[...carry,...createOrders(t,a,m)];
  return advanceTrade({...t,status:'open',orders},m);
}
export function closeShop(t:TradeState,minute:number):TradeState {
  if(t.status!=='open'||!goodMinute(minute)) return t;
  const current=advanceTrade(t,minute);
  const orders=current.orders.map(o=>o.status==='waiting'&&!o.visited?{...o,status:'paused' as const}:o);
  return {...current,orders,status:orders.some(o=>o.status==='waiting')?'closing':'closed'};
}
export function nextTradeDay(t:TradeState,day:number,gold:number):TradeState {
  if(day!==t.day+1 || !integer(gold,0)) return t;
  // Only delayed / next-day requests carry; an ordinary new day starts with the door closed.
  const orders=t.orders.filter(o=>(o.status==='deferred'||o.type==='tomorrow'&&o.visited&&o.status==='waiting')&&o.dueDay>=day)
    .map(o=>({...o,status:'paused' as const,visited:false,arrival:480,deadline:1439}));
  const history=[...t.history,...t.orders.filter(o=>o.visited).map(order=>({day:t.day,order:order.status==='waiting'?
    {...order,status:orders.some(o=>o.id===order.id)?'deferred' as const:'expired' as const}:order}))];
  return {...t,day,orders,history,status:'closed',startGold:gold,startReputation:t.reputation,bestBrew:0,recipes:0,mastery:0};
}
export function selectVisibleCustomers(t:TradeState,day:number,minute:number) {
  if(day!==t.day||t.status==='closed'||!goodMinute(minute)) return [];
  return t.orders.filter(o=>o.status==='waiting'&&o.arrival<=minute&&(o.dueDay>day||Math.floor(minute)<=o.deadline))
    .sort((a,b)=>a.arrival-b.arrival).map(o=>({id:o.id,archetype:o.customerId,name:customerById.get(o.customerId)!.name}));
}
function detail(s:Stack):PotionDetails {
  return s.potion?.details??{purity:50,stability:50,toxicity:0,saturation:50};
}
/** Pricing is based on the catalogue, never the older already quality-adjusted potion.value. */
export function marketValue(stack:Stack):number {
  const p=stack.potion, item=itemById.get(stack.id);
  if(!p||!item||p.quality<20||stack.id==='unstable-mixture') return 0;
  const r=recipes.find(x=>x.product===stack.id); if(!r) return 0;
  const d=detail(stack);
  const ratios=[...(r.effect.power?[p.effect.power/r.effect.power]:[]),...(r.effect.seconds?[p.effect.seconds/r.effect.seconds]:[])];
  const efficacy=ratios.length?clamp(ratios.reduce((a,b)=>a+b,0)/ratios.length,0,1.3):.5;
  // Rarer base recipes already have higher catalogue values. Do not apply a second rarity multiplier.
  const multiplier=.4+.003*p.quality+.21*efficacy+.0014*d.purity+.0014*d.stability
    +(d.componentRarity??0)*.0008+(d.secondary? .14:0)-(d.sideEffect? .15:0)-.001*d.toxicity;
  return Math.max(1,Math.round(item.baseValue*multiplier));
}
const fail=(ctx:TradeContext,reason:string):TradeResult=>({...ctx,ok:false,reason});
const success=(ctx:TradeContext,changes:Partial<TradeContext>):TradeResult=>({...ctx,...changes,ok:true,reason:''});
function present(t:TradeState,id:string,minute:number):Order|undefined {
  const first=selectVisibleCustomers(t,t.day,minute)[0];
  return first?.id===id?t.orders.find(o=>o.id===id):undefined;
}
const coin=(price:number,percent:number,quantity:number)=>Math.max(1,Math.round(price*percent/100))*quantity;
export function quoteOffer(ctx:TradeContext,id:string,source:OfferSource,slot:number,percent:number,minute:number) {
  const refuse=(reason:string,market=0,price=0)=>({accepted:false,reason,market,price});
  if(source!=='bag'&&source!=='display') return refuse('Неизвестный источник товара.');
  const o=present(ctx.trade,id,minute);
  if(!o) return refuse('Сейчас у прилавка нет этого покупателя.');
  const listed=source==='display'?ctx.trade.display[slot]:null;
  const s=source==='bag'?ctx.alchemy.bag[slot]:listed?.stack;
  const chosen=source==='display'?(listed?.percent??0):percent;
  if(!s?.potion||!integer(slot,0)||!integer(chosen,70,150)) return refuse('Выберите зелье и цену от 70 до 150%.');
  const p=s.potion, d=detail(s), market=marketValue(s),price=coin(market,chosen,o.quantity);
  if(!market||s.quantity<o.quantity) return refuse('Не хватает пригодных склянок одной партии.',market,price);
  const applicable=[p.effect.id,...(d.secondary?[d.secondary]:[])];
  const all=o.requiredEffects.every(effect=>applicable.includes(effect));
  const alternative=!all&&o.type==='symptom'&&o.alternatives.some(effect=>applicable.includes(effect));
  if((!all&&!alternative)||(o.type==='potion'&&s.id!==o.product)) return refuse('Это средство не отвечает просьбе.',market,price);
  if(p.quality<o.minQuality || p.effect.power<o.minPower || p.effect.seconds<o.minSeconds || o.safe&&(d.sideEffect||d.toxicity>35))
    return refuse('Свойства зелья не соответствуют условиям.',market,price);
  const npc=customerById.get(o.customerId)!;
  const preference=npc.preference==='purity'?(d.purity/100*(d.sideEffect? .6:1)):npc.preference==='stability'?d.stability/100:npc.preference==='safety'?(100-d.toxicity)/100:
    npc.preference==='extra'?(d.secondary?1:.4):
    clamp(p.effect.power/(recipes.find(x=>x.product===o.product)?.effect.power||10),0,1)*.8+(100-(d.onset??50))*.002;
  const willingness=Math.floor(market*o.quantity*((alternative?.82:1.04)+preference*.14+ctx.trade.trust[o.customerId]*.002));
  if(price>o.budget) return refuse('Не хватает золота у покупателя.',market,price);
  if(price>willingness) return refuse('Для этого покупателя цена слишком высока.',market,price);
  return {accepted:true,reason:alternative?'Подойдёт как замена.':'Предложение подходит.',market,price};
}
function append(t:TradeState,id:string,kind:Entry['kind'],amount:number):TradeState {
  if(!Number.isSafeInteger(amount)||!id||t.journal.some(e=>e.id===id)) return t;
  return {...t,journal:[...t.journal,{id,day:t.day,kind,amount}]};
}
export function recordPurchase(t:TradeState,cost:number,id:string):TradeState {
  return integer(cost,1)?append(t,'buy:'+id,'ingredients',-cost):t;
}
export function recordBrew(t:TradeState,quality:number,discovered:boolean,masteryGain=0):TradeState {
  return integer(quality,0,100)&&integer(masteryGain,0)?{...t,bestBrew:Math.max(t.bestBrew,quality),recipes:t.recipes+Number(discovered),mastery:t.mastery+masteryGain}:t;
}
export function sellOffer(ctx:TradeContext,id:string,source:OfferSource,slot:number,percent:number,minute:number):TradeResult {
  const q=quoteOffer(ctx,id,source,slot,percent,minute);
  if(!q.accepted) return fail(ctx,q.reason);
  const t=advanceTrade(ctx.trade,minute), o=t.orders.find(o=>o.id===id)!;
  const gold=ctx.gold+q.price+o.reward;
  if(!integer(gold,0)||t.journal.some(e=>e.id==='sale:'+id)) return fail(ctx,'Сделка уже записана или недопустима.');
  let trade=append(t,'sale:'+id,'sale',q.price);
  if(o.reward) trade=append(trade,'reward:'+id,'reward',o.reward);
  let alchemy=ctx.alchemy;
  if(source==='bag'){
    const bag=alchemy.bag.slice(); bag[slot]=remainingStack(bag[slot]!,o.quantity); alchemy={...alchemy,bag};
  }else{
    const display=trade.display.slice(), old=display[slot]!, stack=remainingStack(old.stack,o.quantity);
    display[slot]=stack?{...old,stack}:null;trade={...trade,display};
  }
  const orders=trade.orders.map(row=>row.id===id?{...row,status:'sold' as const}:row);
  trade=advanceTrade({...trade,orders,reputation:trade.reputation+5+Math.floor(o.reward/2),
    trust:{...trade.trust,[o.customerId]:Math.min(100,trade.trust[o.customerId]+4)}},minute);
  return success(ctx,{alchemy,trade,gold});
}
function finish(ctx:TradeContext,id:string,minute:number,defer:boolean):TradeResult {
  const t=advanceTrade(ctx.trade,minute),o=present(t,id,minute);
  if(!o) return fail(ctx,'Покупатель сейчас не у прилавка.');
  if(defer&&(o.deferredOnce||o.type==='urgent')) return fail(ctx,'Этот заказ нельзя отложить.');
  const changed:Order=defer?{...o,status:'deferred',deferredOnce:true,dueDay:t.day+1,deadline:1439}:{...o,status:'declined'};
  const trade=advanceTrade({...t,orders:t.orders.map(row=>row.id===id?changed:row)},minute);
  return success(ctx,{trade});
}
export const rejectOrder=(ctx:TradeContext,id:string,minute:number)=>finish(ctx,id,minute,false);
export const deferOrder=(ctx:TradeContext,id:string,minute:number)=>finish(ctx,id,minute,true);
export function stockDisplay(ctx:TradeContext,bagSlot:number,quantity:number,percent:number):TradeResult {
  const original=ctx.alchemy.bag[bagSlot], slot=ctx.trade.display.indexOf(null);
  if(!original||!marketValue(original)||!integer(bagSlot,0)||!integer(quantity,1,original.quantity)||!integer(percent,70,150))
    return fail(ctx,'Выберите пригодное зелье, количество и цену 70–150%.');
  if(slot<0) return fail(ctx,'Витрина заполнена.');
  const bag=ctx.alchemy.bag.slice(),display=ctx.trade.display.slice();
  bag[bagSlot]=remainingStack(original,quantity); display[slot]={stack:{...original,quantity},percent};
  return success(ctx,{alchemy:{...ctx.alchemy,bag},trade:{...ctx.trade,display}});
}
export function setDisplayPrice(ctx:TradeContext,slot:number,percent:number):TradeResult {
  const old=ctx.trade.display[slot];
  if(!old||!integer(slot,0)||!integer(percent,70,150)) return fail(ctx,'Некорректная цена или ячейка.');
  const display=ctx.trade.display.slice();display[slot]={...old,percent};
  return success(ctx,{trade:{...ctx.trade,display}});
}
export function takeDisplay(ctx:TradeContext,slot:number,quantity:number):TradeResult {
  const old=ctx.trade.display[slot];
  if(!old||!integer(slot,0)||!integer(quantity,1,old.stack.quantity)) return fail(ctx,'Некорректное количество.');
  const bag=addItems(ctx.alchemy.bag,{...old.stack,quantity});
  if(!bag) return fail(ctx,'В сумке нет места.');
  const display=ctx.trade.display.slice(), stack=remainingStack(old.stack,quantity);
  display[slot]=stack?{...old,stack}:null;
  return success(ctx,{alchemy:{...ctx.alchemy,bag},trade:{...ctx.trade,display}});
}
export function buyUpgrade(ctx:TradeContext,id:string):TradeResult {
  const u=UPGRADES.find(x=>x.id===id);
  if(!u||id==='greenhouse') return fail(ctx,'Это улучшение пока недоступно.');
  if(hasUpgrade(ctx.trade,id)) return fail(ctx,'Уже приобретено.');
  if(!integer(ctx.gold,u.cost)) return fail(ctx,'Недостаточно золота.');
  const trade=append(ctx.trade,'upgrade:'+id,'improvement',-u.cost);
  if(trade===ctx.trade) return fail(ctx,'Эта покупка уже записана.');
  return success(ctx,{gold:ctx.gold-u.cost,trade:{...trade,upgrades:[...trade.upgrades,id],
    display:id==='display'?[...trade.display,...Array(6).fill(null)]:trade.display},
    alchemy:id==='chest'?{...ctx.alchemy,chest:[...ctx.alchemy.chest,...Array(24).fill(null)]}:ctx.alchemy});
}
export function claimSupplies(ctx:TradeContext):TradeResult {
  const id='aid:'+ctx.trade.day, pool=[...ctx.alchemy.bag,...ctx.alchemy.chest];
  if(ctx.gold!==0||ctx.trade.journal.some(e=>e.id===id)||ctx.trade.display.some(e=>e&&marketValue(e.stack)>0)
    ||pool.some(s=>s&&marketValue(s)>0)||recipes.some(r=>[r.base,...r.ingredients].every(x=>countItem(pool,x)>0)))
    return fail(ctx,'Агата помогает, когда не осталось ни золота, ни возможности сварить и продать зелье.');
  let bag=ctx.alchemy.bag;
  for(const item of ['water','silverleaf','amber-resin']){
    const next=addItems(bag,{id:item,quantity:1});if(!next) return fail(ctx,'Освободите место в сумке.');bag=next;
  }
  return success(ctx,{alchemy:{...ctx.alchemy,bag},trade:append(ctx.trade,id,'reward',0)});
}
export function tradeSummary(t:TradeState) {
  const day=t.journal.filter(e=>e.day===t.day), orders=t.orders.filter(o=>o.visited);
  const total=(kind:Entry['kind'])=>day.filter(e=>e.kind===kind).reduce((sum,e)=>sum+e.amount,0);
  const sales=orders.filter(o=>o.status==='sold');
  return {visits:orders.length,served:orders.filter(o=>['sold','declined','deferred'].includes(o.status)).length,sold:sales.reduce((sum,o)=>sum+o.quantity,0),completed:sales.length,
    revenue:total('sale'),rewards:total('reward'),ingredients:-total('ingredients')||0,improvements:-total('improvement')||0,net:day.reduce((sum,e)=>sum+e.amount,0),reputation:t.reputation-t.startReputation,
    bestBrew:t.bestBrew,recipes:t.recipes,mastery:t.mastery};
}

const npcs=(v:unknown,limit:number)=>record(v)&&Object.keys(v).length===CUSTOMERS.length&&CUSTOMERS.every(c=>integer(v[c.id],0,limit));
const uniqueIDs=(list:{id:string}[])=>new Set(list.map(x=>x.id)).size===list.length;
const effectIds=new Set(effectById.keys());
function validOrder(o:unknown):o is Order {
  if(!record(o)||typeof o.id!=='string'||!/^\d+-\d+$/.test(o.id)||typeof o.customerId!=='string'||!customerById.has(o.customerId)
    ||typeof o.type!=='string'||!kinds.some(k=>k===o.type)||typeof o.product!=='string'||!recipeById.has(o.product)||typeof o.description!=='string'||o.description.length>1000
    ||!Array.isArray(o.requiredEffects)||!o.requiredEffects.length||o.requiredEffects.length>2||!o.requiredEffects.every(e=>effectIds.has(e))
    ||!Array.isArray(o.alternatives)||o.alternatives.length>3||!o.alternatives.every(e=>effectIds.has(e))) return false;
  return integer(o.budget,1)&&integer(o.reward,0)&&integer(o.minQuality,0,100)&&integer(o.minPower,0)&&integer(o.minSeconds,0)
    &&integer(o.quantity,1,100)&&integer(o.arrival,0,1439)&&integer(o.deadline,0,1439)&&integer(o.dueDay,1)
    &&typeof o.safe==='boolean'&&typeof o.visited==='boolean'&&typeof o.deferredOnce==='boolean'&&typeof o.optional==='boolean'
    &&['waiting','paused','sold','declined','expired','deferred'].some(s=>s===o.status);
}
function validEntry(e:unknown):e is Entry {
  return record(e)&&typeof e.id==='string'&&e.id.length>0&&e.id.length<=256&&integer(e.day,1)
    &&(e.kind==='sale'?integer(e.amount,1):e.kind==='reward'?integer(e.amount,0):
      (e.kind==='ingredients'||e.kind==='improvement')&&typeof e.amount==='number'&&Number.isSafeInteger(e.amount)&&e.amount<0);
}
export function validTrade(t:unknown):t is TradeState {
  if(!record(t)||!integer(t.day,1)||!integer(t.reputation,0)||!integer(t.startGold,0)||!integer(t.startReputation,0,t.reputation)
    ||!integer(t.bestBrew,0,100)||!integer(t.recipes,0)||!integer(t.mastery,0)||!['open','closed','closing'].some(s=>s===t.status)
    ||!npcs(t.trust,100)||!npcs(t.visits,Number.MAX_SAFE_INTEGER)||!Array.isArray(t.upgrades)
    ||!t.upgrades.every(x=>typeof x==='string'&&x!=='greenhouse'&&UPGRADES.some(u=>u.id===x))||new Set(t.upgrades).size!==t.upgrades.length
    ||!Array.isArray(t.history)||!t.history.every(h=>record(h)&&integer(h.day,1,Number(t.day)-1)&&validOrder(h.order))
    ||!Array.isArray(t.orders)||!t.orders.every(validOrder)||!uniqueIDs(t.orders)||!Array.isArray(t.journal)||!t.journal.every(validEntry)||!uniqueIDs(t.journal)) return false;
  return Array.isArray(t.display)&&t.display.length===(t.upgrades.includes('display')?12:6)
    &&t.display.every(s=>s===null||record(s)&&validStack(s.stack)&&marketValue(s.stack)>0&&integer(s.percent,70,150));
}
