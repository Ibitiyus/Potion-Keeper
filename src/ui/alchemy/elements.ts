import { effectById, itemById, rarities } from '../../game/alchemy/catalog.ts';
import { qualityLabel } from '../../game/alchemy/brewing.ts';
import type { Stack } from '../../game/alchemy/inventory.ts';

export function node<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export function button(text: string, action: () => void, className = ''): HTMLButtonElement {
  const element = node('button', className, text);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

export function pressed(element: HTMLButtonElement, value: boolean): HTMLButtonElement {
  element.setAttribute('aria-pressed', String(value));
  return element;
}

export function sprite(key: string): HTMLImageElement {
  const image = node('img', 'alchemy-pixel');
  image.src = `${import.meta.env.BASE_URL}art/alchemy/${key}.png`;
  image.alt = '';
  image.width = 32;
  image.height = 32;
  image.draggable = false;
  return image;
}

export function describe(stack: Stack): HTMLElement {
  const item = itemById.get(stack.id)!;
  const card = node('div', 'item-detail');
  const heading = node('div', 'item-heading');
  heading.append(sprite(item.icon), node('strong', '', item.name));
  card.append(heading, node('p', '', item.description),
    node('p', 'alchemy-muted', `${rarities[item.rarity]} · ${stack.quantity} шт. · ${stack.potion?.value ?? item.baseValue} зол. за ед.`));
  if (stack.batch) {
    const b = stack.batch;
    const details=node('details'); details.append(node('summary','','Свойства партии'),node('p','','Чистота показывает количество примесей. Насыщенность определяет запас магии. Стабильность помогает контролировать реакцию. Свежесть влияет на итоговое качество.'));
    card.append(details);details.append(node('p', '', b.origin),
      node('p', '', `Свежесть ${b.freshness} · Чистота ${b.purity} · Насыщенность ${b.saturation} · Стабильность ${b.stability}`));
  }
  if (stack.potion) {
    const { quality, effect } = stack.potion;
    card.append(node('p', '', `${qualityLabel(quality)} качество · ${quality}/100`));
    const status = effectById.get(effect.id);
    card.append(node('p', '', `${status?.name ?? effect.id} · сила ${effect.power}${effect.seconds ? ` · ${effect.seconds} с` : ''}`));
    if (!status?.available) card.append(node('p', 'alchemy-muted', 'Применение пока недоступно.'));
  }
  return card;
}
