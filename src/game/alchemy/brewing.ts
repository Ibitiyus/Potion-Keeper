import { simulate, type ReactionAction } from './reaction.ts';
import { neutralBatch, type Batch } from './batches.ts';
import { integer, itemById, recipeByCombination, recipeById, recipeKey } from './catalog.ts';
import type { EffectStrength, Recipe } from './catalog.ts';
import { addItems, BAG_SIZE, CHEST_SIZE, emptySlots, removeItems } from './inventory.ts';
import type { Slots, Stack } from './inventory.ts';

export interface BrewStats {
  count: number;
  best: number;
}

export interface MarketState {
  expanded?: boolean;
  open: boolean;
  listings: { stack: Stack; price: number }[];
  servedDay: number;
  sales: number;
}

export interface AlchemyProgress {
  market?: MarketState;
  purchases?: { day: number; id: string; grade: string; cost: number }[];
  profiles?: Record<string, BrewInput>;
  bag: Slots;
  chest: Slots;
  discovered: string[];
  properties: Record<string, string[]>;
  stats: Record<string, BrewStats>;
}

export interface BrewInput {
  base: string;
  ingredients: readonly string[];
  temperature: number;
  mixing: number;
  actions?: ReactionAction[];
  charges?: Batch[];
  methods?: Batch['preparation'][];
  method?: Batch['preparation'];
}
export interface QualityModifiers {
  skill?: number;
  equipment?: number;
  ingredients?: number;
}
type BrewFailure = 'invalid' | 'missing' | 'space' | 'unknown';
export type BrewResult = { ok: false; reason: BrewFailure }
  | { ok: true; progress: AlchemyProgress; potion: Stack; discovered: boolean };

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

export function brew(progress: AlchemyProgress, input: BrewInput): BrewResult {
  const { base, ingredients, temperature, mixing } = input;
  if (itemById.get(base)?.category !== 'base' || ingredients.length < 2 || ingredients.length > 4
    || ingredients.some(id => itemById.get(id)?.category !== 'ingredient')
    || !integer(temperature, 0, 100) || !integer(mixing, 0, 100)) return { ok: false, reason: 'invalid' };
  const consumed = removeItems(progress.bag, [base, ...ingredients]);
  if (!consumed) return { ok: false, reason: 'missing' };
  const recipe = findRecipe(base, ingredients);
  const formula = recipe ?? unstable;
  const reaction = input.actions && simulate(ingredients.map((id,i) => ({ batch: input.charges?.[i] ?? progress.bag.find(stack => stack?.id === id)?.batch ?? neutralBatch, method: input.methods?.[i] ?? input.method ?? 'whole' })), formula.temperature, input.actions);
  const quality = reaction?.quality ?? calculateQuality(temperature, mixing, formula);
  const potion: Stack = { id: formula.product, quantity: 1, potion: {
    quality, value: potionValue(itemById.get(formula.product)!.baseValue, quality),
    effect: effectStrength(formula.effect, quality),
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
  return { ok: true, potion, discovered, progress: {
    ...progress, bag, stats, properties,
    ...(recipe && reaction && quality >= (previous?.best ?? 0) ? { profiles: { ...progress.profiles, [recipe.id]: structuredClone(input) } } : {}),
    discovered: discovered && recipe ? [...progress.discovered, recipe.id] : progress.discovered,
  } };
}

export function quickBrew(progress: AlchemyProgress, id: string): BrewResult {
  const recipe = recipeById.get(id);
  if (!recipe || !progress.discovered.includes(id)) return { ok: false, reason: 'unknown' };
  const profile = progress.profiles?.[id];
  if (profile) return brew(progress, { ...profile, charges: undefined });
  return brew(progress, { base: recipe.base, ingredients: recipe.ingredients, temperature: recipe.temperature, mixing: 60 });
}
