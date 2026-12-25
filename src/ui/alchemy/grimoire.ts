import { calculateQuality } from '../../game/alchemy/brewing.ts';
import type { AlchemyProgress } from '../../game/alchemy/brewing.ts';
import { effectById, itemById, items, recipes } from '../../game/alchemy/catalog.ts';
import type { Recipe } from '../../game/alchemy/catalog.ts';
import { countItem } from '../../game/alchemy/inventory.ts';
import { button, node, pressed, sprite } from './elements.ts';

const sections = ['Ингредиенты', 'Рецепты', 'Магические свойства', 'Статистика'] as const;
type Section = typeof sections[number];

const propertyName = (id: string) => effectById.get(id)?.name ?? id;

export class Grimoire {
  private section: Section = 'Рецепты';

  render(progress: AlchemyProgress, update: () => void, manual: (recipe: Recipe) => void,
    quick: (recipe: Recipe) => void): HTMLElement {
    const book = node('div', 'grimoire');
    const nav = node('nav', 'alchemy-toolbar');
    nav.setAttribute('aria-label', 'Разделы гримуара');
    for (const section of sections) {
      nav.append(pressed(button(section, () => { this.section = section; update(); }), this.section === section));
    }
    const pages = node('div', 'grimoire-pages');
    if (this.section === 'Ингредиенты') this.ingredients(pages, progress);
    if (this.section === 'Рецепты') this.formulas(pages, progress, manual, quick);
    if (this.section === 'Магические свойства') this.properties(pages, progress);
    if (this.section === 'Статистика') this.stats(pages, progress);
    book.append(nav, pages);
    return book;
  }

  private ingredients(pages: HTMLElement, progress: AlchemyProgress): void {
    for (const item of items.filter(item => item.category === 'ingredient')) {
      const card = node('article', 'grimoire-card');
      const heading = node('div', 'item-heading');
      heading.append(sprite(item.icon), node('h3', '', item.name));
      const known = [...(item.traits.known ?? []), ...(progress.properties[item.id] ?? [])];
      const hidden = (item.traits.hidden ?? []).filter(property => !known.includes(property)).length;
      card.append(heading, node('p', '', item.description), node('p', '', known.map(propertyName).join(' · ')));
      if (hidden) card.append(node('p', 'alchemy-muted', `Скрытых свойств: ${hidden}. Откроются при успешном опыте.`));
      pages.append(card);
    }
  }

  private formulas(pages: HTMLElement, progress: AlchemyProgress, manual: (recipe: Recipe) => void,
    quick: (recipe: Recipe) => void): void {
    const summary = node('p', 'grimoire-summary', `Изучено ${progress.discovered.length} из ${recipes.length} рецептов.`);
    pages.append(summary);
    if (!progress.discovered.length) summary.append(' Первая удачная варка откроет запись.');
    for (const recipe of recipes) {
      if (!progress.discovered.includes(recipe.id)) continue;
      const item = itemById.get(recipe.product)!;
      const stat = progress.stats[recipe.product];
      const card = node('article', 'grimoire-card recipe-card');
      const heading = node('div', 'item-heading');
      heading.append(sprite(item.icon), node('h3', '', item.name));
      const parts = recipe.ingredients.map(id => itemById.get(id)!.name).join(' + ');
      const quickQuality = calculateQuality(recipe.temperature, 60, recipe);
      card.append(heading, node('p', '', `${parts} · ${itemById.get(recipe.base)!.name}`),
        node('p', '', `${recipe.temperature}° · базовая цена ${item.baseValue} зол.`),
        node('p', 'alchemy-muted', `Приготовлено ${stat?.count ?? 0} · лучший результат ${stat?.best ?? 0}/100`));
      const buttons = node('div', 'alchemy-toolbar');
      const automatic = button(`Сварить быстро · ${quickQuality}`, () => quick(recipe), 'alchemy-primary');
      const bag = progress.bag;
      const enough = countItem(bag, recipe.base) > 0 && recipe.ingredients.every(id =>
        countItem(bag, id) >= recipe.ingredients.filter(part => part === id).length);
      automatic.disabled = !enough;
      buttons.append(automatic, button('Повторить вручную', () => manual(recipe)));
      if (!enough) card.append(node('p', 'alchemy-muted', 'Для быстрой варки нужны компоненты в инвентаре.'));
      card.append(buttons);
      pages.append(card);
    }
  }

  private properties(pages: HTMLElement, progress: AlchemyProgress): void {
    const known = new Set(items.flatMap(item => [...(item.traits.known ?? []), ...(progress.properties[item.id] ?? [])]));
    for (const recipe of recipes) {
      if (progress.discovered.includes(recipe.id)) known.add(recipe.effect.id);
    }
    for (const id of known) {
      const effect = effectById.get(id)!;
      const card = node('article', 'grimoire-card');
      card.append(node('h3', '', effect.name));
      if (!effect.available) card.append(node('p', 'alchemy-muted', 'Доступно для изучения. Применение пока недоступно.'));
      pages.append(card);
    }
  }

  private stats(pages: HTMLElement, progress: AlchemyProgress): void {
    const entries = Object.entries(progress.stats);
    pages.append(node('p', 'grimoire-summary', `Всего сварено: ${entries.reduce((sum, [, stat]) => sum + stat.count, 0)}.`));
    for (const [id, stat] of entries) {
      const item = itemById.get(id)!;
      const card = node('article', 'grimoire-card');
      const heading = node('div', 'item-heading');
      heading.append(sprite(item.icon), node('h3', '', item.name));
      card.append(heading, node('p', '', `${stat.count} шт. · лучший результат ${stat.best}/100`));
      pages.append(card);
    }
  }
}
