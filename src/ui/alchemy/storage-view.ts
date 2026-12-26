import { categories, itemById } from '../../game/alchemy/catalog.ts';
import type { Category } from '../../game/alchemy/catalog.ts';
import type { AlchemyProgress } from '../../game/alchemy/brewing.ts';
import { moveStack, sortSlots, transferStack, type Slots } from '../../game/alchemy/inventory.ts';
import { analyzeSample, isUnstable, processMixtures, type MixtureSelection } from '../../game/alchemy/residue.ts';
import { button, describe, node, pressed, sprite, iconButton, quantityControl } from './elements.ts';
import './storage-residue.css';

type Container = 'bag' | 'chest';
type Commit = (previous: AlchemyProgress, next: AlchemyProgress, success: string) => void;

export class StorageView {
  private container: Container = 'bag';
  private filter: Category | 'all' = 'all';
  private selected?: number;
  private moving: 'move' | 'split' | undefined;
  private amount = 1;
  private bulk?: Map<number, number>;
  private confirmation?: 'recycle' | 'discard';
  private examining = false;
  private renderedSlots?: Slots;

  private cancelBulk(): void {
    this.bulk = undefined;
    this.confirmation = undefined;
  }

  reset(chest: boolean): void {
    this.container = chest ? 'chest' : 'bag';
    this.filter = 'all';
    this.cancelSelection();
    this.cancelBulk();
    this.renderedSlots=undefined;
  }

  private cancelSelection(): void {
    this.selected = undefined;
    this.moving = undefined;
    this.amount = 1;
    this.examining = false;
  }

  render(progress: AlchemyProgress, chestAccess: boolean, update: () => void, commit: Commit, status: (text: string) => void, analyzer=false): HTMLElement {
    const board = node('div', 'storage-board');
    const slots = progress[this.container];
    // Never keep a pending selection across a committed inventory change.
    if(this.renderedSlots && this.renderedSlots!==slots){this.cancelSelection();this.cancelBulk();}
    this.renderedSlots=slots;
    const other = this.container === 'bag' ? 'chest' : 'bag';
    const chooseContainer = (container: Container) => {
      this.container = container;
      this.cancelSelection();
      this.cancelBulk();
      update();
    };
    const toolbar = node('div', 'alchemy-toolbar');
    const occupied = slots.filter(Boolean).length;
    const mixtures = slots.flatMap((stack,index)=>isUnstable(stack)?[{index,quantity:stack.quantity}]:[]);
    const count = mixtures.reduce((sum,x)=>sum+x.quantity,0);
    if (chestAccess) {
      toolbar.append(pressed(iconButton('bag','Инвентарь', () => chooseContainer('bag')), this.container === 'bag'),
        pressed(iconButton('chest','Сундук', () => chooseContainer('chest')), this.container === 'chest'));
    }
    const filter = node('select');
    filter.setAttribute('aria-label', 'Категория предметов');
    for (const [value, label] of [['all', 'Все категории'], ...Object.entries(categories)]) {
      filter.add(new Option(label, value));
    }
    filter.value = this.filter;
    filter.addEventListener('change', () => {
      this.filter = filter.value as Category | 'all';
      this.cancelSelection();
      this.cancelBulk();
      update();
    });
    filter.disabled=Boolean(this.bulk);
    toolbar.append(filter, iconButton('sort','Сортировать', () => {
      this.cancelSelection();
      this.cancelBulk();
      commit(progress, { ...progress, [this.container]: sortSlots(slots) }, 'Предметы отсортированы.');
    }), node('span', 'alchemy-muted', `${occupied}/${slots.length}`));

    if(count) toolbar.append(button(this.bulk?'Выйти из выбора':`Смеси · ${count}`,()=>{
      this.cancelSelection();
      if(this.bulk)this.cancelBulk();
      else this.bulk=new Map();
      update();
    },'mixture-toggle'));

    const grid = node('div', 'inventory-grid');
    slots.forEach((stack, index) => {
      if(!stack&&!this.moving)return;
      const item = stack && itemById.get(stack.id)!;
      if (this.bulk ? !isUnstable(stack) : this.filter !== 'all' && item?.category !== this.filter) return;
      const slot = pressed(button('', () => {
        if(this.bulk){
          if(!isUnstable(stack))return;
          if(this.bulk.has(index))this.bulk.delete(index);
          else this.bulk.set(index,stack.quantity);
          this.confirmation=undefined;
          update();
          return;
        }
        if (this.moving && this.selected !== undefined) {
          if (this.selected === index) {
            this.moving = undefined;
            update();
            return;
          }
          const next = moveStack(slots, this.selected, index, this.moving === 'split' ? this.amount : undefined);
          if (!next) {
            status('В эту ячейку нельзя переместить выбранное количество.');
            return;
          }
          this.cancelSelection();
          commit(progress, { ...progress, [this.container]: next }, 'Предмет перемещён.');
          return;
        }
        if (!stack) {
          this.cancelSelection();
        } else {
          this.selected = index;
          this.amount = 1;
          this.examining = false;
        }
        update();
      }, 'inventory-slot'), this.bulk?this.bulk.has(index):this.selected === index);
      slot.setAttribute('aria-label', stack ? `${item?.name}, ${stack.quantity} шт., ячейка ${index + 1}`
        : `Пустая ячейка ${index + 1}`);
      if (item && stack) {
        slot.append(sprite(item.icon), node('span', 'slot-count', String(stack.quantity)));
        if(this.bulk?.has(index))slot.append(node('span','mixture-selected','✓'));
      }
      grid.append(slot);
    });
    if (!grid.childElementCount) grid.append(node('p', 'alchemy-muted', 'В этой категории пока пусто.'));

    const detail = node('aside', 'storage-detail');
    const selected = this.selected;
    const stack = selected === undefined ? null : slots[selected];
    if(this.bulk){
      const picks:MixtureSelection[]=[...this.bulk].map(([index,quantity])=>({index,quantity}));
      const quantity=picks.reduce((sum,x)=>sum+x.quantity,0);
      const recycle=processMixtures(slots,picks,'recycle');
      const discard=processMixtures(slots,picks,'discard');
      detail.classList.add('mixture-detail');
      detail.append(node('h3','','Переработка смесей'),
        node('p','',`Выбрано: ${quantity} из ${count} смесей.`),
        node('p','mixture-yield',`Вы получите: ${quantity} осадка`));
      if(recycle===undefined && quantity>0)detail.append(node('p','alchemy-muted','Нет места для нового стака осадка. Выберите больше смесей целиком или утилизируйте выбранные.'));
      if(this.confirmation){
        const mode=this.confirmation,result=mode==='recycle'?recycle:discard;
        const confirmation=node('div','mixture-confirm');
        confirmation.append(node('p','',mode==='recycle'?`Переработать ${quantity} смесей в ${quantity} осадка?`:`Утилизировать ${quantity} смесей без возврата ресурсов?`),node('p','alchemy-muted','Это действие необратимо. Действующие зелья останутся нетронутыми.'));
        const yes=button('Подтвердить',()=>{
          if(!result)return;
          this.cancelBulk();this.cancelSelection();
          commit(progress,{...progress,[this.container]:result.slots},mode==='recycle'?`Смеси переработаны. Осадка получено: ${result.residue}.`:`Утилизировано смесей: ${result.mixtures}.`);
        },'alchemy-primary');yes.disabled=!result;
        confirmation.append(yes,button('Отмена',()=>{this.confirmation=undefined;update();}));
        detail.append(confirmation);
      }else{
        const selectors=node('div','alchemy-toolbar mixture-actions');
        selectors.append(button('Выбрать все',()=>{this.bulk=new Map(mixtures.map(x=>[x.index,x.quantity]));update();}),button('Снять выбор',()=>{this.bulk=new Map();update();}));
        detail.append(selectors);
        const actions=node('div','alchemy-toolbar mixture-actions');
        const nextRecycle=button('Переработать',()=>{this.confirmation='recycle';update();},'alchemy-primary');
        const nextDiscard=button('Утилизировать',()=>{this.confirmation='discard';update();});
        nextRecycle.disabled=!recycle;nextDiscard.disabled=!discard;
        actions.append(nextRecycle,nextDiscard);detail.append(actions);
        detail.append(node('p','alchemy-muted','Коснитесь стопок нестабильных смесей или выберите все. Обычные зелья не участвуют.'));
      }
    } else if (stack && selected !== undefined) {
      const description=describe(stack,analyzer);
      const heading=description.querySelector('.item-heading');if(heading)detail.append(heading);
      if (this.moving) {
        detail.append(node('p', 'alchemy-muted', this.moving === 'move' ? 'Выберите ячейку назначения.'
          : `Выберите ячейку для ${this.amount} шт.`), button('Отменить перенос', () => {
          this.moving = undefined;
          update();
        }));
      } else {
        const actions = node('div', 'alchemy-toolbar storage-actions');
        const amount = node('input');
        amount.type = 'number';
        amount.inputMode = 'numeric';
        amount.min = '1';
        amount.max = String(stack.quantity);
        amount.value = String(this.amount);
        amount.setAttribute('aria-label', 'Количество для разделения или переноса');
        amount.addEventListener('input', () => { this.amount = amount.valueAsNumber; });
        if (stack.quantity > 1) actions.append(quantityControl(amount));
        actions.append(button('Переместить', () => {
          this.filter = 'all';
          this.moving = 'move';
          update();
        }));
        if (stack.quantity > 1) actions.append(button('Разделить', () => {
          if (!Number.isInteger(this.amount) || this.amount < 1 || this.amount >= stack.quantity) {
            status('Введите число меньше размера стака.');
            return;
          }
          this.filter = 'all';
          this.moving = 'split';
          update();
        }));
        if (chestAccess) {
          const label = other === 'bag' ? 'Взять' : 'Убрать в сундук';
          const transfer = (quantity: number) => {
            const result = transferStack(slots, progress[other], selected, quantity);
            if (!result) {
              status('Проверьте количество и наличие свободного места.');
              return;
            }
            this.cancelSelection();
            commit(progress, { ...progress, [this.container]: result[0], [other]: result[1] }, 'Предметы перенесены.');
          };
          actions.append(button(label, () => transfer(this.amount)));
          if (stack.quantity > 1) actions.append(button(`${label} весь стак`, () => transfer(stack.quantity)));
        }
        if(isUnstable(stack)){
          const choose=(mode:'recycle'|'discard')=>{
            const quantity=stack.quantity===1?1:this.amount;
            if(!Number.isInteger(quantity)||quantity<1||quantity>stack.quantity){status('Введите количество смесей в пределах стака.');return;}
            this.bulk=new Map([[selected,quantity]]);
            this.confirmation=mode;update();
          };
          const residueActions=node('div','alchemy-toolbar mixture-actions');
          residueActions.append(button('Переработать в осадок',()=>choose('recycle'),'alchemy-primary'),
            button('Утилизировать',()=>choose('discard')),
            button(this.examining?'Скрыть анализ':'Изучить образец',()=>{this.examining=!this.examining;update();}));
          detail.append(residueActions);
          if(this.examining){
            const analysis=node('section','mixture-analysis');
            analysis.append(node('h4','','Наблюдения'));
            for(const line of analyzeSample(stack))analysis.append(node('p','',line));
            detail.append(analysis);
          }
        }
        detail.append(actions);
      }
      detail.append(description);
    } else {
      detail.append(node('p', 'alchemy-muted', 'Коснитесь предмета, чтобы увидеть его свойства и доступные действия.'));
    }
    board.append(toolbar, grid, detail);
    return board;
  }
}
