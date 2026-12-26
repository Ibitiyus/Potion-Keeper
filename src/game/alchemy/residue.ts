import { integer, itemById } from './catalog.ts';
import { addItems, remainingStack, validStack, type Slots, type Stack } from './inventory.ts';
import type { AlchemyProgress } from './brewing.ts';

export const UNSTABLE_ID = 'unstable-mixture';
export const RESIDUE_ID = 'alchemy-residue';
export type ResidueChoice = 'recycle' | 'discard' | 'keep';
export interface MixtureSelection { index: number; quantity: number }
export interface MixtureResult { slots: Slots; mixtures: number; residue: number }

export type UnstableSample = Stack & { id: typeof UNSTABLE_ID; potion: NonNullable<Stack['potion']> };
export const isUnstable = (stack?: Stack|null): stack is UnstableSample =>
  stack?.id === UNSTABLE_ID && validStack(stack);

/**
 * Resolve an uncommitted failed brew. Its progress must already account for
 * ingredient consumption, but not insert the failed potion. The caller commits
 * exactly once against the original snapshot; no reward or repeat mutation here.
 */
export function resolveUnstableBrew(progress: AlchemyProgress, potion: Stack, choice: ResidueChoice): AlchemyProgress | undefined {
  if (!isUnstable(potion)) return;
  if (choice==='discard') return progress;
  const output = choice === 'recycle' ? {id: RESIDUE_ID, quantity: potion.quantity} : choice === 'keep' ? potion : undefined;
  if (!output) return;
  const bag = addItems(progress.bag, output);
  if (!bag) return;
  return {...progress, bag};
}

/** Remove only explicitly selected unstable mixtures, never working potions. */
export function processMixtures(slots: Slots, selected: readonly MixtureSelection[], choice: Exclude<ResidueChoice,'keep'>): MixtureResult | undefined {
  if (!selected.length || (choice!=='recycle'&&choice!=='discard')) return;
  const seen = new Set<number>();
  let mixtures=0;
  const after = slots.slice();
  for (const {index, quantity} of selected) {
    if (!integer(index,0,slots.length-1) || seen.has(index)) return;
    const source=slots[index];
    if (!isUnstable(source) || !integer(quantity,1,source.quantity)) return;
    seen.add(index);
    after[index]=remainingStack(source, quantity);
    mixtures += quantity;
  }
  if (choice==='discard') return {slots:after, mixtures, residue:0};
  const result=addItems(after,{id:RESIDUE_ID,quantity:mixtures});
  return result ? {slots:result,mixtures,residue:mixtures} : undefined;
}

/** Read-only observations. Legacy samples have no ingredient context; no
 * speculative identities or hidden properties are inferred from old saves. */
export function analyzeSample(stack: Stack): string[] {
  if (!isUnstable(stack)) return [];
  const potion = stack.potion;
  const notes:string[]=[];
  if (stack.sample) {
    const labels=stack.sample.ingredients.map(id=>itemById.get(id)!.name);
    notes.push('Состав опыта: '+labels.join(' + ')+'.');
  } else notes.push('Старый образец: состав опыта не записан.');
  const d=potion.details;
  if (d) {
    if (d.toxicity>35) notes.push('Обнаружено много едких примесей. В следующем опыте уменьшите нагрев, если смесь бурлит и дымит.');
    if (d.stability<45) notes.push('Связь компонентов непрочная. Дайте смеси отстояться на слабом огне.');
    if (d.purity<40) notes.push('Образец мутный. Проверьте чистоту исходных компонентов и перемешивайте равномернее.');
    if (d.saturation<40) notes.push('Магические свойства высвободились слабо. Дождитесь активации до завершения варки.');
  }
  if (notes.length===1) notes.push('Зелье не обрело рабочего эффекта. Сравните известные свойства компонентов и измените состав или способ обработки.');
  notes.push('Повторный осмотр этого образца не приносит новых знаний или золота.');
  return notes;
}
