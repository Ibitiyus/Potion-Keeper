import { itemById, type Recipe } from './catalog.ts';

// Families can be extended independently of the twelve base recipes.
const families = [
  ['heal','cleanse','ward','stability'], ['mana','magic','spirit','sleep'],
  ['fire','strength'], ['poison','weaken','curse'], ['cold','slow'],
];
const opposed = [['heal','poison'],['cleanse','poison'],['fire','cold'],['ward','curse'],['strength','weaken'],['sleep','fire']];
export function affinity(recipe:Recipe, extra:string[]) {
  const traits=[...new Set(extra.flatMap(id=>[...(itemById.get(id)?.traits.known ?? []),...(itemById.get(id)?.traits.hidden ?? [])]))];
  const main=recipe.effect.id;
  const clash=traits.find(t=>opposed.some(pair=>pair.includes(t) && pair.includes(main) && t!==main));
  const match=traits.filter(t=>families.some(f=>f.includes(main) && f.includes(t))).length;
  return { match, clash, secondary: traits.find(t=>t!==main && t!==clash), steady:traits.includes('stability'), cleanse:traits.includes('cleanse') };
}
