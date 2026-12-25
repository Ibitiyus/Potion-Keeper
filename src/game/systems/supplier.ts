import prices from '../../data/alchemy/supplier.json' with { type: 'json' };
import { neutralBatch } from '../alchemy/batches.ts';
import { addItems } from '../alchemy/inventory.ts';
import type { AlchemyProgress } from '../alchemy/brewing.ts';

export const supplyIds = Object.keys(prices) as (keyof typeof prices)[];
export type Grade = 'common' | 'fine' | 'rare';
export const priceOf = (id: keyof typeof prices, grade: Grade) =>
  Math.ceil(prices[id] * ({ common: 1, fine: 1.5, rare: 2.4 }[grade]));

export function purchase(state: AlchemyProgress, gold: number, day: number, id: keyof typeof prices, grade: Grade, quantity = 1) {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || (grade === 'rare' && quantity > 1)) return;
  const cost = priceOf(id, grade) * quantity;
  if (cost > gold || (id === 'water' && grade !== 'common')) return;
  const ledger = state.purchases ?? [];
  if (grade === 'rare' && ledger.some(entry => entry.day === day && entry.id === id && entry.grade === grade)) return;
  const batch = { ...neutralBatch, rarity: grade, origin: 'Сад Агаты',
    purity: grade === 'common' ? 50 : 85, saturation: grade === 'rare' ? 98 : 60,
    stability: grade === 'rare' ? 42 : 75 };
  const bag = addItems(state.bag, { id, quantity, batch: id === 'water' ? undefined : batch });
  if (!bag) return;
  return { gold: gold - cost, progress: { ...state, bag, purchases: [...ledger, { day, id, grade, cost }] } };
}
