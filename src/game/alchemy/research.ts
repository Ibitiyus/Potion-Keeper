import { itemById, effectById, recipeById } from './catalog.ts';
import { countItem, addItems, removeItems, type Stack } from './inventory.ts';
import { analyzeSample } from './residue.ts';
import { canUseTool, grantKnowledge, newProgression, progressionView, advanceProgression } from './progression.ts';
import type { AlchemyProgress, BrewInput } from './brewing.ts';
import type { TradeState } from '../systems/trade.ts';
export interface ResearchResult { ok:boolean;progress:AlchemyProgress;message:string }
const fail=(progress:AlchemyProgress,message:string):ResearchResult=>({ok:false,progress,message});
const success=(progress:AlchemyProgress,message:string):ResearchResult=>({ok:true,progress,message});
export function knownProperties(a:AlchemyProgress,id:string):string[]{
 const item=itemById.get(id);
 return item?.category==='ingredient'?[...new Set([...(item.traits.known??[]),...(a.properties[id]??[])])]:[];
}
const reveal=(a:AlchemyProgress,id:string):AlchemyProgress=>{
 const hidden=itemById.get(id)?.traits.hidden?.find(x=>!a.properties[id]?.includes(x));
 return hidden?{...a,properties:{...a.properties,[id]:[...(a.properties[id]??[]),hidden]}}:a;
};
export function studyIngredient(a:AlchemyProgress,id:string,t?:TradeState):ResearchResult{
 if(!canUseTool(a,'research',t))return fail(a,'Исследование пока недоступно.');
 if(itemById.get(id)?.category!=='ingredient')return fail(a,'Выбери образец ингредиента.');
 if(!countItem(a.bag,id)&&!countItem(a.chest,id))return fail(a,'Нужен образец в сумке или сундуке.');
 const next=reveal(a,id);
 if(next===a)return fail(a,'Все свойства этого ингредиента уже изучены.');
 const found=next.properties[id].at(-1)!;
 return success(advanceProgression(next,t),'Открыто свойство: '+(effectById.get(found)?.name??found)+'. Образец сохранён.');
}
export function studyRecipe(a:AlchemyProgress,id:string,t?:TradeState):ResearchResult{
 const p=progressionView(a,t),row=p.recipes.find(x=>x.id===id);
 if(!row||row.status==='unknown')return fail(a,'Это исследование ещё недоступно.');
 if(row.status==='learned')return fail(a,'Рецепт уже изучен.');
 if(id!=='healing'&&!canUseTool(a,'advanced-research',t))return fail(a,'После первой продажи откроется исследовательский стол.');
 const next=grantKnowledge(advanceProgression(a,t),id,'research');
 if(next===a||a.progression?.studies[id]?.includes('research'))return fail(a,'Подсказка уже записана в гримуаре.');
 return success(next,row.clues.join(' '));
}
export function studyBook(a:AlchemyProgress,id:string,t?:TradeState):ResearchResult{
 if(!t?.upgrades.includes('library'))return fail(a,'Для книг нужна библиотека.');
 const row=progressionView(a,t).recipes.find(x=>x.id===id);
 if(!row||row.status==='unknown'||row.status==='learned')return fail(a,'Подходящей записи нет.');
 const next=grantKnowledge(advanceProgression(a,t),id,'book');
 return next===a?fail(a,'Книга уже изучена.'):success(next,row.clues.join(' '));
}
export function compositionHint(a:AlchemyProgress,ids:readonly string[]):string[]{
 const props=new Set(ids.flatMap(id=>knownProperties(a,id))),hints:string[]=[];
 if(props.has('heal'))hints.push('Возможен лечебный эффект.');
 if(props.has('mana')||props.has('magic'))hints.push('Компоненты обладают магическими свойствами.');
 if(props.has('cleanse'))hints.push('Есть очищающее действие.');
 if(props.has('ward')||props.has('stability'))hints.push('Есть защитное или стабилизирующее действие.');
 if(props.has('sleep'))hints.push('Возможен успокаивающий эффект.');
 if(props.has('poison'))hints.push('Ядовитые свойства требуют осторожности.');
 if(props.has('fire')&&props.has('cold'))hints.push('Противоположные свойства могут вызвать нестабильность.');
 if(props.has('spirit'))hints.push('В смеси заметна духовная магия.');
 if(props.has('fire')||props.has('cold'))hints.push('Температурный режим особенно важен.');
 return hints.length?hints:['Свойств пока недостаточно для уверенной оценки.'];
}
export function analyzeMixture(a:AlchemyProgress,stack:Stack,t?:TradeState):ResearchResult{
 if(!canUseTool(a,'research',t))return fail(a,'Исследовательский стол пока закрыт.');
 if(stack.id!=='unstable-mixture')return fail(a,'Выбери нестабильную смесь.');
 // Analysis is informative only; repeated analysis cannot generate resources or knowledge.
 return success(a,analyzeSample(stack).join(' '));
}
export function recordExperiment(before:AlchemyProgress,after:AlchemyProgress,input:BrewInput,recipeId?:string,quality=0):AlchemyProgress{
 const state=before.progression??newProgression(true);
 // Meaningful coarse fingerprints: component identity, actual order and preparation, not endless wait actions.
 const signature=[input.base,input.ingredients.join('>'),input.steps?.map(s=>s.method).join(',')??input.method??'whole'].join('|');
 const distinct=state.experiments.length<128&&!state.experiments.includes(signature);
 let progress=after;
 if(distinct){
  // One new observation at a time; repeatedly identical experiments never reveal further knowledge.
  for(const id of new Set(input.ingredients)){const next=reveal(progress,id);if(next!==progress){progress=next;break}}
 }
 const proper=recipeId&&recipeById.has(recipeId)&&quality>=20&&after.discovered.includes(recipeId);
 const experiments=distinct?[...state.experiments,signature].slice(0,128):state.experiments;
 const successful=proper&&!state.successful.includes(recipeId!)?[...state.successful,recipeId!].slice(0,128):state.successful;
 progress={...progress,progression:{...state,experiments,successful}};
 return advanceProgression(progress);
}

/** Convert three units of otherwise valueless residue into one stabilizer. */
export function craftCatalyst(a:AlchemyProgress,t?:TradeState):ResearchResult{
 if(!canUseTool(a,'catalyst',t))return fail(a,'Катализатор доступен алхимику.');
 const id='alchemy-residue',fromBag=Math.min(3,countItem(a.bag,id)),fromChest=3-fromBag;
 if(countItem(a.chest,id)<fromChest)return fail(a,'Нужно 3 единицы алхимического осадка.');
 const consumedBag=removeItems(a.bag,Array(fromBag).fill(id)),chest=removeItems(a.chest,Array(fromChest).fill(id));
 const bag=consumedBag&&addItems(consumedBag,{id:'residue-catalyst',quantity:1});
 if(!bag||!chest)return fail(a,'Освободи место в сумке для катализатора.');
 return success({...a,bag,chest},'Получен стабилизирующий катализатор.');
}
