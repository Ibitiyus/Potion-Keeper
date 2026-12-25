import { categories, itemById } from '../../game/alchemy/catalog.ts';
import type { Category } from '../../game/alchemy/catalog.ts';
import type { AlchemyProgress } from '../../game/alchemy/brewing.ts';
import { moveStack, sortSlots, transferStack } from '../../game/alchemy/inventory.ts';
import { button, describe, node, pressed, sprite } from './elements.ts';

type Container = 'bag' | 'chest';
type Commit = (previous: AlchemyProgress, next: AlchemyProgress, success: string) => void;

export class StorageView {
  private container: Container = 'bag';
  private filter: Category | 'all' = 'all';
  private selected?: number;
  private moving: 'move' | 'split' | undefined;
  private amount = 1;

  reset(chest: boolean): void {
    this.container = chest ? 'chest' : 'bag';
    this.filter = 'all';
    this.cancelSelection();
  }

  private cancelSelection(): void {
    this.selected = undefined;
    this.moving = undefined;
    this.amount = 1;
  }

  render(progress: AlchemyProgress, chestAccess: boolean, update: () => void, commit: Commit, status: (text: string) => void): HTMLElement {
    const board = node('div', 'storage-board');
    const slots = progress[this.container];
    const other = this.container === 'bag' ? 'chest' : 'bag';
    const chooseContainer = (container: Container) => {
      this.container = container;
      this.cancelSelection();
      update();
    };
    const toolbar = node('div', 'alchemy-toolbar');
    const occupied = slots.filter(Boolean).length;
    if (chestAccess) {
      toolbar.append(pressed(button('Инвентарь', () => chooseContainer('bag')), this.container === 'bag'),
        pressed(button('Сундук', () => chooseContainer('chest')), this.container === 'chest'));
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
      update();
    });
    toolbar.append(filter, button('Сортировать', () => {
      this.cancelSelection();
      commit(progress, { ...progress, [this.container]: sortSlots(slots) }, 'Предметы отсортированы.');
    }), node('span', 'alchemy-muted', `${occupied}/${slots.length}`));

    const grid = node('div', 'inventory-grid');
    const ordered=slots.map((stack,index)=>({stack,index}));
    if(!this.moving)ordered.sort((a,b)=>(a.stack?.id??'').localeCompare(b.stack?.id??''));
    ordered.forEach(({stack,index}) => {
      if (!stack && !this.moving) return;
      const item = stack && itemById.get(stack.id)!;
      if (this.filter !== 'all' && item?.category !== this.filter) return;
      const slot = pressed(button('', () => {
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
        }
        update();
      }, 'inventory-slot'), this.selected === index);
      slot.setAttribute('aria-label', stack ? `${item?.name}, ${stack.quantity} шт., ячейка ${index + 1}`
        : `Пустая ячейка ${index + 1}`);
      if (item && stack) {
        slot.append(sprite(item.icon), node('span','slot-name',item.name), node('span', 'slot-count', String(stack.quantity)));
      }
      grid.append(slot);
    });
    if (!grid.childElementCount) grid.append(node('p', 'alchemy-muted', 'В этой категории пока пусто.'));

    const detail = node('aside', 'storage-detail');
    const selected = this.selected;
    const stack = selected === undefined ? null : slots[selected];
    if (stack && selected !== undefined) {
      detail.append(describe(stack));
      if (this.moving) {
        detail.append(node('p', 'alchemy-muted', this.moving === 'move' ? 'Выберите ячейку назначения.'
          : `Выберите ячейку для ${this.amount} шт.`), button('Отменить перенос', () => {
          this.moving = undefined;
          update();
        }));
      } else {
        const actions = node('div', 'alchemy-toolbar');
        const amount = node('input');
        amount.type = 'number';
        amount.inputMode = 'numeric';
        amount.min = '1';
        amount.max = String(stack.quantity);
        amount.value = String(this.amount);
        amount.setAttribute('aria-label', 'Количество для разделения или переноса');
        amount.addEventListener('input', () => { this.amount = amount.valueAsNumber; });
        if (stack.quantity > 1) actions.append(amount);
        const more=node('details'); more.append(node('summary','','Дополнительные действия'));actions.append(more);
        more.append(button('Переместить', () => {
          this.filter = 'all';
          this.moving = 'move';
          update();
        }));
        if (stack.quantity > 1) more.append(button('Разделить', () => {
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
          if (stack.quantity > 1) actions.append(button('1', () => { this.amount = 1; amount.value = '1'; }), button('Максимум', () => { this.amount = stack.quantity; amount.value = String(this.amount); }));
          actions.append(button(label, () => transfer(this.amount), 'alchemy-primary'));

        }
        detail.append(actions);
      }
    } else {
      detail.append(node('p', 'alchemy-muted', 'Коснитесь предмета, чтобы увидеть его свойства и доступные действия.'));
    }
    board.append(toolbar, grid, detail);
    return board;
  }
}
