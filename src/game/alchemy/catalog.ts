import itemData from '../../data/alchemy/items.json' with { type: 'json' };
import recipeData from '../../data/alchemy/recipes.json' with { type: 'json' };
import effectData from '../../data/alchemy/effects.json' with { type: 'json' };

export const categories = {
  ingredient: 'Ингредиенты', potion: 'Зелья', base: 'Основы',
  material: 'Материалы', quest: 'Квестовые', equipment: 'Экипировка',
} as const;
export type Category = keyof typeof categories;
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';
export const rarities: Record<Rarity, string> = {
  common: 'Обычный', uncommon: 'Необычный', rare: 'Редкий', legendary: 'Легендарный',
};

export interface Item {
  id: string;
  name: string;
  description: string;
  category: Category;
  rarity: Rarity;
  icon: string;
  baseValue: number;
  maxStack: number;
  traits: {
    known?: string[];
    hidden?: string[];
    solvent?: string;
    effect?: string;
    [key: string]: unknown;
  };
}

export interface Effect {
  id: string;
  name: string;
  available: boolean;
}

export interface EffectStrength {
  id: string;
  power: number;
  seconds: number;
}

export interface Recipe {
  id: string;
  base: string;
  ingredients: string[];
  product: string;
  temperature: number;
  stability: number;
  effect: EffectStrength;
}

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function integer(value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

const identifier = (value: string) => /^[a-z][a-z0-9-]*$/.test(value);
export const recipeKey = (base: string, ingredients: readonly string[]) =>
  [base, ...[...ingredients].sort()].join('/');

export function verifyCatalog(items: readonly Item[], recipes: readonly Recipe[], effects: readonly Effect[]): void {
  const unique = (values: readonly { id: string }[]) =>
    new Set(values.map(value => value.id)).size === values.length && values.every(value => identifier(value.id));
  const effectIds = new Set(effects.map(effect => effect.id));
  const indexed = new Map(items.map(item => [item.id, item]));
  if (![items, recipes, effects].every(unique)) throw new Error('В каталоге есть повторяющиеся или недопустимые ID.');
  for (const effect of effects) {
    if (!effect.name?.trim() || typeof effect.available !== 'boolean') throw new Error(`Эффект: ${effect.id}`);
  }
  for (const item of items) {
    const { traits } = item;
    if (!Object.hasOwn(categories, item.category) || !Object.hasOwn(rarities, item.rarity)
      || !item.name?.trim() || !item.description?.trim() || !identifier(item.icon)
      || !integer(item.baseValue, 0) || !integer(item.maxStack, 1, 999) || !record(traits)
      || (item.category === 'potion' && (!traits.effect || !effectIds.has(traits.effect)))
      || (item.category === 'base' && !traits.solvent)
      || (item.category === 'ingredient' && [traits.known, traits.hidden].some(list =>
        !Array.isArray(list) || !list.length || list.some(id => !effectIds.has(id))))) {
      throw new Error(`Некорректный предмет: ${item.id}`);
    }
  }
  const keys = new Set<string>();
  for (const recipe of recipes) {
    const key = recipeKey(recipe.base, recipe.ingredients);
    if (keys.has(key) || indexed.get(recipe.base)?.category !== 'base'
      || recipe.ingredients.length < 2 || recipe.ingredients.length > 4
      || recipe.ingredients.some(id => indexed.get(id)?.category !== 'ingredient')
      || !integer(recipe.temperature, 0, 100) || !integer(recipe.stability, 0, 100)
      || indexed.get(recipe.product)?.category !== 'potion'
      || indexed.get(recipe.product)?.traits.effect !== recipe.effect.id
      || !integer(recipe.effect.power, 0) || !integer(recipe.effect.seconds, 0)) {
      throw new Error(`Некорректный рецепт: ${recipe.id}`);
    }
    keys.add(key);
  }
}

export const items = itemData as Item[];
export const recipes: Recipe[] = recipeData;
export const effects: Effect[] = effectData;
verifyCatalog(items, recipes, effects);

export const itemById: ReadonlyMap<string, Item> = new Map(items.map(item => [item.id, item]));
export const effectById: ReadonlyMap<string, Effect> = new Map(effects.map(effect => [effect.id, effect]));
export const recipeById: ReadonlyMap<string, Recipe> = new Map(recipes.map(recipe => [recipe.id, recipe]));
export const recipeByCombination: ReadonlyMap<string, Recipe> = new Map(
  recipes.map(recipe => [recipeKey(recipe.base, recipe.ingredients), recipe]),
);
