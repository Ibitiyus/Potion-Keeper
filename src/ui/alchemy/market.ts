import { addItems, remainingStack, type Stack } from '../../game/alchemy/inventory.ts';
import { itemById } from '../../game/alchemy/catalog.ts';
import type { AlchemyProgress, MarketState } from '../../game/alchemy/brewing.ts';
import { button, describe, node, sprite } from './elements.ts';

export function marketView(state:AlchemyProgress, day:number, gold:number, commit:(next:AlchemyProgress,message:string,gold:number)=>void) {
  const market = state.market ?? {open:false,listings:[],servedDay:0,sales:0};
  const page=node('section','bench-page');
  const save=(value:MarketState,msg:string)=>commit({...state,market:value},msg,gold);
  page.append(node('h3','',market.open?'Лавка открыта':'Лавка закрыта'),button(market.open?'Закрыть лавку':'Открыть лавку',()=>save({...market,open:!market.open},'Вывеска обновлена.')));
  const waiting=market.open && market.servedDay!==day;
  page.append(node('p','',waiting?'Мира: «Я поранила руку в саду. Есть что-нибудь до 80 золотых?»':market.open?'Сегодня посетитель уже обслужен. Можно пополнить витрину.':'Выставьте товар и откройте лавку, чтобы принять покупателя.'));
  const detail=node('section','grimoire-card');
  const select=(stack:Stack,index:number,listed:boolean)=>{
    const price=node('input');price.type='number'; const value=stack.potion!.value;
    price.min=String(Math.ceil(value*.7));price.max=String(Math.floor(value*1.5));price.value=String(listed?market.listings[index].price:value);
    const count=node('input');count.type='number';count.min='1';count.max=String(stack.quantity);count.value='1';
    const field=(title:string,input:HTMLInputElement)=>{const label=node('label','brew-field',title);label.append(input);return label;};
    const feedback=node('p','');feedback.setAttribute('role','status');
    detail.replaceChildren(describe(stack),field('Цена за единицу, зол.',price),field('Количество',count),feedback);
    const valid=()=>price.reportValidity() && count.reportValidity() && Number.isSafeInteger(price.valueAsNumber) && Number.isSafeInteger(count.valueAsNumber);
    const move=(sell:boolean)=>{
      if(!valid()) return;
      const amount=count.valueAsNumber, unit=price.valueAsNumber;
      const total=unit*amount;
      if(sell && (!waiting || stack.potion!.effect.id!=='heal' || stack.potion!.effect.power<1 || total>80)){
        feedback.textContent=total>80?'Сумма превышает бюджет Миры.':'Мира: «Кажется, для моей раны это не поможет».';
        return;
      }
      let bag=state.bag.slice();const listings=market.listings.slice();
      const remainder=remainingStack(stack,amount);
      if(listed){if(remainder) listings[index]={stack:remainder,price:market.listings[index].price};else listings.splice(index,1);}
      else bag[index]=remainder;
      if(!sell && listed){const next=addItems(bag,{...stack,quantity:amount});if(!next){feedback.textContent='В сумке мало места.';return;}bag=next;}
      if(!sell && !listed){if(listings.length>=(market.expanded?12:6)){feedback.textContent='Все места заняты.';return;}listings.push({stack:{...stack,quantity:amount},price:unit});}
      commit({...state,bag,market:{...market,listings,servedDay:sell?day:market.servedDay,sales:market.sales+(sell?amount:0)}},sell?'Мира благодарит за помощь.':'Витрина обновлена.',gold+(sell?total:0));
    };
    detail.append(button(listed?'Убрать с витрины':'Выставить на витрину',()=>move(false)));
    if(waiting)detail.append(button('Подтвердить предложение',()=>move(true),'alchemy-primary'));
  };
  for(const listed of [true,false]){
    page.append(node('h3','',listed?'На витрине':'Зелья в сумке'));
    const stock=listed?market.listings.map(x=>x.stack):state.bag;
    if(!stock.some(x=>x?.potion))page.append(node('p','alchemy-muted',listed?'Витрина свободна.':'Приготовьте зелье у котла.'));
    stock.forEach((s,i)=>{if(!s?.potion)return;const item=itemById.get(s.id)!;const pick=button('',()=>select(s,i,listed));pick.append(sprite(item.icon),node('span','',item.name+' · '+s.quantity+' шт.'));page.append(pick);});
  }
  page.append(detail);
  const upgrade=node('details');upgrade.append(node('summary','','Улучшения лавки'),sprite('healing'),node('h3','','Новая витрина'),node('p','','Ещё шесть мест для зелий · 200 зол.'));
  const buy=button(market.expanded?'Витрина расширена':gold<200?'Нужно 200 золотых':'Купить витрину',()=>commit({...state,market:{...market,expanded:true}},'Теперь на витрине 12 мест.',gold-200));
  buy.disabled=Boolean(market.expanded)||gold<200;upgrade.append(buy);page.append(upgrade);return page;
}
