import prices from '../../data/alchemy/supplier.json' with { type: 'json' };
import { neutralBatch, type Batch } from '../alchemy/batches.ts';
import { addItems } from '../alchemy/inventory.ts';
import { integer, recipeById } from '../alchemy/catalog.ts';
import { progressionView } from '../alchemy/progression.ts';
import type { AlchemyProgress } from '../alchemy/brewing.ts';

export type SupplyId = keyof typeof prices;
export const supplyIds = Object.keys(prices) as SupplyId[];
export type Grade = 'common' | 'fine' | 'rare';
export const isSupplyBase=(id:SupplyId)=>id==='water'||id==='moon-water';
export const grades: readonly Grade[]=['common','fine','rare'];
const multipliers:Record<Grade,number>={common:1,fine:1.5,rare:2.4};
export const priceOf = (id: SupplyId, grade: Grade) => Math.ceil(prices[id] * multipliers[grade]);
export const gradeNotes:Record<Grade,{name:string;description:string}>={
  common:{name:'Обычная',description:'Спокойная реакция. Подходит для первых опытов.'},
  fine:{name:'Отборная',description:'Более чистая и устойчивая партия. Проще контролировать примеси.'},
  rare:{name:'Редкая',description:'Высокая насыщенность и сильнее реакция. Следи за стабильностью; не всегда лучше.'},
};
// Batches have deliberately orthogonal tradeoffs: a rare lot is more magical,
// but less stable, while the fine lot excels in purity and keeping control.
export function supplyBatch(grade:Grade):Batch {
  const traits={common:{freshness:58,purity:50,saturation:60,stability:75},fine:{freshness:80,purity:85,saturation:60,stability:85},rare:{freshness:65,purity:72,saturation:98,stability:42}}[grade];
  return {...neutralBatch,...traits,rarity:grade,origin:'Сад Агаты'};
}
export function supplyUnlocked(state:AlchemyProgress,id:SupplyId){
  if(!state.progression||state.progression.legacy||id==='water')return true;
  if(id==='moon-water')return progressionView(state).bases.includes(id);
  // Everything needed by the currently actionable tree is sold. Buying
  // ingredients for a future, unknown recipe does not unlock it by itself.
  return progressionView(state).recipes.some(p=>p.status!=='unknown'&&recipeById.get(p.id)?.ingredients.includes(id));
}
export function supplyAvailability(state:AlchemyProgress,gold:number,day:number,id:SupplyId,grade:Grade,quantity=1):{ok:boolean;reason:string;cost:number} {
  const unit=priceOf(id,grade),cost=unit*quantity;
  if(!supplyIds.includes(id)||!grades.includes(grade)||!integer(day,1)||!integer(quantity,1,100)||!integer(cost,1)||!integer(gold,0))return {ok:false,reason:'Проверь ингредиент и количество.',cost:0};
  if(isSupplyBase(id)&&grade!=='common')return {ok:false,reason:'Основа продаётся обычной мерой.',cost};
  if(!supplyUnlocked(state,id))return {ok:false,reason:'Откроется, когда появится подходящее исследование.',cost};
  const ledger=state.purchases??[];
  if(grade==='rare'&&(quantity!==1||ledger.some(entry=>entry.day===day&&entry.id===id&&entry.grade===grade)))return {ok:false,reason:'Редкая партия: одна мера в день.',cost};
  if(cost>gold)return {ok:false,reason:`Не хватает ${cost-gold} зол.`,cost};
  if(!addItems(state.bag,{id,quantity,batch:isSupplyBase(id)?undefined:supplyBatch(grade)}))return {ok:false,reason:'Освободи место в сумке.',cost};
  return {ok:true,reason:'Можно купить.',cost};
}
export function purchase(state: AlchemyProgress, gold: number, day: number, id: SupplyId, grade: Grade, quantity=1) {
  const availability=supplyAvailability(state,gold,day,id,grade,quantity);
  if(!availability.ok)return;
  const cost=availability.cost;
  const bag=addItems(state.bag,{id,quantity,batch:isSupplyBase(id)?undefined:supplyBatch(grade)})!;
  return {gold:gold-cost,progress:{...state,bag,purchases:[...(state.purchases??[]),{day,id,grade,cost}]}};
}
