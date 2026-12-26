import type { Portion } from './workbench.ts';
import { newProgression, progressionView, type ProgressionState } from './progression.ts';
import { recordExperiment } from './research.ts';
import { affinity } from './affinity.ts';
import { extraParts, masteryRank, ranks, research, validProfile, variationId, type Mastery, type Variation } from './mastery.ts';
import { simulate, simulateContinuous, MAX_REACTION_STEPS, type ReactionAction } from './reaction.ts';
import { neutralBatch, sameBatch, type Batch } from './batches.ts';
import { effectById, integer, itemById, recipeByCombination, recipeById, recipeKey } from './catalog.ts';
import type { EffectStrength, Recipe } from './catalog.ts';
import { addItems, BAG_SIZE, CHEST_SIZE, emptySlots, remainingStack } from './inventory.ts';
import type { Slots, Stack } from './inventory.ts';

export interface BrewStats {
  count: number;
  best: number;
}

export interface AlchemyProgress {
  progression?: ProgressionState;
  purchases?: { day: number; id: string; grade: string; cost: number }[];
  profiles?: Record<string, BrewInput>;
  mastery?: Record<string, Mastery>;
  variations?: Record<string, Variation>;
  bag: Slots;
  chest: Slots;
  discovered: string[];
  properties: Record<string, string[]>;
  stats: Record<string, BrewStats>;
}

export interface BrewInput {
  simulationVersion?: 2;
  catalyst?: true;
  portions?: Portion[];
  sources?: {container:'bag'|'chest'; slot:number}[];
  recordedQuality?: number; // Historical score, never used to calculate the next brew.
  baseRecipe?: string;
  base: string;
  ingredients: readonly string[];
  temperature: number;
  mixing: number;
  actions?: ReactionAction[];
  method?: Batch['preparation'];
  steps?: {method:Batch['preparation']; at:number}[];
}
export interface QualityModifiers {
  skill?: number;
  equipment?: number;
  ingredients?: number;
}
type BrewFailure = 'invalid' | 'missing' | 'space' | 'unknown';
export type BrewResult = { ok: false; reason: BrewFailure }
  | { ok: true; progress: AlchemyProgress; potion: Stack; discovered: boolean; analysis: string[] };

export function starterSupplies(slots: Slots): Slots | undefined {
  let next: Slots | undefined = slots;
  for (const item of itemById.values()) {
    if (item.category !== 'ingredient' && item.id !== 'water') continue;
    next = addItems(next, { id: item.id, quantity: item.id === 'water' ? 24 : 5 });
    if (!next) return;
  }
  return next;
}

export function newAlchemy(): AlchemyProgress {
  return { bag: emptySlots(BAG_SIZE), chest: starterSupplies(emptySlots(CHEST_SIZE))!,
    discovered: [], properties: {}, stats: {}, progression:newProgression() };
}

export const findRecipe = (base: string, ingredients: readonly string[]): Recipe | undefined =>
  recipeByCombination.get(recipeKey(base==='moon-water'?'water':base, ingredients));

const bounded = (x: number) => Math.min(100, Math.max(0, Math.round(x)));

export function calculateQuality(temperature: number, mixing: number, recipe: Pick<Recipe, 'temperature' | 'stability'>,
  modifiers: QualityModifiers = {}): number {
  const precision = Math.max(0, 50 - Math.abs(temperature - recipe.temperature) * 2);
  return bounded(Math.min(recipe.stability, precision + bounded(mixing) * .5)
    + (modifiers.skill ?? 0) + (modifiers.equipment ?? 0) + (modifiers.ingredients ?? 0));
}

export function qualityLabel(quality: number): string {
  if (quality === 100) return 'Идеальное';
  if (quality >= 90) return 'Превосходное';
  if (quality >= 70) return 'Хорошее';
  if (quality >= 40) return 'Обычное';
  if (quality >= 20) return 'Низкое';
  return 'Испорченное';
}

export function potionValue(baseValue: number, quality: number): number {
  return Math.round(baseValue * (.35 + bounded(quality) * .009));
}

export function effectStrength(effect: EffectStrength, quality: number): EffectStrength {
  const factor = bounded(quality) / 100;
  return { id: effect.id, power: Math.round(effect.power * factor), seconds: Math.round(effect.seconds * factor) };
}

const unstable = {
  temperature: 55, stability: 45, product: 'unstable-mixture',
  effect: { id: 'unstable', power: 0, seconds: 0 },
};

export function resolveBrew(progress: AlchemyProgress, input: BrewInput): Recipe | undefined {
  const selected = input.baseRecipe && recipeById.get(input.baseRecipe);
  if (selected && progress.discovered.includes(selected.id) && (selected.base===input.base || selected.base==='water' && input.base==='moon-water') && extraParts(selected,input.ingredients)) return selected;
  return findRecipe(input.base,input.ingredients);
}

/** Resolve and consume exact occurrences transactionally. A profile stores no physical slot
 * addresses; only active manual selection can lock particular batches. */
export function resolveCharges(progress: AlchemyProgress,input:BrewInput) {
  const next={bag:progress.bag.slice(),chest:progress.chest.slice()};
  const used:Stack[]=[];
  if(input.sources && (!Array.isArray(input.sources)||input.sources.length!==input.ingredients.length+1))return;
  if(input.portions && (!Array.isArray(input.portions)||input.portions.length!==input.ingredients.length+1))return;
  for(const [index,id] of [input.base,...input.ingredients].entries()){
    const portion=input.portions?.[index];
    const source=input.sources?.[index]??(portion?{container:portion.source,slot:portion.slot}:undefined);
    const container=source?.container ?? (next.bag.some(s=>s?.id===id)?'bag':'chest');
    if(container!=='bag' && container!=='chest')return;
    const slot=source?.slot ?? next[container].findIndex(s=>s?.id===id);
    const stack=next[container][slot];
    if(!Number.isInteger(slot) || !stack || stack.id!==id || portion && (portion.id!==id || !sameBatch(stack.batch,portion.batch)))return;
    used.push(stack);
    next[container][slot]=remainingStack(stack,1);
  }
  if(input.catalyst){
    const c=next.bag.some(s=>s?.id==='residue-catalyst')?'bag':'chest';
    const slot=next[c].findIndex(s=>s?.id==='residue-catalyst');
    if(slot<0)return;
    next[c][slot]=remainingStack(next[c][slot]!,1);
  }
  return {...next,used};
}
export function previewReaction(progress: AlchemyProgress, input: BrewInput, improvedCauldron = false, equipment: readonly string[] = []) {
  const selected=resolveCharges(progress,input);
  const charges = input.ingredients.map((id,index)=>{
    const batch = selected?.used[index+1]?.batch ?? neutralBatch;
    const traits=itemById.get(id)?.traits.known ?? [];
    const affinity=traits.some(t=>['ward','cleanse','cold'].includes(t)) ? 8 :
      traits.some(t=>['poison','fire','spirit'].includes(t)) ? -8 : 0;
    const method=input.steps?.[index]?.method ?? input.method ?? input.portions?.[index+1]?.method ?? batch.preparation ?? 'whole';
    const steadier=(improvedCauldron ? 12 : 0)+(equipment.includes('mortar') && method==='ground' ? 8 : 0);
    return {at:input.steps?.[index]?.at ?? 0, affinity, batch: steadier ? {...batch,stability:bounded(batch.stability+steadier)} : batch,
      method};
  });
  const recipe=resolveBrew(progress,input);
  const rank=recipe ? masteryRank(progress.mastery?.[recipe.id],progress.discovered.includes(recipe.id)) : 0;
  const instruments=45+(improvedCauldron?25:0)+Math.max(0,rank-1)*7.5;
  return input.simulationVersion===2?simulateContinuous(charges,recipe?.temperature??55,input.actions??[],instruments,
    {moonBase:input.base==='moon-water',catalyst:Boolean(input.catalyst),optimalFor:loaded=>resolveBrew(progress,{...input,ingredients:input.ingredients.slice(0,loaded)})?.temperature??55}):
    simulate(charges,recipe?.temperature??55,input.actions??[],instruments);
}

export function brew(progress: AlchemyProgress, input: BrewInput, improvedCauldron = false, equipment: readonly string[] = [], replayLegacy=false): BrewResult {
  if (!validProfile(input)) return {ok:false,reason:'invalid'};
  const { base, ingredients, temperature, mixing } = input;
  if (itemById.get(base)?.category !== 'base' || ingredients.length < 2 || ingredients.length > 4
    || ingredients.some(id => itemById.get(id)?.category !== 'ingredient')
    || !integer(temperature, 0, 100) || !integer(mixing, 0, 100)) return { ok: false, reason: 'invalid' };
  if(input.simulationVersion!==undefined && input.simulationVersion!==2 || input.simulationVersion===2 && (input.actions?.length??0)>MAX_REACTION_STEPS) return {ok:false,reason:'invalid'};
  if((input.catalyst || input.base==='moon-water') && input.simulationVersion!==2)return {ok:false,reason:'invalid'};
  if(input.simulationVersion===2 && progress.progression && !replayLegacy){
    const unlocked=progressionView(progress);
    if(input.catalyst && !unlocked.tools.includes('catalyst') || ingredients.length>unlocked.maxIngredients || !unlocked.bases.includes(base) ||
      (input.steps?.map(s=>s.method) ?? [input.method??'whole']).some(m=>!unlocked.methods.includes(m)))
      return {ok:false,reason:'invalid'};
  }
  const consumed = resolveCharges(progress,input);
  if (!consumed) return { ok: false, reason: 'missing' };
  const recipe = resolveBrew(progress,input);
  const formula = recipe ?? unstable;
  const extras=recipe ? extraParts(recipe,ingredients) ?? [] : [];
  if(input.simulationVersion===2 && extras.length && progress.progression && !replayLegacy && !progressionView(progress).tools.includes('variation'))return {ok:false,reason:'invalid'};
  const variation=recipe && extras.length ? variationId(recipe,extras) : undefined;
  const alteration=recipe && extras.length ? affinity(recipe,extras) : undefined;
  const reaction = input.actions && previewReaction(progress,input,improvedCauldron,equipment);
  const critical=Boolean(input.simulationVersion===2 && reaction?.critical);
  if(input.simulationVersion===2 && !critical && (reaction?.elapsed??0)<8) return {ok:false,reason:'invalid'};
  const resultFormula=critical?unstable:formula;
  const score = Math.min(input.simulationVersion!==2 && reaction && reaction.stage<4 ? 25+reaction.stage*20 : 100,
    reaction && reaction.toxicity>70 ? 39 : 100, recipe && !critical ? 100 : unstable.stability,
    bounded((reaction?.quality ?? calculateQuality(temperature, mixing, formula))
    + (alteration && !critical ? alteration.clash ? -22 : alteration.match*2 : 0)));
  const quality=input.simulationVersion===2 && recipe && !critical ? Math.max(20,score):score;
  const effect = effectStrength(resultFormula.effect, quality);
  if(input.simulationVersion===2 && recipe && !critical && quality>=20){
    if(resultFormula.effect.power>0)effect.power=Math.max(1,effect.power);
    if(resultFormula.effect.seconds>0)effect.seconds=Math.max(1,effect.seconds);
  }
  if (alteration && !critical) {
    effect.power = Math.round(effect.power*(1+alteration.match*.09));
    effect.seconds += alteration.clash ? 0 : 6*extras.length;
  }
  const potion: Stack = { id: resultFormula.product, quantity: 1, ...(resultFormula.product==='unstable-mixture'?{sample:{base,ingredients:[...ingredients]}}:{}), potion: {
    quality, value: potionValue(itemById.get(resultFormula.product)!.baseValue, quality), effect,
    ...(reaction || alteration ? {details:{
      componentRarity:bounded(reaction?.componentRarity ?? 0),
      onset:bounded(65-(reaction?.homogeneity ?? 25)*.36-(reaction?.potential ?? 0)*.18),
      purity:bounded(reaction?.purity ?? 50), saturation:bounded(reaction?.saturation ?? 50),
      stability:bounded((reaction?.stability ?? 50)+(alteration?.steady ? 9 : 0)),
      toxicity:bounded((reaction?.toxicity ?? 0)+(alteration?.clash ? 25 : 0)-(alteration?.cleanse ? 10 : 0)),
      ...(!critical && alteration?.secondary ? {secondary:alteration.secondary} : {}),
      ...(!critical && alteration?.clash ? {sideEffect:alteration.clash} : {}),
    }} : {})
  } };
  const bag = potion.id==='unstable-mixture'?consumed.bag:addItems(consumed.bag, potion);
  if (!bag) return { ok: false, reason: 'space' };
  const previous = progress.stats[potion.id];
  const stats = { ...progress.stats, [potion.id]: { count: (previous?.count ?? 0) + 1,
    best: Math.max(previous?.best ?? 0, quality) } };
  const successful = quality >= 20 && !critical && Boolean(recipe);
  const discovered = Boolean(recipe && successful && !progress.discovered.includes(recipe.id));
  const properties = { ...progress.properties };
  if (successful && (!progress.progression || input.simulationVersion!==2)) {
    for (const id of new Set(ingredients)) {
      const hidden = itemById.get(id)!.traits.hidden ?? [];
      properties[id] = [...new Set([...(properties[id] ?? []), ...hidden])];
    }
  }
  const oldMastery=recipe && progress.mastery?.[recipe.id];
  const entry=recipe && successful && replayLegacy && oldMastery ? {...oldMastery,best:Math.max(oldMastery.best,quality)} : recipe && successful ? research(progress.mastery?.[recipe.id],input,quality,
    [...new Set(ingredients.flatMap(id=>properties[id] ?? []))],variation) : undefined;
  const analysis: string[]=[];
  if (reaction) {
    analysis.push(critical?'Критический срыв реакции.':reaction.stage<4 ? 'Реакция разлита раньше завершения стадий.' : 'Все четыре стадии завершены.');
    if(input.base==='moon-water')analysis.push('Лунная основа замедлила реакцию, увеличив устойчивость.');
    if(input.catalyst)analysis.push('Стабилизирующая соль уменьшила примеси от перегрева, но снизила чистоту и насыщенность исходного настоя.');
    if (reaction.toxicity>15) analysis.push('Перегрев повысил токсичность.');
    if (reaction.homogeneity>65) analysis.push('Перемешивание сделало настой однородным.');
    if (!recipe) analysis.push('Компоненты не образовали известной основы.');
    if (extras.length) analysis.push(alteration?.clash ? 'Свойства добавки конфликтуют: появился побочный эффект.' : 'Добавка изменила действие настоя.');
    const newly=[...new Set(ingredients.flatMap(id=>(properties[id] ?? []).filter(p=>!progress.properties[id]?.includes(p))))];
    if (newly.length) analysis.push('Новые свойства: '+newly.map(p=>effectById.get(p)?.name ?? p).join(', ')+'.');
    if (entry) analysis.push('Мастерство: '+ranks[masteryRank(entry)]+'.');
  }
  const bestVar=variation && progress.variations?.[variation];
  const next:AlchemyProgress = {
    ...progress, bag, chest:consumed.chest, stats, properties,
    ...(recipe && entry ? {mastery:{...progress.mastery,[recipe.id]:entry}} : {}),
    ...(recipe && variation && successful && (!bestVar || quality>=bestVar.best) ? { variations: {
      ...progress.variations,[variation]:{recipe:recipe.id,best:quality,name:bestVar && bestVar.name || 'Опыт: '+extras.map(id=>itemById.get(id)!.name).join(' + '),
      input:structuredClone({...input,sources:undefined,portions:undefined,baseRecipe:recipe.id})} } } : {}),
    ...(recipe && !variation && reaction && successful && (!progress.profiles?.[recipe.id] || quality >= (progress.profiles[recipe.id].recordedQuality ?? previous?.best ?? 0)) ? { profiles: { ...progress.profiles, [recipe.id]: structuredClone({...input,sources:undefined,portions:undefined,recordedQuality:quality}) } } : {}),
    discovered: discovered && recipe ? [...progress.discovered, recipe.id] : progress.discovered,
  };
  const output=progress.progression && input.simulationVersion===2 && !replayLegacy ? recordExperiment(progress,next,input,successful?recipe?.id:undefined,quality):next;
  // Continuous experiments reveal one property at a time after the recipe transaction.
  // Describe that actual persisted discovery on the result screen, including failed experiments.
  if(input.simulationVersion===2){
    const newly=[...new Set(ingredients.flatMap(id=>(output.properties[id]??[]).filter(p=>!progress.properties[id]?.includes(p))))];
    if(newly.length&&!analysis.some(line=>line.startsWith('Новые свойства:')))analysis.unshift('Новые свойства: '+newly.map(p=>effectById.get(p)?.name??p).join(', ')+'.');
  }
  return {ok:true,potion,discovered,analysis,progress:output};
}

/** Convert an old set-point trace to fire intensity at the current fixed step.
 * Keep historical quality/recipe knowledge; replay only uses the current stock. */
function continuousProfile(progress:AlchemyProgress, input:BrewInput):BrewInput {
  if(input.simulationVersion===2)return {...input,sources:undefined,portions:undefined};
  const actionCount=Math.min(input.actions?.length??0,Math.floor(MAX_REACTION_STEPS/8));
  const result:BrewInput={...input,simulationVersion:2,sources:undefined,portions:undefined,
    actions:(input.actions??[]).slice(0,actionCount).flatMap(a=>Array.from({length:8},()=>({heat:bounded((a.heat-20)/.8),stir:a.stir}))),
    steps:input.steps?.map(s=>({...s,at:Math.min(actionCount,s.at)*8}))};
  const reference={...progress,bag:emptySlots(0),chest:emptySlots(0),mastery:{}};
  // Legacy action sequences can be short. Extend with the same model against a
  // neutral reference, never grant ideal stock or change the real batch.
  for(let n=result.actions!.length;n<MAX_REACTION_STEPS;n++){
    const current=previewReaction(reference,result);
    if(current.stage===4 || current.critical)break;
    result.actions!.push({heat:bounded((current.target-20)/.8),stir:[65,0,65,0][current.stage]});
  }
  return result;
}
export function quickBrew(progress: AlchemyProgress, id: string, improvedCauldron = false, equipment: readonly string[] = []): BrewResult {
  const legacyReplay=(input:BrewInput):BrewResult=>{
    const legacy=input.simulationVersion!==2;
    const updated=continuousProfile(progress,input);
    const result=brew(progress,updated,improvedCauldron,equipment,legacy);
    return result.ok && legacy ? {...result,analysis:['Старый профиль переведён в непрерывную варку; качество зависит от текущих партий.',...result.analysis]}:result;
  };
  const variant = progress.variations?.[id];
  if (variant && progress.discovered.includes(variant.recipe)) return legacyReplay(variant.input);
  const recipe = recipeById.get(id);
  if (!recipe || !progress.discovered.includes(id)) return { ok: false, reason: 'unknown' };
  const profile = progress.profiles?.[id];
  if (profile) return legacyReplay(profile);
  const baseline: BrewInput={base:recipe.base,ingredients:recipe.ingredients,temperature:recipe.temperature,mixing:60,method:'whole',actions:[]};
  return legacyReplay(baseline);
}
