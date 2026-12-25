import { integer, record } from './catalog.ts';

export const preparations = ['whole', 'ground', 'sliced', 'dried', 'extract'] as const;
export interface Batch {
  freshness: number;
  purity: number;
  saturation: number;
  stability: number;
  state: 'fresh' | 'dried' | 'distorted';
  preparation: typeof preparations[number];
  origin: string;
  rarity: 'common' | 'fine' | 'rare';
}

export const neutralBatch: Readonly<Batch> = Object.freeze({
  freshness: 50, purity: 50, saturation: 50, stability: 50,
  state: 'fresh', preparation: 'whole', origin: 'Запасы лавки', rarity: 'common'
});

export function validBatch(value: unknown): value is Batch {
  if (!record(value)) return false;
  return ['freshness', 'purity', 'saturation', 'stability'].every(key => integer(value[key], 0, 100))
    && ['fresh', 'dried', 'distorted'].some(state => state === value.state)
    && preparations.some(method => method === value.preparation)
    && ['common', 'fine', 'rare'].some(rarity => rarity === value.rarity)
    && typeof value.origin === 'string' && value.origin.trim().length > 0;
}

export function sameBatch(left = neutralBatch, right = neutralBatch): boolean {
  return (Object.keys(neutralBatch) as (keyof Batch)[]).every(key => left[key] === right[key]);
}
