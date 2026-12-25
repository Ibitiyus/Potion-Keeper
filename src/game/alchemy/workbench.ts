import { brew, type AlchemyProgress, type BrewInput, type BrewResult } from './brewing.ts';
import { addItems, remainingStack } from './inventory.ts';
import { neutralBatch, sameBatch, type Batch } from './batches.ts';

export interface Portion {
  source: 'bag' | 'chest';
  slot: number;
  id: string;
  batch?: Batch;
  method: Batch['preparation'];
}

export function brewAtBench(state: AlchemyProgress, base: Portion, parts: Portion[], input: BrewInput): BrewResult {
  const containers = { bag: state.bag.slice(), chest: state.chest.slice() };
  const charges = [];
  for (const portion of [base, ...parts]) {
    const stack = containers[portion.source][portion.slot];
    if (!stack || stack.id !== portion.id || !sameBatch(stack.batch, portion.batch)) return { ok: false, reason: 'missing' };
    charges.push({ ...stack, quantity: 1 });
    containers[portion.source][portion.slot] = remainingStack(stack, 1);
  }
  const result = brew({ ...state, bag: charges }, { ...input, base: base.id, ingredients: parts.map(p => p.id),
    methods: parts.map(p => p.method), charges: parts.map(p => p.batch ?? neutralBatch) });
  if (!result.ok) return result;
  const bag = addItems(containers.bag, result.potion);
  if (!bag) return { ok: false, reason: 'space' };
  return { ...result, progress: { ...result.progress, bag, chest: containers.chest } };
}
