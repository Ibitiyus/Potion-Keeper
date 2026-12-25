import { simulate, stages, type ReactionAction } from '../../game/alchemy/reaction.ts';
import { preparations, neutralBatch, type Batch } from '../../game/alchemy/batches.ts';
import { findRecipe } from '../../game/alchemy/brewing.ts';
import type { AlchemyProgress, BrewInput } from '../../game/alchemy/brewing.ts';
import { itemById } from '../../game/alchemy/catalog.ts';
import type { Recipe } from '../../game/alchemy/catalog.ts';
import { countItem } from '../../game/alchemy/inventory.ts';
import type { Stack } from '../../game/alchemy/inventory.ts';
import { button, describe, node, sprite } from './elements.ts';

const ingredientItems = [...itemById.values()].filter(item => item.category === 'ingredient');
const bases = [...itemById.values()].filter(item => item.category === 'base');

export class BrewView {
  private base = '';
  private ingredients: string[] = [];
  private temperature = 50;
  private mixing = 0;
  private actions: ReactionAction[] = [];
  private method: Batch['preparation'] = 'whole';
  result?: Stack;

  reset(recipe?: Recipe): void {
    this.actions = [];
    this.base = recipe?.base ?? '';
    this.ingredients = recipe ? [...recipe.ingredients] : [];
    this.temperature = recipe?.temperature ?? 50;
    this.mixing = 0;
    this.result = undefined;
  }

  render(progress: AlchemyProgress, render: () => void, brew: (input: BrewInput) => void): HTMLElement {
    const workbench = node('div', 'brew-workbench');
    const shelf = node('section', 'brew-shelf');
    shelf.append(node('h3', '', 'Ингредиенты'));
    const available = node('div', 'ingredient-list');
    for (const item of ingredientItems) {
      const quantity = countItem(progress.bag, item.id);
      if (!quantity) continue;
      const remaining = quantity - this.ingredients.filter(id => id === item.id).length;
      const add = button('', () => {
        if (this.ingredients.length >= 4 || remaining <= 0) return;
        this.ingredients.push(item.id);
        this.result = undefined;
        this.mixing = 0;
        render();
      }, 'ingredient-choice');
      add.append(sprite(item.icon), node('span', '', item.name), node('strong', '', String(Math.max(0, remaining))));
      add.disabled = remaining <= 0 || this.ingredients.length >= 4;
      add.setAttribute('aria-label', `Добавить: ${item.name}, доступно ${Math.max(0, remaining)}`);
      available.append(add);
    }
    if (!available.childElementCount) available.append(node('p', 'alchemy-muted', 'Возьмите ингредиенты из сундука.'));
    shelf.append(available);

    const center = node('section', 'brew-center');
    center.append(node('h3', '', 'Котёл'));
    const cauldron = node('div', 'brew-cauldron');
    cauldron.setAttribute('aria-hidden', 'true');
    const vapor = node('div', 'brew-vapor');
    const particles = node('div', 'brew-particles');
    for (let i = 0; i < 5; i++) {
      vapor.append(node('i'));
      particles.append(node('i'));
    }
    cauldron.append(node('div', 'brew-glow'), sprite('cauldron'), node('div', 'brew-liquid'), vapor, particles);
    const selection = node('div', 'brew-selection');
    for (let index = 0; index < 4; index++) {
      const id = this.ingredients[index];
      const picked = id ? itemById.get(id)! : undefined;
      const slot = button('', () => {
        this.ingredients.splice(index, 1);
        this.mixing = 0;
        render();
      }, 'inventory-slot');
      slot.disabled = !picked;
      slot.setAttribute('aria-label', picked ? `Убрать: ${picked.name}` : `Пустой слот ${index + 1}`);
      if (picked) slot.append(sprite(picked.icon));
      selection.append(slot);
    }
    center.append(cauldron, selection, node('p', 'alchemy-muted', `${this.ingredients.length}/4 компонента · от двух`));

    const settings = node('section', 'brew-settings');
    const parameters = node('div', 'brew-parameters');
    const actions = node('div', 'brew-actions');
    const baseLabel = node('label', 'brew-field');
    baseLabel.append(node('span', '', 'Основа'));
    const base = node('select');
    base.add(new Option('Выберите основу', ''));
    for (const item of bases) {
      const quantity = countItem(progress.bag, item.id);
      const option = new Option(`${item.name} · ${quantity}`, item.id);
      option.disabled = !quantity;
      base.add(option);
    }
    base.value = this.base;
    base.addEventListener('change', () => {
      this.base = base.value;
      this.mixing = 0;
      this.result = undefined;
      render();
    });
    baseLabel.append(base);

    const heat = node('label', 'brew-field');
    const temperature = node('output');
    const label = node('span', 'brew-field-title', 'Температура');
    label.append(temperature);
    const slider = node('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(this.temperature);
    slider.setAttribute('aria-label', 'Температура котла');
    heat.append(label, slider);
    const mixingLabel = node('output', 'alchemy-muted');
    const updateProcess = () => {
      temperature.value = `${this.temperature}°`;
      mixingLabel.value = `Перемешивание ${this.mixing}%`;
      cauldron.style.setProperty('--brew-heat', String(this.temperature / 100));
      cauldron.style.setProperty('--brew-hue', String(196 + this.ingredients.length * 22 - this.temperature));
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
    method.disabled = this.actions.length > 0;
    method.onchange = () => { this.method = preparations[method.selectedIndex]; };
    const reaction = simulate(this.ingredients.map(id => ({ batch: progress.bag.find(s => s?.id === id)?.batch ?? neutralBatch,
      method: this.method })), findRecipe(this.base, this.ingredients)?.temperature ?? 55, this.actions);
    const advance = button('Наблюдать реакцию', () => {
      this.actions.push({ heat: this.temperature, stir: this.mixing });
      render();
    });
    advance.disabled = !this.base || this.ingredients.length < 2 || reaction.stage >= 4;
    parameters.append(method, node('p', '', stages[reaction.stage] ?? 'Реакция завершена'),
      node('p', '', reaction.toxicity > 15 ? 'Над котлом темнеет дым.' : reaction.temperature < reaction.target - 9 ? 'Смесь остывает. Усильте нагрев.' : reaction.temperature > reaction.target + 9 ? 'Крупные пузыри. Убавьте нагрев.' : 'Жидкость светится ровно.'));
    actions.append(advance, button('Остановить мешалку', () => { this.mixing = 0; updateProcess(); }));
    const stir = button('Перемешать', () => {
      this.mixing = Math.min(100, this.mixing + 20);
      updateProcess();
      cauldron.animate([{ rotate: '0deg' }, { rotate: '-2deg' }, { rotate: '2deg' }, { rotate: '0deg' }], 240);
    });
    stir.disabled = !this.base || !this.ingredients.length;
    const finish = button('Сварить', () => brew({
      actions: [...this.actions], method: this.method, base: this.base, ingredients: [...this.ingredients], temperature: this.temperature, mixing: this.mixing,
    }), 'alchemy-primary');
    finish.setAttribute('aria-label', 'Сварить зелье');
    const enough = this.ingredients.every(id => countItem(progress.bag, id) >= this.ingredients.filter(other => other === id).length);
    finish.disabled = !this.actions.length || !this.base || countItem(progress.bag, this.base) < 1 || this.ingredients.length < 2 || !enough;
    parameters.append(baseLabel, heat);
    actions.append(mixingLabel, stir, finish);
    settings.append(parameters, actions);
    const recipe = findRecipe(this.base, this.ingredients);
    if (recipe && progress.discovered.includes(recipe.id)) {
      parameters.append(node('p', 'alchemy-muted', `Известный рецепт · рекомендуемые ${recipe.temperature}°`));
    }
    if (this.result) {
      const resultCard = node('div', 'brew-result');
      resultCard.append(node('h3', '', 'Результат'), describe(this.result));
      parameters.append(resultCard);
    }
    updateProcess();
    workbench.append(shelf, center, settings);
    return workbench;
  }
}
