import { effectById, integer, itemById, recipeById, record, type Recipe } from './catalog.ts';
import { preparations, validBatch } from './batches.ts';
import type { AlchemyProgress, BrewInput } from './brewing.ts';

export interface Mastery {
  experiments: string[];
  methods: string[];
  properties: string[];
  variations: string[];
  best: number;
}
export interface Variation { recipe: string; name: string; input: BrewInput; best: number }
export const ranks = ['Неизвестный', 'Открытый', 'Изученный', 'Освоенный', 'Мастерский', 'Совершенный'] as const;
export function masteryRank(m?: Mastery, known = false): number {
  if (!m) return known ? 1 : 0;
  let rank = 1;
  if (m.best >= 40 && m.experiments.length >= 2) rank = 2;
  if (rank === 2 && m.best >= 60 && m.methods.length >= 2 && m.experiments.length >= 3) rank = 3;
  if (rank === 3 && m.best >= 70 && m.properties.length && m.variations.length && m.experiments.length >= 4) rank = 4;
  if (rank === 4 && m.best >= 80 && m.methods.length >= 3 && m.experiments.length >= 6) rank = 5;
  return rank;
}
export function research(old: Mastery | undefined, input: BrewInput, quality: number, found: string[], variant?: string): Mastery {
  const unique = (list: string[] | undefined, more: string[]) => [...new Set([...(list ?? []), ...more])].slice(0,32);
  // Only coarse, materially different actions count. Appending waits cannot farm experience.
  const path = (input.actions ?? []).map(a => Math.floor(a.heat/20) + ':' + Math.floor(a.stir/25));
  const signature = [(input.actions ? input.ingredients : [...input.ingredients].sort()).join('>'),input.steps?.map(s=>s.method+':'+Math.min(3,Math.floor(s.at/3))).join(',') ?? input.method ?? 'whole',path.filter((x,i) => x !== path[i-1]).slice(0,6).join('/')].join('|');
  return { best: Math.max(old?.best ?? 0,quality), experiments: unique(old?.experiments,[signature]),
    properties: unique(old?.properties,found).sort(), methods: unique(old?.methods,input.steps?.map(s=>s.method) ?? [input.method ?? 'whole']),
    variations: unique(old?.variations,variant ? [variant] : []) };
}

export function validProfile(v: unknown): v is BrewInput {
  if (!record(v) || typeof v.base !== 'string' || itemById.get(v.base)?.category !== 'base'
    || !Array.isArray(v.ingredients) || v.ingredients.length < 2 || v.ingredients.length > 4
    || !v.ingredients.every(id=>itemById.get(id)?.category === 'ingredient') || !integer(v.temperature,0,100)
    || !integer(v.mixing,0,100) || (v.method !== undefined && !preparations.some(p=>p===v.method))) return false;
  if(v.catalyst!==undefined&&v.catalyst!==true)return false;
  if((v.catalyst===true||v.base==='moon-water')&&v.simulationVersion!==2)return false;
  if(v.simulationVersion!==undefined && (v.simulationVersion!==2||!Array.isArray(v.actions)||v.actions.length>720))return false;
  const ids=[v.base,...v.ingredients];
  if(v.sources!==undefined&&(!Array.isArray(v.sources)||v.sources.length!==ids.length||v.sources.some(s=>!record(s)||!['bag','chest'].includes(String(s.container))||!integer(s.slot,0))))return false;
  if(v.portions!==undefined&&(!Array.isArray(v.portions)||v.portions.length!==ids.length||v.portions.some((p,i)=>!record(p)||!['bag','chest'].includes(String(p.source))||!integer(p.slot,0)||p.id!==ids[i]||!preparations.some(s=>s===p.method)||(p.batch!==undefined&&!validBatch(p.batch)))))return false;
  if(v.recordedQuality!==undefined && !integer(v.recordedQuality,0,100)) return false;
  const actionCount=Array.isArray(v.actions) ? v.actions.length : 0;
  if (v.steps!==undefined && (!Array.isArray(v.steps) || v.steps.length!==v.ingredients.length
    || !v.steps.every((s,i,array)=>record(s) && integer(s.at,0,actionCount) && (i ? s.at>=array[i-1].at : s.at===0)
      && preparations.some(p=>p===s.method)))) return false;
  return (v.baseRecipe === undefined || (typeof v.baseRecipe==='string' && recipeById.has(v.baseRecipe)))
    && (v.actions === undefined || (Array.isArray(v.actions)
      && v.actions.every(a=>record(a) && typeof a.heat === 'number' && a.heat >= 0 && a.heat <= 100
        && typeof a.stir === 'number' && a.stir >= 0 && a.stir <= 100)));
}

export const variationId = (recipe: Recipe, extras: readonly string[]) => ['variation',recipe.id,...[...extras].sort()].join(':');
export function extraParts(recipe: Recipe, ingredients: readonly string[]): string[] | undefined {
  const extras = [...ingredients];
  for (const id of recipe.ingredients) {
    const index = extras.indexOf(id);
    if (index < 0) return;
    extras.splice(index, 1);
  }
  return extras;
}
export function validResearch(value: unknown): boolean {
  if (!record(value)) return false;
  const list = (v: unknown, check:(s:string)=>boolean) => Array.isArray(v) && v.length <= 32 &&
    new Set(v).size===v.length && v.every(s=>typeof s==='string' && s.length>0 && s.length<=256 && check(s));
  if (value.profiles !== undefined && (!record(value.profiles) || !Object.entries(value.profiles).every(([id,p])=>{
    const recipe=recipeById.get(id);
    return recipe && validProfile(p) && (p.base===recipe.base||p.base==='moon-water'&&recipe.base==='water') && extraParts(recipe,p.ingredients)?.length===0;
  }))) return false;
  if (value.mastery !== undefined && (!record(value.mastery) || !Object.entries(value.mastery).every(([id,m])=>
    recipeById.has(id) && record(m) && integer(m.best,0,100) && list(m.experiments,()=>true) &&
    list(m.methods,s=>preparations.some(p=>p===s)) && list(m.properties,s=>effectById.has(s)) &&
    list(m.variations,s=>s.startsWith('variation:'+id+':'))))) return false;
  return value.variations===undefined || (record(value.variations) && Object.entries(value.variations).every(([id,v])=>{
    if (!record(v) || typeof v.recipe!=='string' || typeof v.name!=='string' || !v.name.trim() || v.name.length>48 ||
      !integer(v.best,20,100) || !validProfile(v.input)) return false;
    const r=recipeById.get(v.recipe);
    const extras=r && extraParts(r,v.input.ingredients);
    return r && (v.input.base===r.base||v.input.base==='moon-water'&&r.base==='water') && v.input.baseRecipe===r.id && extras?.length && variationId(r,extras)===id;
  }));
}
export function renameVariation(progress:AlchemyProgress,id:string,rawName:string):AlchemyProgress | undefined {
  const entry=progress.variations?.[id], name=rawName.trim();
  if (!entry || !name || name.length>48) return;
  return {...progress, variations:{...progress.variations,[id]:{...entry,name}}};
}
