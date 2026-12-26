import { itemById, record, recipeById, recipes } from './catalog.ts';
import { preparations, type Batch } from './batches.ts';
import { countItem } from './inventory.ts';
import type { AlchemyProgress } from './brewing.ts';
import type { TradeState } from '../systems/trade.ts';
export const stages=['apprentice','journeyman','alchemist','master'] as const;
export type AlchemistStage=typeof stages[number];
export const stageLabels:Record<AlchemistStage,string>={apprentice:'Ученик',journeyman:'Подмастерье',alchemist:'Алхимик',master:'Мастер'};
export const tutorialSteps=['gather','brew','grimoire','sell','complete'] as const;
export type TutorialStep=typeof tutorialSteps[number];
export type KnowledgeSource='agata'|'research'|'experiment'|'order'|'trust'|'book'|'library'|'scroll'|'forest'|'dungeon'|'artifact';
export interface ProgressionState{
 stage:AlchemistStage; tutorial:{step:TutorialStep;skipped:boolean;completed:boolean;reviewing?:boolean};
 goal:string|null; studies:Record<string,KnowledgeSource[]>; experiments:string[]; successful:string[];
 analyzed:string[]; legacy:boolean;
}
interface RecipeNode{stage:AlchemistStage; branch:string; parents:string[]; mechanic:string; clues:string[]}
const node=(stage:AlchemistStage,branch:string,parents:string[],mechanic:string,...clues:string[]):RecipeNode=>({stage,branch,parents,mechanic,clues});
export const recipeTree:Record<string,RecipeNode>={
 healing:node('apprentice','Лечение',[],'Нагрев','Агата советует серебролист и янтарную смолу на водной основе.','Согрей до мягкого свечения; не перегревай.'),
 'peaceful-sleep':node('apprentice','Лечение',['healing'],'Перемешивание','Ищи свойство сна и мягкое целебное действие.'),
 'mana-restoration':node('journeyman','Магия',['healing'],'Измельчение','Сочетай два источника маны. Один скрыт в обычном растении.'),
 venom:node('journeyman','Токсикология',['healing'],'Порядок добавления','Ядовитое растение нуждается в защитной, стабилизирующей добавке.'),
 antidote:node('journeyman','Токсикология',['venom'],'Стабилизация','Очищающее растение нейтрализует действие ядовитого.'),
 'magic-ward':node('alchemist','Магия',['mana-restoration'],'Высушивание','Защитная основа и насыщенный магический минерал.'),
 'fire-strength':node('alchemist','Магия',['mana-restoration'],'Интенсивная реакция','Огонь и защитная смола помогут удержать силу.'),
 'magic-strength':node('alchemist','Магия',['mana-restoration'],'Контроль реакции','Соедини огненное усиление с магическим минералом.'),
 'frost-potion':node('alchemist','Токсикология',['venom','mana-restoration'],'Контроль нагрева','Холодное растение и источник магической энергии.'),
 'spirit-banishment':node('alchemist','Лечение',['antidote','peaceful-sleep'],'Комбинация свойств','Духовное свойство и очищение.'),
 invisibility:node('master','Магия',['magic-strength','spirit-banishment'],'Редкие компоненты','Духовная магия и спокойный сон скрывают присутствие.'),
 'curse-removal':node('master','Лечение',['spirit-banishment'],'Экстракция','Три свойства: духовное, очищающее и стабилизирующее.'),
};
const stageIndex=(stage:AlchemistStage)=>stages.indexOf(stage);
export function newProgression(legacy=false):ProgressionState{return { stage:legacy?'master':'apprentice',tutorial:{step:legacy?'complete':'gather',skipped:legacy,completed:legacy},goal:null,studies:{healing:['agata']},experiments:[],successful:[],analyzed:[],legacy };}
const stateOf=(a:AlchemyProgress)=>a.progression??newProgression(true);
function soldOrders(t?:TradeState){return new Set([...(t?.orders??[]),...(t?.history??[]).map(x=>x.order)].filter(o=>o.status==='sold').map(o=>o.id)).size;}
const hiddenCount=(a:AlchemyProgress)=>Object.values(a.properties).reduce((n,p)=>n+new Set(p).size,0);
function achievedStage(a:AlchemyProgress,t?:TradeState):AlchemistStage{
 const p=stateOf(a), count=a.discovered.length, sales=soldOrders(t), hidden=hiddenCount(a), trust=Math.max(0,...Object.values(t?.trust??{})), upgrades=t?.upgrades??[];
 let rank=stageIndex(p.stage);
 if(a.discovered.includes('healing')&&sales>=1)rank=Math.max(rank,1);
 // Multiple distinct discoveries plus one actual study/experiment and a straightforward trade milestone.
 if(rank>=1&&count>=3&&hidden>=2&&(sales>=2||trust>=5||upgrades.length>0))rank=Math.max(rank,2);
 if(rank>=2&&count>=6&&hidden>=5&&p.successful.length>=3&&(upgrades.some(x=>['library','analyzer','cauldron','mortar'].includes(x))||trust>=20))rank=3;
 return stages[rank];
}
export type RecipeStatus='unknown'|'available'|'researching'|'learned';
export interface RecipeProgress{id:string;status:RecipeStatus;branch:string;mechanic:string;clues:string[];requirements:string[]}
function recipeStatus(a:AlchemyProgress,id:string,stage:AlchemistStage):RecipeStatus{
 if(a.discovered.includes(id))return 'learned';const n=recipeTree[id];if(!n)return 'unknown';const p=stateOf(a);
 if(stageIndex(stage)<stageIndex(n.stage))return 'unknown';
 if(p.studies[id]?.length)return 'researching';
 if(p.legacy||n.parents.length===0||n.parents.some(parent=>a.discovered.includes(parent)))return 'available';
 return 'unknown';
}
export const toolsForStage=(stage:AlchemistStage):string[]=>['heat','whole','stir','research',...(stageIndex(stage)>=1?['advanced-research','ground','sliced','sequence']:[]),...(stageIndex(stage)>=2?['dried','catalyst','additional-base','complex-reaction']:[]),...(stageIndex(stage)>=3?['extract','extracted','variation','rare','forbidden']:[])];
interface Goal{id:string;title:string;description:string;recipe?:string}
function goalFor(a:AlchemyProgress, stage:AlchemistStage, rows:RecipeProgress[]):Goal {
 const p=stateOf(a), recipe=p.goal&&rows.find(r=>r.id===p.goal&&r.status!=='unknown'&&r.status!=='learned');
 if(!p.tutorial.skipped&&!p.tutorial.completed){
  const step=p.tutorial.step;
  if(step==='gather')return {id:'tutorial-gather',title:'Запасы Агаты',description:'Возьми воду, серебролист и янтарную смолу из сундука или используй запасы сразу у котла.',recipe:'healing'};
  if(step==='brew')return {id:'tutorial-brew',title:'Первое зелье',description:'Подойди к котлу и приготовь исцеление по подсказке Агаты.',recipe:'healing'};
  if(step==='grimoire')return {id:'tutorial-grimoire',title:'Запиши открытие',description:'Открой гримуар: рецепт уже записан и готов к повторной варке.',recipe:'healing'};
  if(step==='sell')return {id:'tutorial-sell',title:'Первая продажа',description:'Открой лавку и предложи исцеление покупателю.',recipe:'healing'};
 }
 if(stage==='apprentice'&&a.discovered.includes('healing'))return {id:'first-sale',title:'Продай первое зелье',description:'Обслужи покупателя, чтобы открыть расширенные исследования.'};
 const candidate=recipe||rows.find(r=>r.status==='researching')||rows.find(r=>r.status==='available');
 if(candidate)return {id:candidate.id,title:itemById.get(candidate.id)?.name??candidate.id,description:candidate.clues[0]??'Исследуй свойства подходящих компонентов.',recipe:candidate.id};
 if(stage==='journeyman')return {id:'alchemist',title:'Стать алхимиком',description:'Открой 3 рецепта и 2 скрытых свойства; выполни заказы или улучши лавку.'};
 if(stage==='alchemist')return {id:'master',title:'Стать мастером',description:'Открой 6 рецептов, 5 скрытых свойств, 3 успешных эксперимента; заслужи доверие или купи оборудование.'};
 return {id:'mastery',title:'Совершенствуй ремесло',description:'Улучшай качество известных зелий и экспериментируй с авторскими вариациями.'};
}
export function progressionView(a:AlchemyProgress,t?:TradeState){
 const p=stateOf(a),stage=achievedStage(a,t),tools=toolsForStage(stage);
 const rows:RecipeProgress[]=recipes.map(r=>{const n=recipeTree[r.id],status=recipeStatus(a,r.id,stage);return {id:r.id,status,branch:n.branch,mechanic:n.mechanic,clues:status==='unknown'?[]:n.clues,requirements:status==='unknown'?[stageLabels[n.stage],...n.parents.map(id=>itemById.get(id)?.name??id)]:[]};});
 const methods=preparations.filter(x=>tools.includes(x)) as Batch['preparation'][];
 return {stage,stageLabel:stageLabels[stage],tools,methods,bases:stageIndex(stage)>=2?['water','moon-water']:['water'],maxIngredients:stageIndex(stage)>=2?4:stage==='journeyman'?3:2,tutorial:p.tutorial,recipes:rows,goal:goalFor(a,stage,rows)};
}
export function canUseTool(a:AlchemyProgress,tool:string,t?:TradeState){return progressionView(a,t).tools.includes(tool);}
export function selectGoal(a:AlchemyProgress,id:string,t?:TradeState):AlchemyProgress{
 const view=progressionView(a,t);if(!view.recipes.some(r=>r.id===id&&r.status!=='unknown'&&r.status!=='learned'))return a;
 const next=advanceProgression(a,t);return {...next,progression:{...stateOf(next),goal:id}};
}
export function setTutorial(a:AlchemyProgress,action:'skip'|'repeat'|'advance'):AlchemyProgress{
 const p=stateOf(a),t=p.tutorial;let next={...t};
 if(action==='skip'){next.skipped=true;next.reviewing=false;}
 if(action==='repeat')next={step:'gather',skipped:false,completed:false,reviewing:true};
 if(action==='advance'){const i=tutorialSteps.indexOf(t.step);if(t.reviewing&&t.step!=='complete'){next.step=tutorialSteps[i+1];next.completed=next.step==='complete';next.reviewing=!next.completed;}else if((t.step==='gather'&&['water','silverleaf','amber-resin'].every(id=>countItem(a.bag,id)>0))||t.step==='grimoire')next.step=tutorialSteps[i+1];}
 return {...a,progression:{...p,tutorial:next}};
}
export function advanceProgression(a:AlchemyProgress,t?:TradeState):AlchemyProgress {
 const p=stateOf(a),stage=achievedStage(a,t);let tutorial=p.tutorial;
 if(!tutorial.completed&&!tutorial.reviewing){
  let step=tutorial.step;
  if(step==='gather'&&['water','silverleaf','amber-resin'].every(id=>countItem(a.bag,id)>0))step='brew';
  if(a.discovered.includes('healing')&&['gather','brew'].includes(step))step='grimoire';
  if(a.discovered.includes('healing')&&soldOrders(t)>=1)step='complete';
  if(step!==tutorial.step)tutorial={...tutorial,step,completed:step==='complete'};
 }
 const goal=p.goal&&a.discovered.includes(p.goal)?null:p.goal;
 if(a.progression&&p.stage===stage&&tutorial===p.tutorial&&goal===p.goal)return a;
 return {...a,progression:{...p,stage,tutorial,goal}};
}
export function grantKnowledge(a:AlchemyProgress,id:string,source:KnowledgeSource):AlchemyProgress{
 const p=stateOf(a),n=recipeTree[id];if(!n||stageIndex(p.stage)<stageIndex(n.stage)||a.discovered.includes(id)||p.studies[id]?.includes(source))return a;
 return {...a,progression:{...p,studies:{...p.studies,[id]:[...(p.studies[id]??[]),source]}}};
}
const sources=['agata','research','experiment','order','trust','book','library','scroll','forest','dungeon','artifact'];
function stringList(value:unknown,limit:number,maxLength:number):value is string[]{return Array.isArray(value)&&value.length<=limit&&new Set(value).size===value.length&&value.every(x=>typeof x==='string'&&x.length>0&&x.length<=maxLength);}
export function validProgression(value:unknown):value is ProgressionState{
 if(!record(value)||!record(value.tutorial))return false;
 const tutorial=value.tutorial;
 return stages.some(x=>x===value.stage)&&typeof value.legacy==='boolean'&&tutorialSteps.some(x=>x===tutorial.step)
 &&typeof tutorial.skipped==='boolean'&&typeof tutorial.completed==='boolean'&&(tutorial.reviewing===undefined||typeof tutorial.reviewing==='boolean')&&(value.goal===null||typeof value.goal==='string'&&recipeById.has(value.goal))
 &&record(value.studies)&&Object.entries(value.studies).every(([id,list])=>recipeById.has(id)&&stringList(list,16,30)&&list.every(x=>sources.includes(x)))
 &&stringList(value.experiments,128,256)&&stringList(value.successful,128,256)&&stringList(value.analyzed,128,256);
}
