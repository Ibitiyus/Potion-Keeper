import { task } from '../guide.ts';
import type { Portion } from '../../game/alchemy/workbench.ts';
import { stages, type ReactionAction } from '../../game/alchemy/reaction.ts';
import { preparations, type Batch } from '../../game/alchemy/batches.ts';
import { previewReaction, resolveBrew, qualityLabel } from '../../game/alchemy/brewing.ts';
import type { AlchemyProgress, BrewInput } from '../../game/alchemy/brewing.ts';
import { itemById } from '../../game/alchemy/catalog.ts';
import type { Recipe } from '../../game/alchemy/catalog.ts';
import { countItem } from '../../game/alchemy/inventory.ts';
import type { Stack } from '../../game/alchemy/inventory.ts';
import { button, describe, node, sprite, iconButton, glyph } from './elements.ts';

const ingredientItems = [...itemById.values()].filter(item => item.category === 'ingredient');
const bases = [...itemById.values()].filter(item => item.category === 'base');

export class BrewView {
  private base = '';
  private portions: Portion[] = [];
  private cooking = false;
  private baseRecipe?: string;
  analysis: string[]=[];
  private ingredients: string[] = [];
  private steps: NonNullable<BrewInput['steps']> = [];
  private temperature = 50;
  private mixing = 0;
  private actions: ReactionAction[] = [];
  private method: Batch['preparation'] = 'whole';
  private prepOpen=false;
  result?: Stack;

  reset(recipe?: Recipe): void {
    this.portions=[]; this.cooking=false;
    this.actions = []; this.prepOpen=false; this.analysis=[]; this.baseRecipe=recipe?.id; this.method='whole';
    this.base = recipe?.base ?? '';
    this.ingredients = recipe ? [...recipe.ingredients] : [];
    this.steps=this.ingredients.map(()=>({method:'whole',at:0}));
    this.temperature = recipe?.temperature ?? 50;
    this.mixing = 0;
    this.result = undefined;
  }

  private input():BrewInput {
    return {portions:this.portions.length===this.ingredients.length ? this.portions.map((p,i)=>({...p,method:this.steps[i].method})) : undefined, base:this.base, ...(this.baseRecipe ? {baseRecipe:this.baseRecipe} : {}),ingredients:[...this.ingredients],
      method:this.method, steps:this.steps.map(s=>({...s})), actions:[...this.actions], temperature:this.temperature, mixing:this.mixing};
  }

  render(progress: AlchemyProgress, render: () => void, brew: (input: BrewInput) => void, improvedCauldron=false, equipment: readonly string[]=[]): HTMLElement {
    if(this.result) {
      const result=this.result,quality=result.potion!.quality;
      const receipt=node('section','brew-receipt');
      const illustration=node('div','receipt-pedestal');
      illustration.append(node('p','receipt-kicker','НАСТОЙ ГОТОВ'),sprite(itemById.get(result.id)!.icon),node('h2','',itemById.get(result.id)!.name));
      const mark=node('div','quality-seal');mark.dataset.quality=quality>=70?'high':quality>=40?'medium':'low';
      mark.append(node('strong','',String(quality)),node('span','','/100'));illustration.append(mark,node('strong','',qualityLabel(quality)));
      const notes=node('section','receipt-notes');
      notes.append(node('h3','','Запись в журнал'),describe(result,equipment.includes('analyzer')));
      if(this.analysis.length){const list=node('ul','brew-report');for(const line of this.analysis)list.append(node('li','',line));notes.append(list);}
      const continueBrew=iconButton('cauldron','К новой варке',()=>{this.reset();render();},'alchemy-primary');
      receipt.append(illustration,notes,continueBrew);return receipt;
    }
    const workbench = node('div', 'brew-workbench');workbench.style.setProperty('--tools-sheet',`url(${import.meta.env.BASE_URL}ui/tools.svg)`);
    const original=progress;
    const stock:Portion[]=[];
    for(const source of ['bag','chest'] as const) progress[source].forEach((stack,slot)=>{
      if(stack)stock.push({source,slot,id:stack.id,batch:stack.batch,method:'whole'});
    });
    if(this.ingredients.length && !this.portions.length){
      for(const id of this.ingredients){
        const p=stock.find(p=>p.id===id && original[p.source][p.slot]!.quantity>this.portions.filter(x=>x.source===p.source&&x.slot===p.slot).length);
        if(p)this.portions.push({...p});
      }
    }
    const combined=[...progress.bag,...progress.chest];
    if(!this.base && bases.length===1 && countItem(combined,bases[0].id)>0)this.base=bases[0].id;
    const input=this.input();
    progress={...progress,bag:this.portions.length===this.ingredients.length ?
      this.portions.map(p=>({...original[p.source][p.slot]!,quantity:1})).concat(combined.filter((s):s is Stack=>Boolean(s))) : combined};
    const reaction=previewReaction(progress,input,improvedCauldron,equipment);
    const shelf = node('section', 'brew-shelf');
    shelf.append(node('h3', '', 'Ингредиенты'));
    const available = node('div', 'ingredient-list');
    for (const portion of stock.filter(p=>ingredientItems.some(item=>item.id===p.id))) {
      const item=itemById.get(portion.id)!;
      const quantity = original[portion.source][portion.slot]!.quantity;
      if (!quantity) continue;
      const remaining = quantity - this.portions.filter(p=>p.source===portion.source && p.slot===portion.slot).length;
      const add = button('', () => {
        if (this.ingredients.length >= 4 || remaining <= 0) return;
        this.ingredients.push(item.id); this.portions.push({...portion});
        this.steps.push({method:this.method,at:this.actions.length});
        this.result = undefined;
        this.mixing = 0;
        render();
      }, 'ingredient-choice');
      const ingredientIcon=node('span','ingredient-tray');ingredientIcon.append(sprite(item.icon));
      const label=node('span','ingredient-name',item.name+' · '+(portion.source==='bag'?'Сумка':'Сундук')+' · чистота '+portion.batch?.purity);
      const stock=node('strong','ingredient-count',String(Math.max(0,remaining)));
      add.append(ingredientIcon,label,stock);
      const chosen=this.ingredients.filter(id=>id===item.id).length;if(chosen)add.dataset.chosen=String(chosen);
      add.disabled = reaction.stage===4 || remaining <= 0 || this.ingredients.length >= 4;
      add.setAttribute('aria-label', `Добавить: ${item.name}, доступно ${Math.max(0, remaining)}`);
      available.append(add);
    }
    if (!available.childElementCount) available.append(node('p', 'alchemy-muted', 'Возьмите ингредиенты из сундука.'));
    shelf.append(available);

    const center = node('section', 'brew-center');
    center.append(node('h3', '', `Котёл · ${this.ingredients.length}/4`));
    const cauldron = node('div', 'brew-cauldron');
    cauldron.setAttribute('aria-hidden', 'true');
    cauldron.dataset.stage=String(reaction.stage);
    cauldron.dataset.reaction=reaction.toxicity>15?'smoke':reaction.temperature>reaction.target+9?'boiling':reaction.temperature<reaction.target-9?'cool':'stable';
    const vapor = node('div', 'brew-vapor');
    const particles = node('div', 'brew-particles');
    for (let i = 0; i < 5; i++) {
      vapor.append(node('i'));
      particles.append(node('i'));
    }
    const scene=node('img','workbench-scene');scene.src=`${import.meta.env.BASE_URL}ui/brew-workbench.svg`;scene.alt='';scene.draggable=false;
    const flames=node('div','brew-flames');for(let i=0;i<5;i++) flames.append(node('i'));
    const bubbles=node('div','brew-bubbles');for(let i=0;i<6;i++)bubbles.append(node('i'));
    const whirl=node('div','brew-whirl');
    cauldron.append(scene,flames,node('div','brew-liquid'),whirl,bubbles,vapor,particles);
    cauldron.style.setProperty('--reaction-hue',String([162,43,265,186,45][reaction.stage] ?? 45));
    const selection = node('div', 'brew-selection');
    for (let index = 0; index < 4; index++) {
      const id = this.ingredients[index];
      const picked = id ? itemById.get(id)! : undefined;
      const slot = button('', () => {
        this.ingredients.splice(index, 1); this.portions.splice(index,1); this.steps.splice(index,1);
        this.mixing = 0;
        render();
      }, 'inventory-slot');
      slot.disabled = this.actions.length > 0 || !picked;
      slot.setAttribute('aria-label', picked ? `Убрать: ${picked.name}` : `Пустой слот ${index + 1}`);
      if (picked) {slot.append(sprite(picked.icon));
        const methodMark=node('i','prep-mark');methodMark.dataset.tool=this.steps[index]?.method ?? 'whole';slot.append(methodMark);
      } else slot.append(node('span','ingredient-empty','+'));
      selection.append(slot);
    }
    const stage=node('div','brew-stage');
    const stageLine=node('div','brew-stage-line');stageLine.append(node('strong','',stages[reaction.stage] ?? 'Готово'),node('span','alchemy-muted',`${Math.min(4,reaction.stage+1)}/4`));
    const meter=node('div','stage-meter'); for(let i=0;i<4;i++){const part=node('i');part.dataset.done=String(i<reaction.stage);part.dataset.active=String(i===reaction.stage);part.style.setProperty('--advance',`${i<reaction.stage?100:i===reaction.stage?Math.round(reaction.progress/20)*20:0}%`);meter.append(part);}
    meter.setAttribute('aria-label',`Стадия ${Math.min(4,reaction.stage+1)} из 4`);
    stage.append(stageLine,meter);
    const feedback=reaction.stage===4?'Реакция завершилась. Можно разлить настой.':!this.base?'Добавьте жидкую основу.':!this.ingredients.length?'Выберите компоненты.':reaction.toxicity>15?'Над котлом темнеет дым.':reaction.temperature<reaction.target-9?'Смесь остывает. Усильте нагрев.':reaction.temperature>reaction.target+9?'Крупные пузыри. Убавьте нагрев.':'Жидкость светится ровно.';
    const signal=node('p','brew-feedback',feedback);signal.setAttribute('role','status');signal.dataset.reaction=cauldron.dataset.reaction;
    center.append(cauldron,selection,signal,stage,node('p','alchemy-muted','Температура жидкости · '+Math.round(reaction.temperature)+'°'));

    const settings = node('section', 'brew-settings');
    const parameters = node('div', 'brew-parameters');
    const actions = node('div', 'brew-actions');
    const baseLabel = node('label', 'brew-field');
    baseLabel.append(node('span', '', 'Основа'));
    const base = node('select');
    base.add(new Option('Выберите основу', ''));
    for (const item of bases) {
      const quantity = countItem(combined,item.id);
      const option = new Option(`${item.id==='water'?'Вода':item.name} · ${quantity}`, item.id);
      option.disabled = !quantity;
      base.add(option);
    }
    base.value = this.base; base.disabled=this.actions.length>0;
    base.addEventListener('change', () => {
      this.base = base.value;
      this.mixing = 0;
      this.result = undefined;
      render();
    });
    baseLabel.append(base);

    const heat = node('label', 'brew-field');
    const temperature = node('output');
    const label = node('span', 'brew-field-title', 'Интенсивность огня');
    label.append(temperature);
    const slider = node('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(this.temperature);
    slider.setAttribute('aria-label', 'Температура котла');
    const heatRow=node('div','brew-heat');
    const adjustHeat=(delta:number)=>{
      this.temperature=Math.min(100,Math.max(0,this.temperature+delta));
      slider.value=String(this.temperature);
      updateProcess();
    };
    const cooler=button('−',()=>adjustHeat(-10));cooler.setAttribute('aria-label','Уменьшить нагрев');
    const hotter=button('+',()=>adjustHeat(10));hotter.setAttribute('aria-label','Увеличить нагрев');
    heatRow.append(cooler,slider,hotter);heat.append(label,heatRow);
    const mixingLabel = node('output', 'alchemy-muted');
    const updateProcess = () => {
      temperature.value = equipment.includes('thermometer') ? `${this.temperature}°` : ['Слабый','Умеренный','Сильный','Очень сильный'][Math.min(3,Math.floor(this.temperature/25))];
      mixingLabel.value = `Перемешивание ${this.mixing}%`;
      cauldron.style.setProperty('--brew-heat', String(this.temperature / 100));
      cauldron.style.setProperty('--brew-hue', String(196 + this.ingredients.length * 22 - this.temperature));
      cauldron.style.setProperty('--mix',String(this.mixing/100));
      cauldron.classList.toggle('is-stirring',this.mixing>0);
      cauldron.classList.toggle('has-base', Boolean(this.base));
      cauldron.classList.toggle('has-ingredients', this.ingredients.length > 0);
      cauldron.classList.toggle('is-hot', this.temperature >= 40);
    };
    slider.addEventListener('input', () => {
      this.temperature = slider.valueAsNumber;
      updateProcess();
    });
    const method = node('select');
    method.setAttribute('aria-label', 'Обработка компонентов');
    preparations.forEach((value, i) => method.add(new Option(['Целиком','Измельчить','Нарезать','Высушить','Экстракция'][i], value)));
    method.value = this.method;
    method.disabled = reaction.stage===4;
    method.onchange = () => {
      this.method = preparations[method.selectedIndex];
      if (!this.actions.length) this.steps=this.steps.map(s=>({...s,method:this.method}));
      render();
    };
    const methodLabel=node('label','brew-field');const methodTitle=node('span','tool-label','Обработка');const tool=node('i','tool-illustration');tool.dataset.tool=this.method;methodTitle.prepend(tool);methodLabel.append(methodTitle,method);
    const fields=node('div','brew-fields');fields.append(baseLabel,methodLabel);
    parameters.append(fields,heat);
    if(reaction.toxicity>15) vapor.style.filter='brightness(.55)';
    if(reaction.stage===4 && reaction.stability>=70) particles.style.filter='sepia(1) saturate(4)';
    if(reaction.homogeneity<30 && this.actions.length) cauldron.title='На дне виден осадок';
    if(equipment.includes('thermometer')) parameters.append(node('p','alchemy-muted',`Термометр: ${Math.round(reaction.temperature)}° сейчас`));
    if(equipment.includes('analyzer')) parameters.append(node('p','alchemy-muted',`Анализатор · стабильность ${Math.round(reaction.stability)} · чистота ${Math.round(reaction.purity)} · токсичность ${Math.round(reaction.toxicity)}`));
    if (!progress.discovered.length) {
      const guide = !this.base ? '1. Выберите воду как основу.' : this.ingredients.length < 2 ?
        '2. Возьмите серебролист и янтарную смолу из сундука, затем добавьте их в котёл.' :
        !this.actions.length ? '3. Поставьте умеренный нагрев, перемешайте и нажмите «Продолжить реакцию».' :
        reaction.stage<4 ? '4. Следите за дымом и пузырьками. Регулируйте нагрев и мешалку между наблюдениями.' :
        '5. Реакция завершена. Нажмите «Сварить», чтобы разлить настой.';
      const tutorial=node('details','brew-tutorial');
      tutorial.append(node('summary','','Помощь · первый настой'),node('p','',guide));parameters.append(tutorial);
      center.append(node('p','brew-guide',guide));
    }
    const advance = iconButton('eye','Продолжить реакцию', () => {
      this.actions.push({ heat: this.temperature, stir: this.mixing });
      render();
    });
    advance.disabled = !this.base || this.ingredients.length < 1 || reaction.stage >= 4 || this.actions.length>=96;
    if(this.ingredients.length && !this.actions.length) {
      const prep=node('details','prep-tools');prep.open=this.prepOpen;
      const summary=node('summary','','Обработка каждого компонента');summary.prepend(glyph('upgrades'));summary.onclick=()=>{this.prepOpen=!prep.open;};prep.append(summary);
      this.ingredients.forEach((id,index)=>{
        const field=node('label','brew-field'); field.append(node('span','',itemById.get(id)!.name));
        const select=node('select');
        preparations.forEach((v,i)=>select.add(new Option(['Целиком','Измельчить','Нарезать','Высушить','Экстракция'][i],v)));
        select.value=this.steps[index].method;
        select.onchange=()=>{this.prepOpen=true;this.steps[index].method=preparations[select.selectedIndex];render();};
        field.append(select);prep.append(field);
      });
      parameters.append(prep);
    }
    const stop=iconButton('stop','Остановить мешалку',()=>{this.mixing=0;updateProcess();});
    const stir = iconButton('stir','Перемешать', () => {
      this.mixing = Math.min(100, this.mixing + 20);
      updateProcess();
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches) whirl.animate([{transform:'scaleX(.25)',opacity:.2},{transform:'scaleX(1)',opacity:1},{transform:'scaleX(.7)',opacity:.4}],340);
    });
    stir.disabled = !this.base || !this.ingredients.length;
    const finish = iconButton('vial',reaction.stage===4?'Разлить зелье':'Разлить досрочно', () => {
      if(reaction.stage<4&&!confirm('Реакция не завершена. Качество может снизиться. Разлить досрочно?'))return;
      brew(this.input());
    }, 'alchemy-primary');
    finish.setAttribute('aria-label', 'Сварить зелье');
    const enough = this.ingredients.every(id => countItem(progress.bag, id) >= this.ingredients.filter(other => other === id).length);
    finish.disabled = !this.actions.length || !this.base || countItem(progress.bag, this.base) < 1 || this.ingredients.length < 2 || !enough;
    // Keep the four frequently used controls and the mixing indicator in view.
    center.insertBefore(mixingLabel,stage);
    actions.append(stir,stop,advance,finish);
    settings.append(parameters, actions);
    const recipe = resolveBrew(progress,input);
    if (recipe && progress.discovered.includes(recipe.id)) {
      parameters.append(node('p', 'alchemy-muted', `Известный рецепт · ${itemById.get(recipe.product)!.name}${this.baseRecipe ? ' · можно добавить компонент для авторского настоя' : ''}`));
    }
    updateProcess();
    if(!this.cooking){
      const start=iconButton('cauldron','Начать приготовление',()=>{this.cooking=true;task('prepared');render();},'alchemy-primary');
      start.disabled=!this.base||this.ingredients.length<2;
      shelf.append(start); center.hidden=true; actions.hidden=true; heat.hidden=true;
    }
    workbench.append(shelf, center, settings);
    return workbench;
  }
}
