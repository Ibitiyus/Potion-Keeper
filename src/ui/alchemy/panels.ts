import { brew, quickBrew, qualityLabel } from '../../game/alchemy/brewing.ts';
import type { AlchemyProgress, BrewResult } from '../../game/alchemy/brewing.ts';
import { masteryRank } from '../../game/alchemy/mastery.ts';
import { type TradeContext, type TradeState } from '../../game/systems/trade.ts';
import { TradeView, renderSupplier, type TradePanel } from './trade-view.ts';
import { itemById } from '../../game/alchemy/catalog.ts';
import type { ShopSession } from '../../game/systems/session.ts';
import type { Point } from '../../game/model.ts';
import { BrewView } from './brew-view.ts';
import { Grimoire } from './grimoire.ts';
import { ResearchView } from './research-view.ts';
import { progressionView,setTutorial } from '../../game/alchemy/progression.ts';
import { resolveUnstableBrew, UNSTABLE_ID, type ResidueChoice } from '../../game/alchemy/residue.ts';
import { StorageView } from './storage-view.ts';
import { button, pressed, node, glyph, iconButton, sprite } from './elements.ts';
import './panels.css';

type Panel = TradePanel | 'supplier' | 'bag' | 'chest' | 'cauldron' | 'grimoire' | 'research';
const shortLabels: Partial<Record<Panel,string>>={cauldron:'Котёл',supplier:'Закупки',bag:'Сумка',day:'Итоги',research:'Исследовать'};
const labels: Record<Panel, string> = {
  trade: 'Прилавок', display: 'Витрина', upgrades: 'Улучшения', day: 'Итоги дня', supplier: 'Закупки у Агаты', bag: 'Инвентарь', chest: 'Сундук ингредиентов', cauldron: 'Алхимический котёл', grimoire: 'Гримуар', research:'Исследовательский стол',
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
  private readonly research = new ResearchView();
  private pendingBrew?: {previous:AlchemyProgress;result:Extract<BrewResult,{ok:true}>};
  private panel: Panel = 'bag';
  private tabs: Panel[] = [];
  private busy = false;

  constructor(private readonly session: ShopSession, private readonly position: () => Point) {
    this.close.addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('close', () => {this.cauldron.pause();this.pendingBrew=undefined;});

    this.dialog.addEventListener('cancel', event => { if (this.busy) event.preventDefault(); });
  }

  open(panel: Panel): void {
    if (this.busy || this.dialog.open) return;
    this.panel = panel;
    this.tabs = ['trade', 'display', 'upgrades', 'supplier', 'day'].includes(panel) ? ['trade', 'display', 'supplier', 'upgrades', 'day'] : panel === 'chest' ? ['chest'] : panel === 'bag' ? ['bag'] : ['cauldron', 'grimoire', 'research', 'bag'];
    this.storage.reset(panel === 'chest');
    if(!this.cauldron.hasDraft())this.cauldron.reset();
    this.status('');
    this.dialog.showModal();
    this.render();
    this.observeGrimoire();
  }

  private status = (text: string): void => { this.statusLabel.textContent = text; };

  private readonly render = (): void => {
    const { alchemy, trade } = this.session;
    if(this.pendingBrew){this.renderUnstableChoice();return;}
    const tabs = this.tabs.length > 1 ? this.tabs.map(panel => pressed(iconButton(panel, shortLabels[panel] ?? labels[panel], () => {
      this.go(panel);
    }), this.panel === panel)) : [];
    this.title.replaceChildren(glyph(this.panel),document.createTextNode(labels[this.panel]));
    this.nav.hidden = !tabs.length;
    this.nav.replaceChildren(...tabs);
    const priorBrewMode = this.content.querySelector('.brew42-active') ? 'active' : this.content.querySelector('.brew42-prep') ? 'prep' : this.content.querySelector('.brew42-receipt') ? 'receipt' : '';
    const top = this.content.scrollTop;
    const columns = ['.brew-shelf', '.brew-center', '.brew-parameters'];
    const offsets = columns.map(selector => this.content.querySelector(selector)?.scrollTop ?? 0);
    if (['trade', 'display', 'upgrades', 'day'].includes(this.panel)) {
      this.content.replaceChildren(this.shop.render(this.panel as TradePanel, this.session, this.render,
        (next, message) => { void this.commitCommerce(trade, alchemy, next, message); }, this.status,
        () => { void this.endDay(); }));
    } else if (this.panel === 'supplier') {
      this.content.replaceChildren(renderSupplier(this.session,this.render,(next,message)=>{void this.commitCommerce(trade,alchemy,next,message)},this.status));
    } else if (this.panel === 'cauldron') {
      this.content.replaceChildren(this.cauldron.render(alchemy, this.render, input => {
        if (!this.busy) void this.finish(alchemy, brew(alchemy, input, trade.upgrades.includes('cauldron'), trade.upgrades));
      }, trade.upgrades.includes('cauldron'), trade.upgrades, {trade,
        onRecipe:()=>this.go('grimoire'),onReturn:()=>this.dialog.close(),
        onTutorialSkip:()=>this.changeTutorial('skip'),onTutorialReplay:()=>this.changeTutorial('repeat') }));
    } else if (this.panel === 'grimoire') {
      this.content.replaceChildren(this.grimoire.render(alchemy, this.render, recipe => {
        this.cauldron.reset(recipe);
        this.go('cauldron');
      }, recipe => {
        if (!this.busy) void this.finish(alchemy, quickBrew(alchemy, recipe.id, trade.upgrades.includes('cauldron'), trade.upgrades));
      }, (next,message) => { void this.commit(alchemy, next, message||'Гримуар обновлён.'); }, trade.upgrades,trade,()=>this.go('research')));
    } else if(this.panel==='research'){
      this.content.replaceChildren(this.research.render(alchemy,trade,this.render,(next,message)=>{void this.commit(alchemy,next,message||'Исследование сохранено.')}));
    } else {
      this.content.replaceChildren(this.storage.render(alchemy, this.panel === 'chest', this.render,
        (previous, next, message) => { void this.commit(previous, next, message); }, this.status, trade.upgrades.includes('analyzer')));
    }
    const nextBrewMode = this.content.querySelector('.brew42-active') ? 'active' : this.content.querySelector('.brew42-prep') ? 'prep' : this.content.querySelector('.brew42-receipt') ? 'receipt' : '';
    this.content.scrollTop = priorBrewMode !== nextBrewMode ? 0 : top;
    columns.forEach((selector, index) => {
      const column = this.content.querySelector(selector);
      if (column) column.scrollTop = offsets[index];
    });
  };

  private go(panel:Panel):void {
    if(this.busy||this.pendingBrew)return;
    if(this.panel==='cauldron'&&panel!=='cauldron')this.cauldron.pause();
    this.panel=panel;this.switchPanel();this.observeGrimoire();
  }
  private observeGrimoire():void{
    const prev=this.session.alchemy;
    if(this.panel==='grimoire'&&progressionView(prev,this.session.trade).tutorial.step==='grimoire'){
      void this.commit(prev,setTutorial(prev,'advance'),'Рецепт записан. Теперь предложи настой покупателю.');
    }
  }
  private changeTutorial(choice:'skip'|'repeat'):void{
    const prev=this.session.alchemy;void this.commit(prev,setTutorial(prev,choice),choice==='skip'?'Урок скрыт. Его можно повторить в настройках.':'Урок Агаты снова доступен.');
  }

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
    if(result.potion.id===UNSTABLE_ID){
      this.cauldron.pause();this.pendingBrew={previous,result};this.renderUnstableChoice();return;
    }
    await this.commitBrew(previous,result);
  }

  private renderUnstableChoice():void {
    const pending=this.pendingBrew;if(!pending)return;
    const {previous,result}=pending;
    const view=node('section','unstable-choice'),heading=node('div','unstable-heading');
    heading.append(sprite(itemById.get(UNSTABLE_ID)!.icon),node('div','', 'Смесь потеряла устойчивость'));view.append(heading,node('p','','Опыт завершён, но состав не связался в полезное зелье. Выбери, что сделать со смесью.'));
    const analysis=node('ul','');result.analysis.slice(0,3).forEach(note=>analysis.append(node('li','',note)));if(result.analysis.length)view.append(analysis);
    const controls=node('div','unstable-actions');
    const choose=async(choice:ResidueChoice)=>{
      if(this.busy||this.pendingBrew!==pending)return;
      const next=resolveUnstableBrew(result.progress,result.potion,choice);
      if(!next){this.status('Для этого действия нужно свободное место. Можно утилизировать смесь без заполнения инвентаря.');return;}
      this.pendingBrew=undefined;await this.commitBrew(previous,{...result,progress:next},choice==='recycle'?'Переработано в алхимический осадок.':choice==='discard'?'Смесь утилизирована.':'Образец сохранён для исследования.');
    };
    const recycle=button('Переработать в осадок',()=>{void choose('recycle')},'alchemy-primary');recycle.disabled=!resolveUnstableBrew(result.progress,result.potion,'recycle');
    const keep=button('Сохранить для исследования',()=>{void choose('keep')});keep.disabled=!resolveUnstableBrew(result.progress,result.potion,'keep');
    controls.append(recycle,keep,button('Утилизировать',()=>{void choose('discard')}),button('Вернуться к котлу',()=>{this.pendingBrew=undefined;this.render()}));
    view.append(controls,node('p','alchemy-muted','Ресурсы списываются единожды только после подтверждения выбранного действия.'));this.content.replaceChildren(view);this.nav.replaceChildren();this.nav.hidden=true;
  }

  private async commitBrew(previous:AlchemyProgress,result:Extract<BrewResult,{ok:true}>,outcomeNote?:string):Promise<void>{
    const { potion } = result;
    const quality = potion.potion!.quality;
    const name = itemById.get(potion.id)!.name;
    const message = `${name} · ${qualityLabel(quality).toLocaleLowerCase('ru')} качество ${quality}/100.${result.discovered ? ' Рецепт записан в гримуар.' : ''}`;
    const score = (progress: AlchemyProgress) => Object.entries(progress.mastery ?? {})
      .reduce((sum, [id, mastery]) => sum + masteryRank(mastery, progress.discovered.includes(id)), 0);
    await this.commit(previous, result.progress, outcomeNote||message, () => {
      this.panel='cauldron';
      this.cauldron.reset();
      this.cauldron.result=potion;
      this.cauldron.analysis=result.analysis;
      this.cauldron.resultDiscovered=result.discovered;
      this.cauldron.outcomeNote=outcomeNote;
    }, this.session.gold, { quality, discovered: result.discovered,
      masteryGain: Math.max(0, score(result.progress) - score(previous)) });
  }

  private async commitCommerce(previousTrade: TradeState, previousAlchemy: AlchemyProgress, next: TradeContext, success: string): Promise<void> {
    await this.runCommit(() => this.session.commitTrade(previousTrade, next.trade, previousAlchemy, next.alchemy,
      this.position(), next.gold), success);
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
