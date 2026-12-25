import { affinity } from './affinity.ts';
import { extraParts, masteryRank, ranks, research, validProfile, variationId, type Mastery, type Variation } from './mastery.ts';
import { simulate, type ReactionAction } from './reaction.ts';
import { neutralBatch, type Batch } from './batches.ts';
import { effectById, integer, itemById, recipeByCombination, recipeById, recipeKey } from './catalog.ts';
import type { EffectStrength, Recipe } from './catalog.ts';
import { addItems, BAG_SIZE, CHEST_SIZE, emptySlots, removeItems } from './inventory.ts';
import type { Slots, Stack } from './inventory.ts';

export interface BrewStats {
  count: number;
  best: number;
}

export interface AlchemyProgress {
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
  portions?: import('./workbench.ts').Portion[];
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
    discovered: [], properties: {}, stats: {} };
}

export const findRecipe = (base: string, ingredients: readonly string[]): Recipe | undefined =>
  recipeByCombination.get(recipeKey(base, ingredients));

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
  if (selected && progress.discovered.includes(selected.id) && selected.base===input.base && extraParts(selected,input.ingredients)) return selected;
  return findRecipe(input.base,input.ingredients);
}

export function previewReaction(progress: AlchemyProgress, input: BrewInput, improvedCauldron = false, equipment: readonly string[] = []) {
  // Resolve each charge against the stack actually consumed, including repeated ingredients.
  let inventory = progress.bag;
  const charges = input.ingredients.map((id,index)=>{
    const batch = inventory.find(stack=>stack?.id===id)?.batch ?? neutralBatch;
    inventory = removeItems(inventory,[id]) ?? inventory;
    const traits=itemById.get(id)?.traits.known ?? [];
    const affinity=traits.some(t=>['ward','cleanse','cold'].includes(t)) ? 8 :
      traits.some(t=>['poison','fire','spirit'].includes(t)) ? -8 : 0;
    const method=input.steps?.[index]?.method ?? input.method ?? 'whole';
    const steadier=(improvedCauldron ? 12 : 0)+(equipment.includes('mortar') && method==='ground' ? 8 : 0);
    return {at:input.steps?.[index]?.at ?? 0, affinity, batch: steadier ? {...batch,stability:bounded(batch.stability+steadier)} : batch,
      method};
  });
  const recipe=resolveBrew(progress,input);
  const rank=recipe ? masteryRank(progress.mastery?.[recipe.id],progress.discovered.includes(recipe.id)) : 0;
  return simulate(charges,recipe?.temperature ?? 55,input.actions ?? [],45 + (improvedCauldron ? 25 : 0) + Math.max(0,rank-1)*7.5);
}

export function brew(progress: AlchemyProgress, input: BrewInput, improvedCauldron = false, equipment: readonly string[] = []): BrewResult {
  if (!validProfile(input)) return {ok:false,reason:'invalid'};
  const { base, ingredients, temperature, mixing } = input;
  if (itemById.get(base)?.category !== 'base' || ingredients.length < 2 || ingredients.length > 4
    || ingredients.some(id => itemById.get(id)?.category !== 'ingredient')
    || !integer(temperature, 0, 100) || !integer(mixing, 0, 100)) return { ok: false, reason: 'invalid' };
  const consumed = removeItems(progress.bag, [base, ...ingredients]);
  if (!consumed) return { ok: false, reason: 'missing' };
  const recipe = resolveBrew(progress,input);
  const formula = recipe ?? unstable;
  const extras=recipe ? extraParts(recipe,ingredients) ?? [] : [];
  const variation=recipe && extras.length ? variationId(recipe,extras) : undefined;
  const alteration=recipe && extras.length ? affinity(recipe,extras) : undefined;
  const reaction = input.actions && previewReaction(progress,input,improvedCauldron,equipment);
  const quality = Math.min(reaction && reaction.stage<4 ? 25+reaction.stage*20 : 100,
    reaction && reaction.toxicity>70 ? 39 : 100, recipe ? 100 : unstable.stability,
    bounded((reaction?.quality ?? calculateQuality(temperature, mixing, formula))
    + (alteration ? alteration.clash ? -22 : alteration.match*2 : 0)));
  const effect = effectStrength(formula.effect, quality);
  if (alteration) {
    effect.power = Math.round(effect.power*(1+alteration.match*.09));
    effect.seconds += alteration.clash ? 0 : 6*extras.length;
  }
  const potion: Stack = { id: formula.product, quantity: 1, potion: {
    quality, value: potionValue(itemById.get(formula.product)!.baseValue, quality), effect,
    ...(reaction || alteration ? {details:{
      componentRarity:bounded(reaction?.componentRarity ?? 0),
      onset:bounded(65-(reaction?.homogeneity ?? 25)*.36-(reaction?.potential ?? 0)*.18),
      purity:bounded(reaction?.purity ?? 50), saturation:bounded(reaction?.saturation ?? 50),
      stability:bounded((reaction?.stability ?? 50)+(alteration?.steady ? 9 : 0)),
      toxicity:bounded((reaction?.toxicity ?? 0)+(alteration?.clash ? 25 : 0)-(alteration?.cleanse ? 10 : 0)),
      ...(alteration?.secondary ? {secondary:alteration.secondary} : {}),
      ...(alteration?.clash ? {sideEffect:alteration.clash} : {}),
    }} : {})
  } };
  const bag = addItems(consumed, potion);
  if (!bag) return { ok: false, reason: 'space' };
  const previous = progress.stats[potion.id];
  const stats = { ...progress.stats, [potion.id]: { count: (previous?.count ?? 0) + 1,
    best: Math.max(previous?.best ?? 0, quality) } };
  const successful = quality >= 20;
  const discovered = Boolean(recipe && successful && !progress.discovered.includes(recipe.id));
  const properties = { ...progress.properties };
  if (successful) {
    for (const id of new Set(ingredients)) {
      const hidden = itemById.get(id)!.traits.hidden ?? [];
      properties[id] = [...new Set([...(properties[id] ?? []), ...hidden])];
    }
  }
  const entry=recipe && successful ? research(progress.mastery?.[recipe.id],input,quality,
    [...new Set(ingredients.flatMap(id=>properties[id] ?? []))],variation) : undefined;
  const analysis: string[]=[];
  if (reaction) {
    analysis.push(reaction.stage<4 ? 'Реакция разлита раньше завершения стадий.' : 'Все четыре стадии завершены.');
    if (reaction.toxicity>15) analysis.push('Перегрев повысил токсичность.');
    if (reaction.homogeneity>65) analysis.push('Перемешивание сделало настой однородным.');
    if (!recipe) analysis.push('Компоненты не образовали известной основы.');
    if (extras.length) analysis.push(alteration?.clash ? 'Свойства добавки конфликтуют: появился побочный эффект.' : 'Добавка изменила действие настоя.');
    const newly=[...new Set(ingredients.flatMap(id=>(properties[id] ?? []).filter(p=>!progress.properties[id]?.includes(p))))];
    if (newly.length) analysis.push('Новые свойства: '+newly.map(p=>effectById.get(p)?.name ?? p).join(', ')+'.');
    if (entry) analysis.push('Мастерство: '+ranks[masteryRank(entry)]+'.');
  }
  const bestVar=variation && progress.variations?.[variation];
  return { ok: true, potion, discovered, analysis, progress: {
    ...progress, bag, stats, properties,
    ...(recipe && entry ? {mastery:{...progress.mastery,[recipe.id]:entry}} : {}),
    ...(recipe && variation && successful && (!bestVar || quality>=bestVar.best) ? { variations: {
      ...progress.variations,[variation]:{recipe:recipe.id,best:quality,name:bestVar && bestVar.name || 'Опыт: '+extras.map(id=>itemById.get(id)!.name).join(' + '),
      input:structuredClone({...input,baseRecipe:recipe.id})} } } : {}),
    ...(recipe && !variation && reaction && successful && (!progress.profiles?.[recipe.id] || quality >= (progress.profiles[recipe.id].recordedQuality ?? previous?.best ?? 0)) ? { profiles: { ...progress.profiles, [recipe.id]: structuredClone({...input,recordedQuality:quality}) } } : {}),
    discovered: discovered && recipe ? [...progress.discovered, recipe.id] : progress.discovered,
  } };
}

export function quickBrew(progress: AlchemyProgress, id: string, improvedCauldron = false, equipment: readonly string[] = []): BrewResult {
  const variant = progress.variations?.[id];
  if (variant && progress.discovered.includes(variant.recipe)) return brew(progress, variant.input, improvedCauldron,equipment);
  const recipe = recipeById.get(id);
  if (!recipe || !progress.discovered.includes(id)) return { ok: false, reason: 'unknown' };
  const profile = progress.profiles?.[id];
  if (profile) return brew(progress, profile, improvedCauldron,equipment);
  // A legacy discovery has no recorded actions. Build a single reference process against
  // neutral stock, then replay it, unmodified, on the player's actual batches.
  const baseline: BrewInput={base:recipe.base,ingredients:recipe.ingredients,temperature:recipe.temperature,
    mixing:60,method:'whole',actions:[]};
  const reference={...progress,bag:emptySlots(0),mastery:{},discovered:[]};
  for(let n=0;n<48;n++){
    const current=previewReaction(reference,baseline);
    if(current.stage===4) break;
    baseline.actions!.push({heat:Math.round(current.target),stir:[55,35,65,5][current.stage]});
  }
  return brew(progress,baseline,improvedCauldron,equipment);
}
