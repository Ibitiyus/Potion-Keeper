import { brew, type AlchemyProgress, type BrewInput, type BrewResult } from './brewing.ts';
import { addItems, remainingStack } from './inventory.ts';
import { sameBatch, type Batch } from './batches.ts';

export interface Portion {
  source: 'bag' | 'chest';
  slot: number;
  id: string;
  batch?: Batch;
  method: Batch['preparation'];
}

export function brewAtBench(state: AlchemyProgress, base: Portion, parts: Portion[], input: BrewInput, improvedCauldron = false, equipment: readonly string[] = []): BrewResult {
  const containers = { bag: state.bag.slice(), chest: state.chest.slice() };
  const charges = [];
  for (const portion of [base, ...parts]) {
    const stack = containers[portion.source][portion.slot];
    if (!stack || stack.id !== portion.id || !sameBatch(stack.batch, portion.batch)) return { ok: false, reason: 'missing' };
    charges.push({ ...stack, quantity: 1 });
    containers[portion.source][portion.slot] = remainingStack(stack, 1);
  }
  const result = brew({ ...state, bag: charges }, { ...input, base: base.id, ingredients: parts.map(p => p.id),
    steps: parts.map((p,i) => ({ method:p.method, at:input.steps?.[i]?.at ?? 0 })) }, improvedCauldron, equipment);
  if (!result.ok) return result;
  const bag = addItems(containers.bag, result.potion);
  if (!bag) return { ok: false, reason: 'space' };
  return { ...result, progress: { ...result.progress, bag, chest: containers.chest } };
}
