import { task } from '../guide.ts';
import { brewAtBench } from '../../game/alchemy/workbench.ts';
import { priceOf, purchase, supplyIds, type Grade } from '../../game/systems/supplier.ts';
import { brew, quickBrew, qualityLabel } from '../../game/alchemy/brewing.ts';
import type { AlchemyProgress, BrewResult } from '../../game/alchemy/brewing.ts';
import { masteryRank } from '../../game/alchemy/mastery.ts';
import { claimSupplies, type TradeContext, type TradeState } from '../../game/systems/trade.ts';
import { TradeView, type TradePanel } from './trade-view.ts';
import { itemById } from '../../game/alchemy/catalog.ts';
import type { ShopSession } from '../../game/systems/session.ts';
import type { Point } from '../../game/model.ts';
import { BrewView } from './brew-view.ts';
import { Grimoire } from './grimoire.ts';
import { StorageView } from './storage-view.ts';
import { button, pressed, node, glyph, iconButton, sprite } from './elements.ts';
import './panels.css';

type Panel = TradePanel | 'supplier' | 'bag' | 'chest' | 'cauldron' | 'grimoire';
const shortLabels: Partial<Record<Panel,string>>={cauldron:'Котёл',supplier:'Закупки',bag:'Сумка',day:'Итоги'};
const labels: Record<Panel, string> = {
  trade: 'Прилавок', display: 'Витрина', upgrades: 'Улучшения', day: 'Итоги дня', supplier: 'Закупки у Агаты', bag: 'Инвентарь', chest: 'Сундук ингредиентов', cauldron: 'Алхимический котёл', grimoire: 'Гримуар',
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
  private readonly shop = new TradeView();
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
    this.tabs = ['trade', 'display', 'upgrades', 'supplier', 'day'].includes(panel) ? ['trade', 'display', 'supplier', 'upgrades', 'day'] : panel === 'chest' ? ['chest'] : panel === 'bag' ? ['bag'] : ['cauldron', 'grimoire', 'bag'];
    this.storage.reset(panel === 'chest');
    this.cauldron.reset();
    this.status('');
    this.dialog.showModal();
    this.render();
  }

  private status = (text: string): void => { this.statusLabel.textContent = text; };

  private readonly render = (): void => {
    const { alchemy, trade, gold } = this.session;
    const tabs = this.tabs.length > 1 ? this.tabs.map(panel => pressed(iconButton(panel, shortLabels[panel] ?? labels[panel], () => {
      this.panel = panel; if(panel==='grimoire')task('book');
      this.switchPanel();
    }), this.panel === panel)) : [];
    this.title.replaceChildren(glyph(this.panel),document.createTextNode(labels[this.panel]));
    this.nav.hidden = !tabs.length;
    this.nav.replaceChildren(...tabs);
    const top = this.content.scrollTop;
    const columns = ['.brew-shelf', '.brew-center', '.brew-parameters'];
    const offsets = columns.map(selector => this.content.querySelector(selector)?.scrollTop ?? 0);
    if (['trade', 'display', 'upgrades', 'day'].includes(this.panel)) {
      this.content.replaceChildren(this.shop.render(this.panel as TradePanel, this.session, this.render,
        (next, message) => { void this.commitCommerce(trade, alchemy, next, message); }, this.status,
        () => { void this.endDay(); }));
    } else if (this.panel === 'supplier') {
      const shop = node('section', 'supplier-board');
      const summary=node('div','trade-bar');summary.append(glyph('coin'),node('h3','',`Баланс · ${this.session.gold} зол.`),
        node('p', 'alchemy-muted', 'У каждой партии свои свойства. Редкая партия не всегда лучше устойчивой обычной.'));
      shop.append(summary,button('Попросить помощь Агаты', () => {
        const result = claimSupplies({ trade, alchemy, gold });
        if (!result.ok) return this.status(result.reason);
        void this.commitCommerce(trade, alchemy, result, 'Агата поделилась ингредиентами.');
      }));
      for (const id of supplyIds) {
        const row = node('div', 'supplier-row');
        const heading=node('div','item-heading');heading.append(sprite(itemById.get(id)!.icon),node('strong','',itemById.get(id)!.name));row.append(heading);
        for (const grade of ['common','fine','rare'] as Grade[]) {
          if (id === 'water' && grade !== 'common') continue;
          const name = { common: 'Обычная', fine: 'Отборная', rare: 'Редкая' }[grade];
          const buy=button('', () => {
            const result = purchase(alchemy, this.session.gold, this.session.clock.day, id, grade);
            if (!result) return this.status('Недостаточно золота, места или запас партии исчерпан.');
            void this.commit(alchemy, result.progress, 'Покупка в инвентаре.', undefined, result.gold);
          });
          buy.append(node('span','',name),node('strong','',`${priceOf(id,grade)} зол.`));row.append(buy);
        }
        shop.append(row);
      }
      this.content.replaceChildren(shop);
    } else if (this.panel === 'cauldron') {
      this.content.replaceChildren(this.cauldron.render(alchemy, this.render, input => {
        if(this.busy)return;
        const source = (['bag','chest'] as const).find(c=>alchemy[c].some(s=>s?.id===input.base));
        const slot = source ? alchemy[source].findIndex(s=>s?.id===input.base) : -1;
        const result = input.portions && source ? brewAtBench(alchemy,{source,slot,id:input.base,method:'whole'},input.portions,input,trade.upgrades.includes('cauldron'),trade.upgrades)
          : brew(alchemy,input,trade.upgrades.includes('cauldron'),trade.upgrades);
        void this.finish(alchemy,result);
      }, trade.upgrades.includes('cauldron'), trade.upgrades));
    } else if (this.panel === 'grimoire') {
      this.content.replaceChildren(this.grimoire.render(alchemy, this.render, recipe => {
        this.cauldron.reset(recipe);
        this.panel = 'cauldron';
        this.switchPanel();
      }, recipe => {
        if (!this.busy) void this.finish(alchemy, quickBrew(alchemy, recipe.id, trade.upgrades.includes('cauldron'), trade.upgrades));
      }, next => { void this.commit(alchemy, next, 'Название сохранено.'); }, trade.upgrades));
    } else {
      this.content.replaceChildren(this.storage.render(alchemy, this.panel === 'chest', this.render,
        (previous, next, message) => { void this.commit(previous, next, message); }, this.status, trade.upgrades.includes('analyzer')));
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
    const score = (progress: AlchemyProgress) => Object.entries(progress.mastery ?? {})
      .reduce((sum, [id, mastery]) => sum + masteryRank(mastery, progress.discovered.includes(id)), 0);
    await this.commit(previous, result.progress, message, () => {
      if (this.panel === 'cauldron') {
        this.cauldron.reset();
        task('brewed');this.cauldron.result = potion;
        this.cauldron.analysis = result.analysis;
      }
    }, this.session.gold, { quality, discovered: result.discovered,
      masteryGain: Math.max(0, score(result.progress) - score(previous)) });
  }

  private async commitCommerce(previousTrade: TradeState, previousAlchemy: AlchemyProgress, next: TradeContext, success: string): Promise<void> {
    await this.runCommit(async () => {
      const oldGold=this.session.gold;
      const ok=await this.session.commitTrade(previousTrade,next.trade,previousAlchemy,next.alchemy,this.position(),next.gold);
      if(ok){if(next.trade.status==='open')task('opened');
        if(next.gold>oldGold)task('sold');
        if(next.alchemy.bag!==previousAlchemy.bag && next.gold<oldGold)task('bought');}
      return ok;
    }, success);
  }

  private async endDay(): Promise<void> {
    await this.runCommit(() => this.session.finishDay(this.position()), 'Начался новый день!', () => this.dialog.close());
  }

  private async commit(previous: AlchemyProgress, next: AlchemyProgress, success: string, done?: () => void, balance = this.session.gold, brewed?: { quality: number; discovered: boolean; masteryGain?: number }): Promise<void> {
    await this.runCommit(() => this.session.commitAlchemy(previous, next, this.position(), balance, brewed), success, done);
  }

  private async runCommit(action: () => Promise<boolean>, success: string, done?: () => void): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.content.inert = true;
    this.nav.inert = true;
    this.close.disabled = true;
    this.status('Сохранение…');
    try {
      if (await action()) {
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
