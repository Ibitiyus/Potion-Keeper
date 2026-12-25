import { masteryRank, ranks, renameVariation } from '../../game/alchemy/mastery.ts';
import type { AlchemyProgress } from '../../game/alchemy/brewing.ts';
import { effectById, itemById, items, recipes } from '../../game/alchemy/catalog.ts';
import type { Recipe } from '../../game/alchemy/catalog.ts';
import { countItem } from '../../game/alchemy/inventory.ts';
import { button, node, pressed, sprite, glyph, iconButton } from './elements.ts';

const sections = ['Ингредиенты', 'Рецепты', 'Магические свойства', 'Статистика'] as const;
type Section = typeof sections[number];

const propertyName = (id: string) => effectById.get(id)?.name ?? id;

export class Grimoire {
  private section: Section = 'Рецепты';

  render(progress: AlchemyProgress, update: () => void, manual: (recipe: Recipe) => void,
    quick: (recipe: Recipe) => void, save?: (next:AlchemyProgress)=>void, equipment: readonly string[]=[]): HTMLElement {
    const book = node('div', 'grimoire');
    const nav = node('nav', 'alchemy-toolbar');
    nav.setAttribute('aria-label', 'Разделы гримуара');
    for (const section of sections) {
      nav.append(pressed(iconButton(({Ингредиенты:'leaf',Рецепты:'grimoire','Магические свойства':'effect',Статистика:'day'} as const)[section],section, () => { this.section = section; update(); }), this.section === section));
    }
    const pages = node('div', 'grimoire-pages');pages.dataset.section=this.section;
    if (this.section === 'Ингредиенты') this.ingredients(pages, progress);
    if (this.section === 'Рецепты') this.formulas(pages, progress, manual, quick, save, equipment);
    if (this.section === 'Магические свойства') this.properties(pages, progress);
    if (this.section === 'Статистика') this.stats(pages, progress);
    const title=node('div','folio-title');title.append(node('span','','ТРАКТАТ АЛХИМИКА'),node('strong','',this.section),node('span','','POTION KEEPER'));book.append(nav,title,pages);
    return book;
  }

  private ingredients(pages: HTMLElement, progress: AlchemyProgress): void {
    for (const item of items.filter(item => item.category === 'ingredient')) {
      const card = node('article', 'grimoire-card botanical-entry');
      const illustration=node('div','botanical-plate');illustration.append(sprite(item.icon));
      const heading = node('div','item-heading'); heading.append(node('h3','',item.name)); card.append(illustration);
      const known = [...(item.traits.known ?? []), ...(progress.properties[item.id] ?? [])];
      const hidden = (item.traits.hidden ?? []).filter(property => !known.includes(property)).length;
      card.append(heading,node('p','',item.description));const traits=node('div','book-traits');for(const trait of known){const tag=node('span','');tag.append(glyph('effect'),document.createTextNode(propertyName(trait)));traits.append(tag);}card.append(traits);
      if (hidden) card.append(node('p', 'alchemy-muted', `Скрытых свойств: ${hidden}. Откроются при успешном опыте.`));
      pages.append(card);
    }
  }

  private formulas(pages: HTMLElement, progress: AlchemyProgress, manual: (recipe: Recipe) => void,
    quick: (recipe: Recipe) => void, save?: (next:AlchemyProgress)=>void, equipment: readonly string[]=[]): void {
    const summary = node('p', 'grimoire-summary', `Изучено ${progress.discovered.length} из ${recipes.length} рецептов.`);
    pages.append(summary);
    if (!progress.discovered.length) {
      summary.append(' Первая удачная варка откроет запись.');
      const empty=node('div','blank-folio');empty.append(glyph('grimoire'),node('h3','','Здесь будут ваши открытия'),node('p','','Исследуйте ингредиенты в котле. Записи появляются после удачного опыта.'));pages.append(empty);
    }
    for (const recipe of recipes) {
      if (!progress.discovered.includes(recipe.id)) continue;
      const item = itemById.get(recipe.product)!;
      const stat = progress.stats[recipe.product];
      const card = node('article', 'grimoire-card recipe-card');
      const heading = node('div', 'item-heading');
      const illustration=node('div','recipe-plate');illustration.append(sprite(item.icon));heading.append(illustration,node('h3','',item.name));
      const parts = recipe.ingredients.map(id => itemById.get(id)!.name).join(' + ');
      const rank=masteryRank(progress.mastery?.[recipe.id], true);
      const recto=node('div','folio-recto');const verso=node('div','folio-verso');recto.append(heading);
      const mastery=node('div','recipe-mastery');mastery.append(node('span','',ranks[rank]+' · '+rank+'/5'));
      const meter=node('div','stage-meter');for(let i=1;i<=5;i++){const part=node('i');part.dataset.done=String(i<=rank);meter.append(part);}mastery.append(meter);recto.append(mastery);
      const hints=[
        'Повторяйте удачный опыт и пробуйте другой способ подготовки.',
        'На связывании важна однородность, а на заключительной стадии смеси нужен покой.',
        'Добавьте компонент к выбранной формуле. Родственные свойства усиливают действие.',
        'Реагенты из свежей, чистой партии дают лучшую основу для сложных опытов.',
        'Вы освоили этот рецепт. Сравните результаты своих авторских вариантов.',
      ];
      recto.append(node('p','alchemy-muted',hints[rank-1]));
      if (equipment.includes('library')) recto.append(node('p','alchemy-muted',
        'Из библиотеки: '+(recipe.effect.seconds>0 ? 'совместимая добавка продлевает действие настоя, а конфликт свойств этому мешает.' :
        'сначала сравните чистоту партий, затем меняйте обработку по одному компоненту.')));
      const formula=node('div','formula-icons');[recipe.base,...recipe.ingredients].forEach((id,index)=>{if(index)formula.append(node('span','','+'));const icon=sprite(itemById.get(id)!.icon);icon.title=itemById.get(id)!.name;formula.append(icon);});verso.append(formula);
      verso.append(node('p', '', `${parts} · ${itemById.get(recipe.base)!.name}`),
        node('p', '', `${recipe.temperature}° · базовая цена ${item.baseValue} зол.`),
        node('p', 'alchemy-muted', `Приготовлено ${stat?.count ?? 0} · лучший результат ${stat?.best ?? 0}/100`));
      const buttons = node('div', 'alchemy-toolbar');
      const automatic = iconButton('vial','Сварить быстро', () => quick(recipe), 'alchemy-primary');
      const bag = progress.bag;
      const enough = countItem(bag, recipe.base) > 0 && recipe.ingredients.every(id =>
        countItem(bag, id) >= recipe.ingredients.filter(part => part === id).length);
      automatic.disabled = !enough;
      buttons.append(automatic, button('Повторить вручную', () => manual(recipe)));
      if (!enough) verso.append(node('p', 'alchemy-muted', 'Для быстрой варки нужны компоненты в инвентаре.'));
      verso.append(buttons);card.append(recto,verso);
      for(const [key, variant] of Object.entries(progress.variations ?? {})){
        if(variant.recipe!==recipe.id) continue;
        const named=node('section','grimoire-card');
        named.append(node('h4','',variant.name),node('p','alchemy-muted',
          variant.input.ingredients.map(id=>itemById.get(id)!.name).join(' + ')+' · рекорд '+variant.best+'/100'));
        if(save){
          const name=node('input'); name.value=variant.name; name.maxLength=48; name.setAttribute('aria-label','Название авторского рецепта');
          named.append(name,button('Сохранить название',()=>{
            const next=renameVariation(progress,key,name.value); if(next) save(next);
          }));
        }
        const again=button('Повторить авторский настой',()=>quick({...recipe,id:key}));
        again.disabled=countItem(progress.bag,recipe.base)<1 || variant.input.ingredients.some(i=>
          countItem(progress.bag,i)<variant.input.ingredients.filter(s=>s===i).length);
        named.append(again);card.append(named);
      }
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
      const heading=node('div','item-heading');heading.append(glyph('effect'),node('h3','',effect.name));card.append(heading);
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
