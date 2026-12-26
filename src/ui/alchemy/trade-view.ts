import { itemById } from '../../game/alchemy/catalog.ts';
import { qualityLabel } from '../../game/alchemy/brewing.ts';
import { progressionView } from '../../game/alchemy/progression.ts';
import { priceOf, purchase, supplyIds, isSupplyBase, grades, gradeNotes, supplyBatch, supplyAvailability, supplyUnlocked, type SupplyId, type Grade } from '../../game/systems/supplier.ts';
import './commerce.css';
import type { ShopSession } from '../../game/systems/session.ts';
import {
  openShop, closeShop, selectVisibleCustomers, sellOffer, rejectOrder, deferOrder,
  stockDisplay, takeDisplay, setDisplayPrice, buyUpgrade, upgradeAvailability, tradeSummary, marketValue, customerById, UPGRADES,
  claimSupplies, supplyAidAvailability, recordPurchase,
  type TradeContext, type TradeState,
} from '../../game/systems/trade.ts';
import { button, describe, node, sprite, glyph, iconButton, quantityControl } from './elements.ts';
import { countItem, type Stack } from '../../game/alchemy/inventory.ts';

export type TradePanel = 'trade' | 'display' | 'upgrades' | 'day';
type Apply = (next: TradeContext, message: string) => void;

function currency(value: number): string { return value.toLocaleString('ru-RU') + ' зол.'; }
function heading(title: string, stack: Stack): HTMLElement {
  const box = node('div', 'item-heading');
  const item = itemById.get(stack.id)!;
  box.append(sprite(item.icon), node('strong', '', title));
  return box;
}

function amount(label: string, value: number, min: number, max: number): HTMLInputElement {
  const input = node('input');
  input.type = 'number';
  input.min = String(min);
  input.max = String(max);
  input.step = '1';
  input.inputMode = 'numeric';
  input.value = String(value);
  input.setAttribute('aria-label', label);
  return input;
}
function labeled(label: string, control: HTMLElement): HTMLElement {
  const wrapper = node('label', 'trade-field');
  wrapper.append(node('span', '', label), control instanceof HTMLInputElement && control.type==='number' ? quantityControl(control,label.includes('%')?5:1) : control);
  return wrapper;
}

function productCard(stack: Stack): HTMLElement {
  const box = node('article', 'trade-card');
  box.append(heading(itemById.get(stack.id)!.name, stack));
  const stats = stack.potion;
  if (stats) box.append(node('p', '', `${qualityLabel(stats.quality)} · ${stats.quality}/100 · ${stack.quantity} шт.`));
  const details = node('details');
  details.append(node('summary', '', 'Характеристики зелья'), describe(stack));
  box.append(details);
  return box;
}

const labels = {
  closed: 'Закрыто', open: 'Открыто', closing: 'Завершение обслуживания', draining: 'Завершение обслуживания',
} as Record<string, string>;
const rank = (value: number) => value >= 1000 ? 'Легенда королевства' : value >= 500 ? 'Мастер алхимии' :
  value >= 250 ? 'Уважаемый алхимик' : value >= 100 ? 'Местный травник' : 'Неизвестный алхимик';

export class TradeView {
  private selected?: string;
  private offer?: string;
  private offerPrices=new Map<string,number>();

  render(panel: TradePanel, session: ShopSession, update: () => void, apply: Apply,
    status: (text: string) => void, finishDay: () => void): HTMLElement {
    const { trade, alchemy, gold } = session;
    const ctx: TradeContext = { trade, alchemy, gold };
    const minute = Math.floor(session.clock.minute);
    const root = node('div', 'trade-board');
    const bar = node('section', 'trade-bar');
    const balance=node('h3','item-heading');balance.append(glyph('coin'),document.createTextNode(currency(gold)));
    bar.append(balance, node('p', '', `Репутация ${trade.reputation} · ${rank(trade.reputation)}`));
    root.append(bar);
    const commit = (result: ReturnType<typeof sellOffer>, fallback: string) => {
      if (!result.ok) { status(result.reason || fallback); return; }
      apply({ trade: result.trade, alchemy: result.alchemy, gold: result.gold }, result.reason || fallback);
    };
    const state = (next: TradeState, msg: string) => apply({ ...ctx, trade: next }, msg);

    if (panel === 'trade') {
      const shop = node('section', 'trade-card shop-sign');shop.dataset.open=String(trade.status==='open');
      shop.append(node('h3', '', 'Лавка: ' + (labels[trade.status] ?? trade.status)));
      const toggle = button(trade.status === 'open' ? 'Закрыть лавку' : 'Открыть лавку', () => {
        if (trade.status === 'open') state(closeShop(trade, minute), 'Новые покупатели больше не придут.');
        else state(openShop(trade, alchemy, minute), 'Лавка открыта. Теперь можно дождаться покупателей.');
      }, 'alchemy-primary');
      if (trade.status !== 'closed' && trade.status !== 'open') toggle.disabled = true;
      shop.append(toggle);
      root.classList.add('trade-counter');root.append(shop);
      const visits = selectVisibleCustomers(trade, session.clock.day, minute);
      if (!visits.length) {
        root.append(node('p', 'trade-empty', trade.status === 'open' ?
          'Пока никого нет. Закрой меню, продолжай занятия в лавке и дождись покупателей.' :
          'У прилавка нет покупателей.'));
        return root;
      }
      const queue = node('div', 'alchemy-toolbar trade-queue');
      for (const customer of visits) {
        const ready = session.readyCustomerIds.has(customer.id);
        const b=button('',()=>{this.selected=customer.id;this.offer=undefined;this.offerPrices.clear();update();},'queue-person');
        const avatar=node('img','queue-portrait');avatar.src=`${import.meta.env.BASE_URL}portraits/${customer.archetype}.svg`;avatar.alt='';
        const text=node('span','');text.append(node('strong','',customer.name),node('small','',ready?'У прилавка':'В очереди'));b.append(avatar,text);
        b.setAttribute('aria-label',customer.name+(ready?' · у прилавка':' · в очереди'));
        b.setAttribute('aria-pressed', String(this.selected === customer.id));
        queue.append(b);
      }
      if(visits.length>1)root.append(queue);
      const customer = visits.find(c => c.id === this.selected) ?? visits.find(c => session.readyCustomerIds.has(c.id)) ?? visits[0];
      this.selected = customer.id;
      const order = trade.orders.find(o => o.id === customer.id);
      if (!order) return root;
      const encounter=node('div','counter-encounter');
      const profile = node('section', 'trade-card trade-customer');
      const portrait = node('img', 'customer-portrait');
      portrait.src = `${import.meta.env.BASE_URL}portraits/${customer.archetype}.svg`;
      portrait.alt = '';
      portrait.width = 64;
      portrait.height = 64;
      const info = node('div','buyer-dialogue');
      const portraitWrap=node('div','portrait-medallion');portraitWrap.append(portrait);
      const npc=customerById.get(customer.archetype);
      const trust=trade.trust[customer.archetype] ?? 0;
      const apprentice=alchemy.progression&&progressionView(alchemy,trade).stage==='apprentice';
      const deadline=[Math.floor(order.deadline/60),order.deadline%60].map(n=>String(n).padStart(2,'0')).join(':');
      const nameplate=node('div','buyer-name');nameplate.append(portraitWrap,node('div','buyer-title'));
      nameplate.lastElementChild!.append(node('h3','',customer.name),node('p','alchemy-muted',npc?.role ?? ''),node('span','buyer-trust',`Доверие ${trust}/100`));
      const speech=node('blockquote','buyer-speech');speech.append(node('p','trade-dialogue',apprentice&&customer.archetype==='agata'?'Принеси первую склянку исцеления. Не гонись за идеалом — главное, чтобы настой действовал.':trust>=20?npc?.trusted:npc?.greeting),node('p','buyer-request',order.description));
      if(order.knowledge) speech.append(node('span','trade-knowledge','В награду — подсказка к исследованию.')); 
      const response=node('p','buyer-response');response.hidden=true;response.setAttribute('role','status');
      const requirements=node('div','order-ticket');
      for(const [label,value] of [['Склянок',String(order.quantity)],['Качество от',`${order.minQuality}/100`],['Бюджет',currency(order.budget)]]) {
        const metric=node('div','order-metric');metric.append(node('small','',label),node('strong','',value));requirements.append(metric);
      }
      info.append(speech,requirements,response,node('p','alchemy-muted',`Срок: день ${order.dueDay}, ${deadline}${order.reward?' · награда '+currency(order.reward):''}${order.optional?' · можно пропустить':''}`));
      profile.append(nameplate,info);
      encounter.append(profile);root.append(encounter);
      if (!session.readyCustomerIds.has(customer.id)) {
        encounter.append(node('p','trade-empty','Покупатель ещё не подошёл. Закрой меню, чтобы очередь продвинулась.'));
        return root;
      }
      const decision = node('div', 'alchemy-toolbar');
      decision.append(button('Отложить заказ', () => commit(deferOrder(ctx, order.id, minute), 'Заказ отложен.')),
        button('Вежливо отказать', () => commit(rejectOrder(ctx, order.id, minute), 'Покупатель уходит.')));
      profile.append(decision);
      const candidates = node('section', 'counter-offers');
      const all = [
        ...alchemy.bag.flatMap((stack, index) => stack?.potion && marketValue(stack)>0 ? [{ stack, index, source: 'bag' as const, percent: 100 }] : []),
        ...trade.display.flatMap((entry, index) => entry?.stack.potion ? [{ stack: entry.stack, index, source: 'display' as const, percent: entry.percent }] : []),
      ];
      const pickKey=(p:typeof all[number])=>`${p.source}:${p.index}:${p.stack.id}`;
      this.offer=all.some(p=>pickKey(p)===this.offer)?this.offer:all[0]&&pickKey(all[0]);
      const choice=node('div','offer-rack');
      candidates.append(node('h3','','Предложение'),choice);
      for(const p of all){
        const id=pickKey(p);const b=button('',()=>{this.offer=id;update();},'offer-slot');b.setAttribute('aria-label',`${itemById.get(p.stack.id)!.name} · ${p.source==='bag'?'Инвентарь':'Витрина'} · ${p.stack.quantity} шт.`);
        b.setAttribute('aria-pressed',String(id===this.offer));
        b.append(sprite(itemById.get(p.stack.id)!.icon),node('span','',itemById.get(p.stack.id)!.name),node('strong','slot-count',String(p.stack.quantity)));choice.append(b);
      }
      for (const p of all.filter(p=>pickKey(p)===this.offer)) {
        const card=productCard(p.stack);card.classList.add('counter-sale');const detail=card.querySelector('details');
        card.append(node('p', 'alchemy-muted', p.source === 'bag' ? 'Инвентарь' : 'Витрина'));
        const key=pickKey(p);const price = amount('Процент рыночной стоимости',p.source==='display'?p.percent:this.offerPrices.get(key)??p.percent,70,150);
        const output = node('output', 'trade-price');
        if (p.source==='display') price.disabled=true;
        const market=marketValue(p.stack);
        card.append(node('p','alchemy-muted',`Рынок: ${currency(market)} / шт.`));
        function priceText() {
          const percent=price.valueAsNumber;
          output.textContent = Number.isFinite(percent) && market>0
            ? currency(Math.max(1,Math.round(market*percent/100))*order!.quantity) : 'Нет рыночной цены';
        }
        price.addEventListener('input',()=>{this.offerPrices.set(key,price.valueAsNumber);priceText();});
        priceText();
        const buy = button('Предложить', () => {
          if (!Number.isInteger(price.valueAsNumber) || price.valueAsNumber < 70 || price.valueAsNumber > 150) { status('Цена должна быть от 70 до 150%.'); return; }
          const result = sellOffer(ctx, order.id, p.source, p.index, price.valueAsNumber, minute);
          if(!result.ok){profile.dataset.mood='unhappy';response.hidden=false;response.textContent=result.reason;status(result.reason);return;}
          this.offerPrices.delete(key);this.offer=undefined;
          commit(result,'Продажа завершена. Деньги получены.');
        }, 'alchemy-primary');
        buy.disabled = p.stack.quantity < order.quantity || market < 1;
        const controls = node('div', 'trade-controls');
const tag=node('div','offer-total');tag.append(glyph('coin'),output);controls.append(labeled('Цена, %',price),tag,buy);
        card.prepend(controls);if(detail)card.append(detail);
        candidates.append(card);
      }
      if (!all.length) candidates.append(node('p', 'trade-empty', 'Нет готовых зелий. Можно приготовить зелье, затем вернуться.'));
      encounter.append(candidates);
      return root;
    }

    if (panel === 'display') {
      root.append(node('p', 'alchemy-muted', `На витрине ${trade.display.filter(Boolean).length}/${trade.display.length} ячеек. Товары временно изымаются из инвентаря.`));
      const shelf = node('div', 'trade-grid');
      trade.display.forEach((entry, index) => {
        if (!entry) {
          const empty=node('article','trade-empty trade-empty-shelf');empty.append(glyph('display'),node('span','',`Полка ${index+1} · пусто`));shelf.append(empty);return;
        }
        const card = productCard(entry.stack);
        card.append(node('p','',`Полка ${index + 1} · цена ${entry.percent}%`));
        const count = amount('Количество для возврата', entry.stack.quantity, 1, entry.stack.quantity);
        const controls = node('div', 'trade-controls');
        const price=amount('Цена за единицу, %',entry.percent,70,150);
        controls.append(labeled('Количество',count), button('Снять с витрины', () => commit(takeDisplay(ctx,index,count.valueAsNumber), 'Товар возвращён.')),
          labeled('Цена, %',price), button('Сохранить цену',()=>commit(setDisplayPrice(ctx,index,price.valueAsNumber),'Цена обновлена.')));
        card.append(controls); shelf.append(card);
      });
      root.append(node('h3', '', 'Полки'), shelf, node('h3', '', 'Зелья в инвентаре'));
      const bag = node('div','trade-grid');
      alchemy.bag.forEach((stack,index) => {
        if (!stack?.potion || !marketValue(stack)) return;
        const card = productCard(stack);
        const count = amount('Количество для витрины', stack.quantity, 1, stack.quantity);
        const price = amount('Процент стоимости',100,70,150);
        const controls = node('div','trade-controls');
        controls.append(labeled('Количество',count),labeled('Цена, %',price),button('На витрину', () => commit(stockDisplay(ctx,index,count.valueAsNumber,price.valueAsNumber), 'Зелье выставлено.'),'alchemy-primary'));
        card.append(controls); bag.append(card);
      });
      if (!bag.childElementCount) bag.append(node('p','trade-empty','Свари зелье, чтобы пополнить витрину.'));
      root.append(bag); return root;
    }
    if (panel === 'upgrades') {
      const grid = node('div','trade-grid');
      for (const u of UPGRADES) {
        const card=node('article','trade-card upgrade-card');
        const art=node('div','upgrade-art');art.append(sprite(u.icon));
        const title=node('div','upgrade-title');title.append(node('h3','',u.label),node('p','upgrade-cost',currency(u.cost)));
        const head=node('div','upgrade-heading');head.append(art,title);
        const owned=trade.upgrades.includes(u.id),availability=upgradeAvailability(ctx,u.id);card.dataset.owned=String(owned);
        card.append(head,node('p','upgrade-description',u.description),node('p','upgrade-availability',availability.reason));
        const b=iconButton('upgrades',owned?'Установлено':u.id==='greenhouse'?'В будущем':'Купить',()=>commit(buyUpgrade(ctx,u.id),'Улучшение приобретено.'),'alchemy-primary');
        b.disabled=!availability.ok;
        card.append(b);grid.append(card);
      }
      root.append(grid);return root;
    }

    const summary=tradeSummary(trade);
    const metrics: [string,number|string][] = [
      ['Посетители', summary.visits], ['Обслужено',summary.served], ['Продано зелий',summary.sold],
      ['Выручка',currency(summary.revenue)], ['Награды',currency(summary.rewards)], ['Ингредиенты',currency(summary.ingredients)], ['Улучшения',currency(summary.improvements)],
      ['Денежный поток', currency(summary.net)], ['Баланс на начало', currency(trade.startGold)], ['Текущий баланс',currency(gold)], ['Репутация за день', summary.reputation],
      ['Выполненные заказы',summary.completed], ['Открытые рецепты',summary.recipes],
      ['Лучшее зелье',summary.bestBrew ? `${summary.bestBrew}/100` : '—'], ['Прогресс мастерства',summary.mastery],
    ];
    const report=node('dl','trade-report');
    for (const [label,value] of metrics) report.append(node('dt','',label),node('dd','',String(value)));
    root.append(node('h3','',`День ${session.clock.day} · Итоги`),report,
      node('p','alchemy-muted','Денежный поток — выручка минус фактические расходы дня, это не себестоимость проданных зелий.'));
    const journal = node('details','trade-card');
    journal.append(node('summary','','Журнал операций'));
    const kinds: Record<string,string>={sale:'Продажа',ingredients:'Закупка',improvement:'Улучшение',reward:'Награда'};
    const entries=trade.journal.slice(-40).reverse();
    for(const entry of entries) journal.append(node('p','',`День ${entry.day} · ${kinds[entry.kind]} · ${entry.amount>0?'+':''}${currency(entry.amount)}`));
    if(!entries.length) journal.append(node('p','alchemy-muted','Пока нет операций.'));
    const history=node('details','trade-card');
    history.append(node('summary','','История заказов'));
    const states: Record<string,string>={waiting:'Ожидает',paused:'Пауза',sold:'Продано',declined:'Отказ',expired:'Истёк',deferred:'Отложен'};
    for(const entry of [...trade.orders.filter(o=>o.visited).map(order=>({day:trade.day,order})),...trade.history.slice(-30).reverse()]) {
      const o=entry.order;
      history.append(node('p','',`День ${entry.day} · ${customerById.get(o.customerId)?.name ?? ''} · ${o.description} · ${states[o.status]}`));
    }
    root.append(journal,history);
    if (trade.status!=='closed') root.append(node('p','trade-empty','Сначала закрой лавку и закончи обслуживание посетителей.'));
    if (trade.status==='open') root.append(button('Закрыть лавку',()=>state(closeShop(trade,minute),'Лавка закрывается.')));
    const end=button('Завершить день и продолжить',finishDay,'alchemy-primary');
    end.disabled=trade.status!=='closed';
    root.append(end);return root;
  }
}

interface SupplierSelection {id:SupplyId;grade:Grade;quantity:number}
const supplierSelections=new WeakMap<ShopSession,SupplierSelection>();
/** The ingredient market shares the commerce transaction, including journal and balance. */
export function renderSupplier(session:ShopSession,update:()=>void,apply:Apply,status:(s:string)=>void):HTMLElement {
  const {trade,alchemy,gold}=session;
  const ctx:TradeContext={trade,alchemy,gold};
  const selected=supplierSelections.get(session)??{id:'silverleaf',grade:'common',quantity:1};
  supplierSelections.set(session,selected);
  const root=node('div','market-board');
  const profile=node('section','market-agata');
  const portrait=node('img','customer-portrait');portrait.src=`${import.meta.env.BASE_URL}portraits/agata.svg`;portrait.alt='';
  const greeting=node('div','market-greeting');
  greeting.append(node('h3','','Агата · Корзина трав'),node('p','','Подбери компоненты под свой настой. Сильная партия не всегда лучше устойчивой.'),node('strong','market-balance',`В кошельке: ${currency(gold)}`));
  profile.append(portrait,greeting);root.append(profile);
  const work=node('div','market-workspace'), shelf=node('section','market-shelf'), chosen=node('section','market-chosen');
  shelf.append(node('h3','','Ингредиенты'));
  const cards=node('div','market-ingredient-rack');
  for(const id of supplyIds){
    const item=itemById.get(id)!,unlocked=supplyUnlocked(alchemy,id),stock=countItem([...alchemy.bag,...alchemy.chest],id);
    const b=button('',()=>{selected.id=id;selected.grade='common';selected.quantity=1;update();},'market-ingredient');
    b.setAttribute('aria-pressed',String(selected.id===id));b.dataset.locked=String(!unlocked);
    b.setAttribute('aria-label',`${item.name}. ${unlocked?'Доступен':'Пока закрыт'}. В наличии ${stock}.`);
    const info=node('span','');info.append(node('strong','',item.name),node('small','',unlocked?`от ${currency(priceOf(id,'common'))} · запас ${stock}`:'Пока закрыт'));
    b.append(sprite(item.icon),info);cards.append(b);
  }
  shelf.append(cards);work.append(shelf,chosen);root.append(work);
  const item=itemById.get(selected.id)!;
  const heading=node('div','market-chosen-heading');heading.append(sprite(item.icon),node('h3','',item.name));
  chosen.append(heading,node('p','market-item-note',item.description));
  if(!supplyUnlocked(alchemy,selected.id)){
    chosen.append(node('p','market-lock','Этот компонент появится, когда откроется подходящее исследование.')); 
  }else{
    if(isSupplyBase(selected.id))selected.grade='common';
    const variants=node('div','market-lots');
    for(const grade of grades){
      if(isSupplyBase(selected.id)&&grade!=='common')continue;
      const data=gradeNotes[grade],batch=supplyBatch(grade);
      const b=button('',()=>{selected.grade=grade;selected.quantity=grade==='rare'?1:selected.quantity;update();},'market-lot');
      b.setAttribute('aria-pressed',String(selected.grade===grade));b.dataset.grade=grade;
      const name=node('strong','',data.name),price=node('strong','market-lot-price',`${currency(priceOf(selected.id,grade))} / мера`);
      const description=isSupplyBase(selected.id)?item.description:data.description;
      b.append(name,price,node('span','market-lot-note',description));
      if(trade.upgrades.includes('analyzer')&&!isSupplyBase(selected.id)) b.append(node('small','',`Чистота ${batch.purity} · устойчивость ${batch.stability} · магия ${batch.saturation}`));
      variants.append(b);
    }
    chosen.append(node('h3','','Выбери партию'),variants);
    const controls=node('div','market-purchase');
    const input=amount('Количество мер',selected.quantity,1,selected.grade==='rare'?1:20);input.value=String(Math.min(selected.quantity,Number(input.max)));
    const money=node('strong','market-total'),remaining=node('p','market-after'),reason=node('p','market-reason');reason.setAttribute('role','status');
    const buy=button('Купить ингредиенты',()=>{
      const quantity=input.valueAsNumber;
      const result=purchase(alchemy,gold,session.clock.day,selected.id,selected.grade,quantity);
      if(!result){status(supplyAvailability(alchemy,gold,session.clock.day,selected.id,selected.grade,quantity).reason);return;}
      const index=(alchemy.purchases??[]).length, cost=result.progress.purchases!.at(-1)!.cost;
      apply({trade:recordPurchase(trade,cost,`purchase-${session.clock.day}-${index}`),alchemy:result.progress,gold:result.gold},`${item.name}: куплено ${quantity} мер.`);
    },'alchemy-primary');
    const refresh=()=>{const quantity=input.valueAsNumber;
      if(Number.isInteger(quantity)&&quantity>0)selected.quantity=quantity;
      const availability=supplyAvailability(alchemy,gold,session.clock.day,selected.id,selected.grade,quantity);
      money.textContent=availability.cost?`Итого: ${currency(availability.cost)}`:'Укажи количество';
      remaining.textContent=availability.cost<=gold?`После покупки: ${currency(gold-availability.cost)}`:'Не хватает золота.';
      reason.textContent=availability.ok?'Партия будет помещена в сумку.':availability.reason;
      buy.disabled=!availability.ok;
    };
    input.addEventListener('input',refresh);
    controls.append(labeled('Количество',input),money,remaining,reason,buy);chosen.append(controls);refresh();
  }
  const aid=supplyAidAvailability(ctx),help=node('section','market-aid');
  help.append(node('h3','','Нужна помощь?'),node('p','',aid.reason));
  if(aid.ok){
    help.append(node('p','',`Агата даст: ${aid.missing.map(id=>itemById.get(id)?.name??id).join(', ')}.`));
    help.append(button('Попросить недостающие припасы',()=>{const result=claimSupplies(ctx);if(!result.ok){status(result.reason);return;}apply(result,'Агата поделилась ингредиентами для исцеления.');}));
  }
  root.append(help);return root;
}
