import { neutralBatch, sameBatch, validBatch, type Batch } from './batches.ts';
import { effectById, integer, itemById, record } from './catalog.ts';
import type { EffectStrength } from './catalog.ts';

export const BAG_SIZE = 24;
export const CHEST_SIZE = 24;

export interface PotionDetails {
  componentRarity?: number; onset?: number; purity: number; stability: number; toxicity: number; saturation: number;
  secondary?: string; sideEffect?: string;
}
const validDetails = (v: unknown) => record(v)
  && (v.componentRarity===undefined || integer(v.componentRarity,0,100)) && (v.onset===undefined || integer(v.onset,0,100)) && ['purity','stability','toxicity','saturation'].every(k => integer(v[k],0,100))
  && [v.secondary,v.sideEffect].every(e=>e===undefined || typeof e==='string' && effectById.has(e));
const sameDetails = (a?:PotionDetails,b?:PotionDetails) =>
  (!a || !b) ? a===b : a.componentRarity===b.componentRarity && a.onset===b.onset && a.purity===b.purity && a.stability===b.stability && a.toxicity===b.toxicity &&
    a.saturation===b.saturation && a.secondary===b.secondary && a.sideEffect===b.sideEffect;
export interface PotionStats {
  details?: PotionDetails;
  quality: number;
  value: number;
  effect: EffectStrength;
}

export interface Sample {
  base: string;
  ingredients: string[];
}

const validSample = (v: unknown): v is Sample => record(v)
  && typeof v.base==='string' && itemById.get(v.base)?.category==='base'
  && Array.isArray(v.ingredients) && v.ingredients.length>=2 && v.ingredients.length<=4
  && v.ingredients.every(id=>typeof id==='string' && itemById.get(id)?.category==='ingredient');
const sameSample = (a?: Sample,b?: Sample) => (!a || !b) ? a===b :
  a.base===b.base && a.ingredients.length===b.ingredients.length && a.ingredients.every((id,i)=>id===b.ingredients[i]);

export interface Stack {
  id: string;
  quantity: number;
  potion?: PotionStats;
  batch?: Batch;
  sample?: Sample;
}

export type Slots = (Stack | null)[];

export function validStack(value: unknown): value is Stack {
  if (!record(value) || typeof value.id !== 'string') return false;
  const item = itemById.get(value.id);
  if (!item || !integer(value.quantity, 1, item.maxStack)) return false;
  if (value.sample !== undefined && (value.id !== 'unstable-mixture' || !validSample(value.sample))) return false;
  if (value.batch !== undefined && (item.category !== 'ingredient' || !validBatch(value.batch))) return false;
  if (item.category !== 'potion') return value.potion === undefined;
  const potion = value.potion;
  return record(potion) && integer(potion.quality, 0, 100) && integer(potion.value, 0)
    && (potion.details === undefined || validDetails(potion.details)) && record(potion.effect) && potion.effect.id === item.traits.effect
    && integer(potion.effect.power, 0) && integer(potion.effect.seconds, 0);
}

export function stackMatches(a: Stack, b: Stack): boolean {
  const x = a.potion;
  const y = b.potion;
  return a.id === b.id && sameSample(a.sample,b.sample) && sameBatch(a.batch, b.batch) && (!x || !y ? x === y : x.quality === y.quality && x.value === y.value && sameDetails(x.details,y.details)
    && x.effect.id === y.effect.id && x.effect.power === y.effect.power && x.effect.seconds === y.effect.seconds);
}

export const emptySlots = (size: number): Slots => Array<null>(size).fill(null);

export function countItem(slots: Slots, id: string): number {
  return slots.reduce((sum, stack) => sum + (stack?.id === id ? stack.quantity : 0), 0);
}

export function addItems(slots: Slots, stack: Stack): Slots | undefined {
  const limit = itemById.get(stack.id)?.maxStack;
  if (!limit || !integer(stack.quantity, 1) || !validStack({ ...stack, quantity: 1 })) return;
  if (itemById.get(stack.id)?.category === 'ingredient' && !stack.batch) stack = { ...stack, batch: { ...neutralBatch } };
  let remaining = stack.quantity;
  const next = slots.slice();
  for (let index = 0; index < next.length && remaining; index++) {
    const old = next[index];
    if (!old || !stackMatches(old, stack)) continue;
    const added = Math.min(remaining, limit - old.quantity);
    next[index] = { ...old, quantity: old.quantity + added };
    remaining -= added;
  }
  for (let index = 0; index < next.length && remaining; index++) {
    if (next[index]) continue;
    const added = Math.min(remaining, limit);
    next[index] = { ...stack, quantity: added };
    remaining -= added;
  }
  return remaining ? undefined : next;
}

export function removeItems(slots: Slots, required: readonly string[]): Slots | undefined {
  const next = slots.slice();
  for (const id of required) {
    const index = next.findIndex(stack => stack?.id === id);
    if (index < 0) return;
    const stack = next[index]!;
    next[index] = stack.quantity > 1 ? { ...stack, quantity: stack.quantity - 1 } : null;
  }
  return next;
}

export function moveStack(slots: Slots, from: number, to: number, quantity?: number): Slots | undefined {
  if (from === to || !integer(from, 0, slots.length - 1) || !integer(to, 0, slots.length - 1)) return;
  const source = slots[from];
  if (!source) return;
  const amount = quantity ?? source.quantity;
  if (!integer(amount, 1, source.quantity)) return;
  const target = slots[to];
  const next = slots.slice();
  if (target && !stackMatches(source, target)) {
    if (amount !== source.quantity) return;
    next[from] = target;
    next[to] = source;
  } else {
    const available = itemById.get(source.id)!.maxStack - (target?.quantity ?? 0);
    const moved = quantity === undefined ? Math.min(amount, available) : amount;
    if (moved < 1 || moved > available) return;
    next[from] = remainingStack(source, moved);
    next[to] = { ...source, quantity: (target?.quantity ?? 0) + moved };
  }
  return next;
}

export function remainingStack(stack: Stack, amount: number): Stack | null {
  return amount === stack.quantity ? null : { ...stack, quantity: stack.quantity - amount };
}

export function transferStack(from: Slots, to: Slots, index: number, amount: number): [Slots, Slots] | undefined {
  const stack = from[index];
  if (from === to || !integer(index, 0, from.length - 1) || !stack || !integer(amount, 1, stack.quantity)) return;
  const destination = addItems(to, { ...stack, quantity: amount });
  if (!destination) return;
  const source = from.slice();
  source[index] = remainingStack(stack, amount);
  return [source, destination];
}

export function sortSlots(slots: Slots): Slots {
  return slots.filter((stack): stack is Stack => stack !== null)
    .sort((a, b) => itemById.get(a.id)!.category.localeCompare(itemById.get(b.id)!.category)
      || itemById.get(a.id)!.name.localeCompare(itemById.get(b.id)!.name, 'ru')
      || (b.potion?.quality ?? 0) - (a.potion?.quality ?? 0))
    .reduce<Slots>((next, stack) => addItems(next, stack)!, emptySlots(slots.length));
}
