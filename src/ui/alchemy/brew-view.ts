import { task } from '../guide.ts';
import { simulate, stages, type ReactionAction } from '../../game/alchemy/reaction.ts';
import { neutralBatch, preparations } from '../../game/alchemy/batches.ts';
import { findRecipe, type AlchemyProgress, type BrewResult } from '../../game/alchemy/brewing.ts';
import { brewAtBench, type Portion } from '../../game/alchemy/workbench.ts';
import { itemById, type Recipe } from '../../game/alchemy/catalog.ts';
import type { Stack } from '../../game/alchemy/inventory.ts';
import { button, describe, node, sprite } from './elements.ts';

const methods = ['Целиком','Измельчить','Нарезать','Высушить','Экстракция'];
export class BrewView {
  private parts: Portion[] = [];
  private actions: ReactionAction[] = [];
  private heat = 50;
  private mixing = 0;
  private cooking = false;
  private recipe?: Recipe;
  result?: Stack;
  private analysis = '';

  reset(recipe?: Recipe) {
    this.parts = []; this.actions = []; this.cooking = false; this.result = undefined;
    this.recipe = recipe; this.heat = 50; this.mixing = 0;
  }

  render(state: AlchemyProgress, update: () => void, finish: (result: BrewResult) => void,
    book: () => void, close: () => void, supplies: () => void): HTMLElement {
    const board = node('section', 'bench-page');
    if (this.result) {
      board.append(node('h3','','Зелье разлито'), describe(this.result), node('p','',this.analysis),
        button('Приготовить ещё', () => { this.reset(); update(); }, 'alchemy-primary'),
        button('Открыть гримуар', book), button('Вернуться в лавку', close));
      return board;
    }
    const stock: Portion[] = [];
    for (const source of ['bag','chest'] as const) state[source].forEach((stack,slot) => {
      if (stack) stock.push({ source, slot, id: stack.id, batch: stack.batch, method: 'whole' });
    });
    const left = (p: Portion) => state[p.source][p.slot]!.quantity - this.parts.filter(x => x.source === p.source && x.slot === p.slot).length;
    if (this.recipe) {
      for (const id of this.recipe.ingredients) {
        const p = stock.find(x => x.id === id && left(x)>0);
        if (p) this.parts.push({...p});
      }
      this.recipe = undefined;
    }
    const base = stock.find(x => x.id === 'water');
    const choices = node('div','bench-stock');
    for (const p of stock.filter(x => itemById.get(x.id)?.category === 'ingredient')) {
      const item = itemById.get(p.id)!;
      const add = button('', () => { this.parts.push({...p}); update(); }, 'ingredient-choice');
      add.append(sprite(item.icon), node('span','',item.name), node('small','', (p.source === 'bag' ? 'Сумка' : 'Сундук') + ' · ' + left(p) + ' шт. · чистота ' + p.batch?.purity));
      add.disabled = left(p)<1 || this.parts.length>=4;
      choices.append(add);
    }
    const composition = node('div','alchemy-toolbar');
    this.parts.forEach((p,i) => {
      const label = node('label','brew-field', itemById.get(p.id)!.name);
      const select = node('select');
      preparations.forEach((m,j) => select.add(new Option(methods[j],m)));
      select.value = p.method; select.disabled = this.cooking;
      select.onchange = () => { p.method = preparations[select.selectedIndex]; };
      label.append(select);
      if (!this.cooking) label.append(button('Убрать', () => { this.parts.splice(i,1); update(); }));
      composition.append(label);
    });
    if (!this.cooking) {
      const start = button('Начать приготовление', () => { this.cooking = true; task('prepared'); update(); }, 'alchemy-primary');
      start.disabled = !base || this.parts.length < 2;
      board.append(node('h3','','Подготовка'), node('p','',base ? 'Основа — вода. Выберите от двух до четырёх компонентов.' : 'Закончилась вода для основы.'),
        choices,composition,start);
      if (!base || !choices.childElementCount) board.append(button('К закупкам', supplies));
      return board;
    }
    const ids = this.parts.map(p=>p.id);
    const reaction = simulate(this.parts.map(p=>({ batch:p.batch ?? neutralBatch, method:p.method })),
      findRecipe('water',ids)?.temperature ?? 55,this.actions);
    const done = reaction.stage === 4;
    board.append(node('h3','',done ? 'Смесь готова' : stages[reaction.stage]+' · '+Math.floor(reaction.progress)+'%'));
    const pot = node('div','brew-cauldron has-base has-ingredients');
    pot.classList.toggle('is-hot',reaction.temperature>40);
    pot.append(sprite('cauldron'),node('div','brew-liquid'));
    board.append(pot,node('p','','Температура жидкости · '+Math.round(reaction.temperature)+'°'),
      node('p','',reaction.temperature < reaction.target-9 ? 'Компоненты плохо растворяются. Прибавьте огонь.' : reaction.temperature > reaction.target+9 ? 'Смесь бурлит. Убавьте огонь.' : 'Жидкость светится ровно.'));
    if (!done) {
      const fire = node('label','brew-field','Интенсивность огня');
      const slider = node('input'); slider.type='range'; slider.value=String(this.heat);
      slider.oninput=()=>{this.heat=slider.valueAsNumber;}; fire.append(slider);
      const stir = button(this.mixing ? 'Перемешивание включено' : 'Перемешивание выключено',()=>{this.mixing=this.mixing?0:50;update();});
      stir.setAttribute('aria-pressed',String(Boolean(this.mixing)));
      board.append(fire,stir,button('Продолжить реакцию',()=>{this.actions.push({heat:this.heat,stir:this.mixing});update();},'alchemy-primary'));
      const extra=node('details');extra.append(node('summary','','Добавить компонент'),choices);board.append(extra);
    }
    const bottle = button(done?'Разлить зелье':'Разлить досрочно',()=>{
      if (!base || (!done && !confirm('Реакция ещё идёт. Качество может снизиться. Разлить досрочно?'))) return;
      this.analysis = reaction.stage<4 ? 'Ранний розлив ограничил качество.' : 'Смесь прошла все четыре стадии и успела стабилизироваться.';
      if(reaction.toxicity>15)this.analysis+=' Перегрев оставил примеси.';
      finish(brewAtBench(state,base,this.parts,{base:'water',ingredients:ids,temperature:this.heat,mixing:this.mixing,actions:this.actions}));
    });
    bottle.disabled=!this.actions.length;
    board.append(bottle,composition);
    return board;
  }
}
