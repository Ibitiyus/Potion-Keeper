import { priceOf, purchase, supplyIds, type Grade } from '../../game/systems/supplier.ts';
import { brew, quickBrew, qualityLabel } from '../../game/alchemy/brewing.ts';
import type { AlchemyProgress, BrewResult } from '../../game/alchemy/brewing.ts';
import { itemById } from '../../game/alchemy/catalog.ts';
import type { ShopSession } from '../../game/systems/session.ts';
import type { Point } from '../../game/model.ts';
import { BrewView } from './brew-view.ts';
import { Grimoire } from './grimoire.ts';
import { StorageView } from './storage-view.ts';
import { button, pressed, node } from './elements.ts';
import './panels.css';

type Panel = 'supplier' | 'bag' | 'chest' | 'cauldron' | 'grimoire';
const labels: Record<Panel, string> = {
  supplier: 'Закупки у Агаты', bag: 'Инвентарь', chest: 'Сундук ингредиентов', cauldron: 'Алхимический котёл', grimoire: 'Гримуар',
};
const errors = {
  invalid: 'Выберите основу и от двух до четырёх ингредиентов.',
  missing: 'Не хватает ингредиентов или основы в инвентаре.',
  space: 'Для готового зелья нужно место. Ингредиенты сохранены.',
  unknown: 'Сначала откройте рецепт ручной варкой.',
};

export class AlchemyPanels {
  readonly dialog = document.querySelector<HTMLDialogElement>('#alchemy-dialog')!;
  private readonly nav = this.dialog.querySelector<HTMLElement>('nav')!;
  private readonly content = this.dialog.querySelector<HTMLElement>('.alchemy-content')!;
  private readonly statusLabel = this.dialog.querySelector<HTMLElement>('[role="status"]')!;
  private readonly title = this.dialog.querySelector<HTMLElement>('h2')!;
  private readonly close = this.dialog.querySelector<HTMLButtonElement>('.alchemy-close')!;
  private readonly storage = new StorageView();
  private readonly cauldron = new BrewView();
  private readonly grimoire = new Grimoire();
  private panel: Panel = 'bag';
  private tabs: Panel[] = [];
  private busy = false;

  constructor(private readonly session: ShopSession, private readonly position: () => Point) {
    this.close.addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('cancel', event => { if (this.busy) event.preventDefault(); });
  }

  open(panel: Panel): void {
    if (this.busy || this.dialog.open) return;
    this.panel = panel;
    this.tabs = panel === 'supplier' ? ['supplier'] : panel === 'chest' ? ['chest'] : panel === 'bag' ? ['bag'] : ['cauldron', 'grimoire', 'bag'];
    this.storage.reset(panel === 'chest');
    this.cauldron.reset();
    this.status('');
    this.dialog.showModal();
    this.render();
  }

  private status = (text: string): void => { this.statusLabel.textContent = text; };

  private readonly render = (): void => {
    const { alchemy } = this.session;
    const tabs = this.tabs.length > 1 ? this.tabs.map(panel => pressed(button(panel === 'cauldron' ? 'Котёл' : labels[panel], () => {
      this.panel = panel;
      this.switchPanel();
    }), this.panel === panel)) : [];
    this.title.textContent = labels[this.panel];
    this.nav.hidden = !tabs.length;
    this.nav.replaceChildren(...tabs);
    const top = this.content.scrollTop;
    const columns = ['.brew-shelf', '.brew-center', '.brew-parameters'];
    const offsets = columns.map(selector => this.content.querySelector(selector)?.scrollTop ?? 0);
    if (this.panel === 'supplier') {
      const shop = node('section', 'storage-detail');
      shop.append(node('h3', '', `Баланс · ${this.session.gold} зол.`));
      for (const id of supplyIds) {
        const row = node('div', 'alchemy-toolbar');
        row.append(node('strong', '', itemById.get(id)!.name));
        for (const grade of ['common','fine','rare'] as Grade[]) {
          if (id === 'water' && grade !== 'common') continue;
          const name = { common: 'Обычная', fine: 'Отборная', rare: 'Редкая' }[grade];
          row.append(button(`${name} · ${priceOf(id, grade)} зол.`, () => {
            const result = purchase(alchemy, this.session.gold, this.session.clock.day, id, grade);
            if (!result) return this.status('Недостаточно золота, места или запас партии исчерпан.');
            void this.commit(alchemy, result.progress, 'Покупка в инвентаре.', undefined, result.gold);
          }));
        }
        shop.append(row);
      }
      this.content.replaceChildren(shop);
    } else if (this.panel === 'cauldron') {
      this.content.replaceChildren(this.cauldron.render(alchemy, this.render, input => {
        if (!this.busy) void this.finish(alchemy, brew(alchemy, input));
      }));
    } else if (this.panel === 'grimoire') {
      this.content.replaceChildren(this.grimoire.render(alchemy, this.render, recipe => {
        this.cauldron.reset(recipe);
        this.panel = 'cauldron';
        this.switchPanel();
      }, recipe => {
        if (!this.busy) void this.finish(alchemy, quickBrew(alchemy, recipe.id));
      }));
    } else {
      this.content.replaceChildren(this.storage.render(alchemy, this.panel === 'chest', this.render,
        (previous, next, message) => { void this.commit(previous, next, message); }, this.status));
    }
    this.content.scrollTop = top;
    columns.forEach((selector, index) => {
      const column = this.content.querySelector(selector);
      if (column) column.scrollTop = offsets[index];
    });
  };

  private switchPanel(): void {
    this.status('');
    this.content.scrollTop = 0;
    this.render();
  }

  private async finish(previous: AlchemyProgress, result: BrewResult): Promise<void> {
    if (!result.ok) {
      this.status(errors[result.reason]);
      return;
    }
    const { potion } = result;
    const quality = potion.potion!.quality;
    const name = itemById.get(potion.id)!.name;
    const message = `${name} · ${qualityLabel(quality).toLocaleLowerCase('ru')} качество ${quality}/100.${result.discovered ? ' Рецепт записан в гримуар.' : ''}`;
    await this.commit(previous, result.progress, message, () => {
      if (this.panel === 'cauldron') {
        this.cauldron.reset();
        this.cauldron.result = potion;
      }
    });
  }

  private async commit(previous: AlchemyProgress, next: AlchemyProgress, success: string, done?: () => void, balance = this.session.gold): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.content.inert = true;
    this.nav.inert = true;
    this.close.disabled = true;
    this.status('Сохранение…');
    try {
      if (await this.session.commitAlchemy(previous, next, this.position(), balance)) {
        done?.();
        this.status(success);
      } else {
        this.status('Изменения не сохранены. Проверьте предупреждение игры или перезагрузите страницу.');
      }
    } finally {
      this.busy = false;
      this.content.inert = false;
      this.nav.inert = false;
      this.close.disabled = false;
      if (this.dialog.open) this.render();
    }
  }
}
