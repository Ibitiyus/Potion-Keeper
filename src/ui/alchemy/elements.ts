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
  image.src = `${import.meta.env.BASE_URL}art/alchemy/${key}.svg`;
  image.alt = '';
  image.width = 32;
  image.height = 32;
  image.draggable = false;
  return image;
}

export function describe(stack: Stack, analyzer=false): HTMLElement {
  const item = itemById.get(stack.id)!;
  const card = node('div', 'item-detail');
  const heading = node('div', 'item-heading');
  heading.append(sprite(item.icon), node('strong', '', item.name));
  card.append(heading);
  const tags=node('div','item-tags');tags.append(node('span','',rarities[item.rarity]),node('span','',`${stack.quantity} шт.`));
  const price=node('span','item-value');price.append(glyph('coin'),document.createTextNode(`${stack.potion?.value ?? item.baseValue} зол./шт.`));tags.append(price);
  card.append(tags,node('p','item-description',item.description));
  if(stack.batch) {
    const b=stack.batch;
    card.append(node('p','',`${{common:'Обычная',fine:'Отборная',rare:'Редкая'}[b.rarity]} партия · ${b.origin}`));
    if(!analyzer) card.append(node('p','alchemy-muted',
      (b.saturation>=80?'Компонент насыщен магией. ':'')+
      (b.stability<50?'Реагирует бурно.':b.stability>=70?'Хорошо держит форму.':'Сбалансирован.')));
  }
  if (stack.batch && analyzer) {
    const b = stack.batch;
    card.append(node('p', '', `Свежесть ${b.freshness} · Чистота ${b.purity} · Насыщенность ${b.saturation} · Стабильность ${b.stability}`));
  }
  if (stack.potion) {
    const { quality, effect } = stack.potion;
    const score=node('div','item-quality');score.dataset.quality=quality>=70?'high':quality>=40?'medium':'low';
    score.append(node('span','',qualityLabel(quality)+' качество'),node('strong','',`${quality}/100`));
    const fill=node('i','quality-fill');fill.style.setProperty('--quality',`${quality}%`);score.append(fill);card.append(score);
    const status = effectById.get(effect.id);
const effectLine=node('p','item-effect');effectLine.append(glyph('effect'),document.createTextNode(`${status?.name ?? effect.id} · сила ${effect.power}${effect.seconds ? ` · ${effect.seconds} с` : ''}`));card.append(effectLine);
    const details=stack.potion.details;
    if(details && !analyzer) card.append(node('p','alchemy-muted',
      (details.stability>=65?'Стойкий настой. ':'Смесь пока неустойчива. ')+(details.toxicity>15?'Есть примеси.':'Без заметных примесей.')));
    if(details && analyzer){
      card.append(node('p','alchemy-muted',`Чистота ${details.purity} · Стабильность ${details.stability} · Насыщенность ${details.saturation} · Токсичность ${details.toxicity}`));
      if(details.onset!==undefined) card.append(node('p','alchemy-muted','Начало действия: '+details.onset+' с'));
    }
    if(details){
      if(details.secondary) card.append(node('p','','Вторичное действие: '+effectById.get(details.secondary)?.name));
      if(details.sideEffect) card.append(node('p','item-warning','Побочное действие: '+effectById.get(details.sideEffect)?.name));
    }
    if (!status?.available) card.append(node('p', 'alchemy-muted', 'Применение пока недоступно.'));
  }
  return card;
}

// Original 16×16 pixel stencils, drawn on an integer grid; use currentColor to
// keep the stencils readable on bronze, green and wooden controls.
const glyphs = {
  research:'M7 1h3v1h2v2h1v5h-2v2H9v2H7v2H5v-2h1v-3H4V8H3V4h1V2h3zM6 4v4h4V4z',
  cauldron:'M2 5h12v2H2zM3 7h10v4H3zM4 11h8v2H4zM5 13h2v1H5zM10 13h2v1h-2zM5 1h2v2H5zM9 0h2v3H9z',
  bag:'M5 2h6v2H5zM3 4h10v2H3zM2 6h12v8H2zM6 8h4v3H6z',
  chest:'M2 3h12v2H2zM1 5h14v8H1zM2 13h12v1H2zM1 7h14v1H1zM7 6h2v4H7z',
  grimoire:'M1 3h6v1h2V3h6v10H9v1H7v-1H1zM3 5v1h3V5zM10 5v1h3V5zM3 8v1h3V8zM10 8v1h3V8z',
  trade:'M3 2h10v4H3zM1 6h14v2H1zM3 8h2v5H3zM11 8h2v5h-2zM5 11h6v2H5z',
  display:'M2 1h12v2H2zM2 3h2v11H2zM12 3h2v11h-2zM4 8h8v1H4zM6 4h2v3H6zM9 10h2v3H9z',
  supplier:'M6 1h4v2H6zM2 3h12v8H2zM3 11h10v3H3zM5 6h6v1H5zM6 7h4v2H6z',
  upgrades:'M10 2h3v3h-2v2H9v3H7v2H5v2H2v-3h2V9h2V7h2V4h2zM4 2h2v2H4zM12 10h2v2h-2z',
  day:'M6 1h4v2H6zM3 3h2v2H3zM11 3h2v2h-2zM1 6h2v4H1zM13 6h2v4h-2zM6 13h4v2H6zM4 6h8v4H4zM6 4h4v8H6z',
  coin:'M5 1h6v1h2v2h1v8h-1v2h-2v1H5v-1H3v-2H2V4h1V2h2zm2 3v2H5v4h2v2h2v-2h2V6H9V4z',
  heat:'M7 1h2v4h2v2h2v5h-2v2H5v-2H3V8h2V6h2zM7 9h2v3H7z',
  leaf:'M12 1h2v6h-2v3h-3v2H5v2H2v-2h2V7h2V4h3V2h3z',
  effect:'M7 0h2v5h2v2h5v2h-5v2H9v5H7v-5H5V9H0V7h5V5h2z',
  vial:'M6 1h4v2H9v3h2v2h2v5l-2 2H5l-2-2V8h2V6h2V3H6z',
  sort:'M2 2h8v2H2zM2 6h6v2H2zM2 10h4v2H2zM10 8h2v4h3v2H7v-2h3z',
  eye:'M2 6h2V4h8v2h2v4h-2v2H4v-2H2zM6 6v4h4V6z',
  stop:'M3 3h10v10H3z',
  stir:'M9 1h3v2h-2v3H8v3H6v3H4v2H2v-3h2V8h2V5h2z',
} as const;
export type Glyph = keyof typeof glyphs;
export function glyph(name:Glyph):SVGSVGElement {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 16 16');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('ui-glyph');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',glyphs[name]);path.setAttribute('fill','currentColor');path.setAttribute('fill-rule','evenodd');
  svg.append(path);
  return svg;
}
export function iconButton(icon:Glyph, text:string, action:()=>void, className=''):HTMLButtonElement {
  const b=button(text,action,className);
  b.prepend(glyph(icon));
  return b;
}
export function quantityControl(input:HTMLInputElement, step=1):HTMLElement {
  const wrap=node('span','quantity-control');
  const adjust=(by:number)=>{
    const value=Number.isFinite(input.valueAsNumber)?input.valueAsNumber:Number(input.min||1);
    input.value=String(Math.max(Number(input.min),Math.min(Number(input.max),value+by)));
    input.dispatchEvent(new Event('input',{bubbles:true}));
  };
  const down=button('−',()=>adjust(-step));
  const up=button('+',()=>adjust(step));
  down.setAttribute('aria-label','Уменьшить '+(input.getAttribute('aria-label')||'значение').toLowerCase());
  up.setAttribute('aria-label','Увеличить '+(input.getAttribute('aria-label')||'значение').toLowerCase());
  // Display-price fields on a fixed shelf cannot be adjusted by the steppers either.
  down.disabled=up.disabled=input.disabled;
  wrap.append(down,input,up);return wrap;
}
