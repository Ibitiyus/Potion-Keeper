import { masteryRank, ranks, renameVariation } from '../../game/alchemy/mastery.ts';
import type { AlchemyProgress } from '../../game/alchemy/brewing.ts';
import { effectById, itemById, items, recipeById, recipes, type Recipe } from '../../game/alchemy/catalog.ts';
import { countItem } from '../../game/alchemy/inventory.ts';
import { progressionView, selectGoal, setTutorial, type RecipeProgress } from '../../game/alchemy/progression.ts';
import { knownProperties } from '../../game/alchemy/research.ts';
import type { TradeState } from '../../game/systems/trade.ts';
import { button, node, pressed, sprite, glyph, iconButton } from './elements.ts';
import './research.css';

const sections = ['Изученные', 'Исследования', 'Неизвестные', 'Ингредиенты', 'Свойства'] as const;
type Section = typeof sections[number];
export type ResearchCommit = (next:AlchemyProgress, message?:string)=>void;
const propertyName = (id: string) => effectById.get(id)?.name ?? id;
const nice=(id:string)=>itemById.get(id)?.name??id;
const studiedSourceNames:Record<string,string>={agata:'Агата',research:'Исследовательский стол',experiment:'Эксперимент',order:'Заказ покупателя',trust:'Доверие',book:'Алхимическая книга',library:'Библиотека'};
function traitsLine(properties: readonly string[],className='book-traits'):HTMLElement {
  const traits=node('div',className);
  for(const trait of properties){
    const tag=node('span');tag.append(glyph('effect'),document.createTextNode(propertyName(trait)));traits.append(tag);
  }
  return traits;
}
export {traitsLine};

function blank(title:string,description:string):HTMLElement {
  const empty=node('div','blank-folio');empty.append(glyph('grimoire'),node('h3','',title),node('p','',description));return empty;
}
function hasIngredients(a:AlchemyProgress,recipe:Recipe):boolean {
  return countItem(a.bag,recipe.base)>0&&recipe.ingredients.every(id=>countItem(a.bag,id)>=recipe.ingredients.filter(p=>p===id).length);
}
function knownFormula(recipe: Recipe):HTMLElement {
  const formula=node('div','formula-icons');
  for(const [index,id] of [recipe.base,...recipe.ingredients].entries()){
    if(index)formula.append(node('span','','+'));
    const part=node('span','formula-component'), image=sprite(itemById.get(id)!.icon);
    part.append(image,node('small','',nice(id)));formula.append(part);
  }
  return formula;
}
/** Real observed milestones, not fabricated percent progress. Ingredient identities
 *  are never rendered by this path: only completed observations are indicated. */
export function researchMilestones(a:AlchemyProgress,row:RecipeProgress):{label:string;done:boolean}[]{
  const recipe=recipeById.get(row.id);
  const known=row.status==='researching'||row.status==='learned';
  // Match *visible clue wording* to known property categories, not the
  // hidden ingredient identities. A checkbox must not act as a recipe oracle.
  const text=row.clues.join(' ').toLocaleLowerCase('ru');
  const clueGroups:[RegExp,string[]][]=[
    [/целеб|исцел|лечеб/,['heal']], [/сон|успока/,['sleep']],
    [/ман[аы]|магическ.*энерги/,['mana']], [/ядов|яд/,['poison']],
    [/очищ|нейтрализ/,['cleanse']], [/защит/,['ward','stability']],
    [/стабилиз|удержат/,['stability']], [/огн|огонь/,['fire','strength']],
    [/холод/,['cold']], [/духов/,['spirit']], [/магическ.*минерал|магическ.*свойств/,['magic','mana']],
  ];
  const matched=clueGroups.filter(([re])=>re.test(text));
  const knownSets=items.filter(x=>x.category==='ingredient').map(x=>knownProperties(a,x.id));
  const sourceCount=(effects:string[])=>knownSets.filter(list=>list.some(v=>effects.includes(v))).length;
  const properties=known&&(row.id==='healing'||(matched.length>0&&matched.every(([,effects])=>sourceCount(effects)>=(/два источника маны/.test(text)&&effects.includes('mana')?2:1))));
  const tried=!!recipe&&(a.progression?.experiments??[]).some(e=>{
    const [base,parts]=e.split('|');return base===recipe.base&&!!parts&&parts.split('>').sort().join('/')===[...recipe.ingredients].sort().join('/');
  });
  const learned=a.discovered.includes(row.id);
  return [
    {label:'Получить сведения о рецепте',done:known||learned},
    {label:'Исследовать свойства компонентов',done:properties||learned},
    {label:'Подобрать и опробовать состав',done:tried||learned},
    {label:'Получить устойчивый результат',done:learned},
    {label:'Записать рецепт в гримуар',done:learned}
  ];
}
export function renderResearchEntry(a:AlchemyProgress,row:RecipeProgress,options:{
  trade?:TradeState;save?:ResearchCommit;openResearch?:()=>void;manual?: (recipe:Recipe)=>void;
  onStudy?:()=>void;studyDone?:boolean;onBook?:()=>void;bookDone?:boolean;
}):HTMLElement{
  const card=node('article','grimoire-card research-entry');
  const left=node('div'),right=node('div');
  const title=node('div','item-heading'),status=node('p','research-status',row.status==='unknown'?'Закрыто':row.status==='available'?'Доступно для исследования':row.status==='researching'?'В процессе изучения':'Изучено');
  status.dataset.status=row.status;
  if(row.status==='unknown'){
    card.classList.add('hidden-folio');
    title.append(node('span','unknown-sigil','?'),node('h3','','Неизвестный рецепт'));
    left.append(title,status,node('p','alchemy-muted','Направление: '+row.branch));
    const req=row.requirements.length?row.requirements.join(' · '):'Продолжайте изучать известные рецепты.';
    right.append(node('p','','Условия открытия'),node('p','alchemy-muted',req));
    card.append(left,right);return card;
  }
  title.append(node('span','unknown-sigil','·'),node('h3','',nice(row.id)));
  left.append(title,status,node('p','alchemy-muted',row.branch+' · '+row.mechanic));
  const known=row.status==='researching'||row.status==='learned';
  if(known&&row.clues.length){
    const list=node('ul','research-clues');for(const clue of row.clues)list.append(node('li','',clue));left.append(list);
    const sources=(a.progression?.studies[row.id]??[]).map(id=>studiedSourceNames[id]??'Новый источник');
    if(sources.length)left.append(node('p','alchemy-muted','Источник: '+[...new Set(sources)].join(', ')+'.'));
  }else left.append(node('p','','Сведения ещё не собраны. Изучите запись на исследовательском столе.'));
  const steps=researchMilestones(a,row),current=steps.findIndex(x=>!x.done);
  const stepList=node('ol','research-steps');
  for(const [index,step] of steps.entries()){
    const li=node('li');li.dataset.done=String(step.done);li.dataset.current=String(index===current);
    if(index===current)li.setAttribute('aria-current','step');
    li.append(node('span','step-mark',step.done?'✓':String(index+1)),node('span','',step.label));stepList.append(li);
  }
  right.append(node('h3','','Следующий шаг'),node('p','',current>=0?steps[current].label:'Рецепт изучен.'),stepList);
  const actions=node('div','folio-actions research-actions');
  if(options.save&&row.status!=='learned'){
    const selected=a.progression?.goal===row.id;
    const goal=pressed(button(selected?'Текущая цель':'Выбрать целью',()=>{
      const next=selectGoal(a,row.id,options.trade);
      if(next!==a)options.save!(next,'Текущая цель обновлена.');
    }),selected);
    goal.disabled=selected;actions.append(goal);
  }
  if(options.onStudy){
    const study=button(options.studyDone?'Подсказка записана':'Изучить запись',options.onStudy,'alchemy-primary');
    study.disabled=!!options.studyDone;actions.append(study);
  }else if(options.openResearch&&row.id!=='healing')actions.append(button('К столу исследований',options.openResearch,'alchemy-primary'));
  if(options.onBook){
    const fromBook=button(options.bookDone?'Книга изучена':'Изучить книгу',options.onBook);
    fromBook.disabled=!!options.bookDone;actions.append(fromBook);
  }
  // Agata explicitly teaches the first exact formula; no other unknown recipe
  // is passed to the cauldron or has its true ingredient list exposed.
  if(row.id==='healing'&&options.manual&&known){
    const recipe=recipeById.get(row.id)!;left.append(knownFormula(recipe));
    actions.append(button('К котлу с рецептом',()=>options.manual!(recipe),'alchemy-primary'));
  }
  right.append(actions);card.append(left,right);return card;
}
function tutorialCard(a:AlchemyProgress,trade?:TradeState,save?:ResearchCommit,manual?:(r:Recipe)=>void):HTMLElement {
  const view=progressionView(a,trade),t=view.tutorial,card=node('section','folio-tutorial');
  card.append(node('h3','','Уроки Агаты'));
  const actions=node('div','folio-actions');
  if(t.completed||t.skipped) {
    card.append(node('p','',t.completed?'Основы освоены. Вернуться к уроку можно в любой момент.':'Обучение пропущено. Агата готова повторить подсказки.'));
    if(save)actions.append(button('Повторить обучение',()=>save(setTutorial(a,'repeat'),'Обучение Агаты включено.')));
  } else {
    const healing=recipeById.get('healing')!;
    const tips={
      gather:'Агата оставила воду, серебролист и янтарную смолу. Их можно брать из сундука прямо у котла или перенести в сумку.',
      brew:'Налей воду, добавь серебролист и янтарную смолу. Доведи настой до мягкого свечения.',
      grimoire:'Первое зелье получилось. Запись об исцелении уже в книге! Теперь попробуй его продать.',
      sell:'Открой лавку у прилавка и предложи покупателю готовое исцеление.',
      complete:'Ты знаешь, как готовить и продавать первые зелья.'
    };
    card.append(node('p','',tips[t.step]));
    if(t.reviewing&&save){
      actions.append(button(t.step==='sell'?'Завершить повторение':'Следующий шаг',()=>save(setTutorial(a,'advance'),'Урок Агаты обновлён.'),'alchemy-primary'));
    } else if(t.step==='gather'&&save){
      const ready=hasIngredients(a,healing);
      const next=button('Образцы в сумке',()=>save(setTutorial(a,'advance'),'Запасы готовы.'),'alchemy-primary');next.disabled=!ready;actions.append(next);
      if(!ready)card.append(node('p','alchemy-muted','Нужные предметы пока не собраны в сумке.'));
    }
    if(t.step==='brew'&&manual)actions.append(button('Приготовить исцеление',()=>manual(healing),'alchemy-primary'));
    if(t.step==='grimoire'&&save&&!t.reviewing)actions.append(button('Запись прочитана',()=>save(setTutorial(a,'advance'),'Готово: теперь первая продажа.'),'alchemy-primary'));
    if(save)actions.append(button('Пропустить обучение',()=>save(setTutorial(a,'skip'),'Обучение пропущено. Его можно повторить.')));
  }
  card.append(actions);return card;
}
export class Grimoire {
  private section: Section = 'Изученные';
  private firstVisit=true;
  render(progress: AlchemyProgress, update: () => void, manual: (recipe: Recipe) => void,
    quick: (recipe: Recipe) => void, save?: ResearchCommit, equipment: readonly string[]=[],trade?:TradeState,
    openResearch?:()=>void): HTMLElement {
    const view=progressionView(progress,trade);
    if(this.firstVisit){this.firstVisit=false;if(progress.discovered.length===0)this.section='Исследования';}
    const book = node('div', 'grimoire pk-folio');
    const nav = node('nav', 'alchemy-toolbar book-tabs');
    nav.setAttribute('aria-label', 'Разделы гримуара');
    const icons={Изученные:'grimoire',Исследования:'eye',Неизвестные:'effect',Ингредиенты:'leaf',Свойства:'effect'} as const;
    for (const section of sections) {
      nav.append(pressed(iconButton(icons[section],section, () => { this.section = section; update(); }), this.section === section));
    }
    const goal=node('section','folio-goal');
    const goalText=node('div');goalText.append(node('strong','',view.stageLabel+' · '+view.goal.title),node('p','',view.goal.description));
    goal.append(glyph('grimoire'),goalText);
    if(this.section!=='Исследования')goal.append(button('Уроки Агаты',()=>{this.section='Исследования';update();}));
    if(openResearch&&view.tools.includes('research'))goal.append(button('К исследованиям',openResearch));
    const title=node('div','folio-title');title.append(node('span','','ТРАКТАТ АЛХИМИКА'),node('strong','',this.section),node('span','','POTION KEEPER'));
    const pages = node('div', 'grimoire-pages');pages.dataset.section=this.section;
    if (this.section === 'Ингредиенты') this.ingredients(pages, progress,openResearch&&view.tools.includes('research')?openResearch:undefined);
    if (this.section === 'Изученные') this.formulas(pages, progress, manual, quick, save, equipment);
    if (this.section === 'Свойства') this.properties(pages, progress);
    if (this.section === 'Исследования'){
      pages.append(tutorialCard(progress,trade,save,manual));
      const rows=view.recipes.filter(r=>r.status==='available'||r.status==='researching');
      if(!rows.length)pages.append(blank('Новых исследований пока нет',view.goal.description));
      for(const row of rows)pages.append(renderResearchEntry(progress,row,{trade,save,manual:row.id==='healing'?manual:undefined,openResearch:view.tools.includes('research')?openResearch:undefined}));
    }
    if (this.section==='Неизвестные'){
      const rows=view.recipes.filter(r=>r.status==='unknown');
      if(!rows.length)pages.append(blank('Все рецепты стали известны','Продолжай исследовать и повышать мастерство.'));
      for(const row of rows)pages.append(renderResearchEntry(progress,row,{trade}));
    }
    book.append(nav,title,goal,pages);
    return book;
  }

  private ingredients(pages: HTMLElement, progress: AlchemyProgress,openResearch?:()=>void): void {
    for (const item of items.filter(item => item.category === 'ingredient')) {
      const card = node('article', 'grimoire-card botanical-entry');
      const illustration=node('div','botanical-plate');illustration.append(sprite(item.icon));
      const heading = node('div','item-heading'); heading.append(node('h3','',item.name)); card.append(illustration);
      const known = knownProperties(progress,item.id);
      const hidden = (item.traits.hidden ?? []).filter(property => !known.includes(property)).length;
      card.append(heading,node('p','',item.description),traitsLine(known));
      if (hidden) card.append(node('p', 'alchemy-muted', `Неизученных свойств: ${hidden}. Откроются при исследовании образца или эксперименте.`));
      else card.append(node('p','alchemy-muted','Все известные свойства изучены.'));
      if(openResearch&&hidden){const actions=node('div','folio-actions');actions.append(button('На стол исследований',openResearch));card.append(actions);}
      pages.append(card);
    }
  }

  private formulas(pages: HTMLElement, progress: AlchemyProgress, manual: (recipe: Recipe) => void,
    quick: (recipe: Recipe) => void, save?: ResearchCommit, equipment: readonly string[]=[]): void {
    const summary = node('p', 'grimoire-summary', `Изучено ${progress.discovered.length} из ${recipes.length} рецептов.`);
    pages.append(summary);
    if (!progress.discovered.length) {
      summary.append(' Первая удачная варка откроет запись.');
      pages.append(blank('Здесь будут ваши открытия','Рецепты появляются после удачного опыта. Первый урок Агаты ждёт в исследованиях.'));
    }
    for (const recipe of recipes) {
      if (!progress.discovered.includes(recipe.id)) continue;
      const item = itemById.get(recipe.product)!;
      const stat = progress.stats[recipe.product];
      const card = node('article', 'grimoire-card recipe-card');
      const heading = node('div', 'item-heading');
      const illustration=node('div','recipe-plate');illustration.append(sprite(item.icon));heading.append(illustration,node('h3','',item.name));
      const rank=masteryRank(progress.mastery?.[recipe.id], true);
      const recto=node('div','folio-recto');const verso=node('div','folio-verso');recto.append(heading);
      const mastery=node('div','recipe-mastery');mastery.append(node('span','',ranks[rank]+' · '+rank+'/5'));
      const meter=node('div','stage-meter');meter.setAttribute('aria-label','Мастерство '+rank+' из 5');for(let i=1;i<=5;i++){const part=node('i');part.dataset.done=String(i<=rank);meter.append(part);}mastery.append(meter);recto.append(mastery);
      recto.append(node('p','','Эффект: '+propertyName(recipe.effect.id)),node('p','alchemy-muted',`Приготовлено ${stat?.count ?? 0} · лучший результат ${stat?.best ?? 0}/100`));
      const hints=[
        'Повторяйте удачный опыт и пробуйте другой способ подготовки.',
        'На связывании важна однородность, а на заключительной стадии смеси нужен покой.',
        'Добавка с родственными свойствами может изменить действие.',
        'Реагенты из свежей, чистой партии дают лучшую основу для сложных опытов.',
        'Вы освоили этот рецепт. Сравните результаты своих авторских вариантов.',
      ];
      recto.append(node('p','alchemy-muted',hints[rank-1]));
      const known=progress.mastery?.[recipe.id]?.properties??[];
      if(known.length){recto.append(node('p','','Открытые в опытах свойства'),traitsLine(known));}
      if (equipment.includes('library')) recto.append(node('p','alchemy-muted',
        'Из библиотеки: '+(recipe.effect.seconds>0 ? 'совместимая добавка продлевает действие настоя, а конфликт свойств этому мешает.' :
        'сначала сравните чистоту партий, затем меняйте обработку по одному компоненту.')));
      verso.append(node('h3','','Известный состав'),knownFormula(recipe),
        node('p', '', `Ориентир нагрева: ${recipe.temperature}° · базовая цена ${item.baseValue} зол.`));
      const buttons = node('div', 'folio-actions');
      const automatic = iconButton('vial','Сварить быстро', () => quick(recipe), 'alchemy-primary');
      const enough = hasIngredients(progress,recipe);automatic.disabled = !enough;
      buttons.append(automatic, button('Повторить вручную', () => manual(recipe)));
      if (!enough) verso.append(node('p', 'alchemy-muted', 'Для быстрой варки нужны компоненты в сумке.'));
      verso.append(buttons);card.append(recto,verso);
      for(const [key, variant] of Object.entries(progress.variations ?? {})){
        if(variant.recipe!==recipe.id) continue;
        const named=node('section','grimoire-card');
        named.append(node('h4','',variant.name),node('p','alchemy-muted',
          variant.input.ingredients.map(id=>itemById.get(id)!.name).join(' + ')+' · рекорд '+variant.best+'/100'));
        if(save){
          const name=node('input'); name.value=variant.name; name.maxLength=48; name.setAttribute('aria-label','Название авторского рецепта');name.style.minHeight='44px';
          named.append(name,button('Сохранить название',()=>{
            const next=renameVariation(progress,key,name.value); if(next) save(next,'Название сохранено.');
          }));
        }
        const again=button('Повторить авторский настой',()=>quick({...recipe,id:key}));again.style.minHeight='44px';
        again.disabled=countItem(progress.bag,recipe.base)<1 || variant.input.ingredients.some(i=>
          countItem(progress.bag,i)<variant.input.ingredients.filter(s=>s===i).length);
        named.append(again);card.append(named);
      }
      pages.append(card);
    }
  }

  private properties(pages: HTMLElement, progress: AlchemyProgress): void {
    const known = new Set(items.flatMap(item => knownProperties(progress,item.id)));
    for (const recipe of recipes) if (progress.discovered.includes(recipe.id)) known.add(recipe.effect.id);
    for (const id of known) {
      const effect = effectById.get(id);if(!effect)continue;
      const card = node('article', 'grimoire-card');
      const heading=node('div','item-heading');heading.append(glyph('effect'),node('h3','',effect.name));card.append(heading);
      const sources=items.filter(item=>item.category==='ingredient'&&knownProperties(progress,item.id).includes(id)).map(item=>item.name);
      if(sources.length)card.append(node('p','','Известные источники: '+sources.join(', ')+'.'));
      const knownRecipes=recipes.filter(r=>progress.discovered.includes(r.id)&&r.effect.id===id).map(r=>nice(r.product));
      if(knownRecipes.length)card.append(node('p','alchemy-muted','Изученные настои: '+knownRecipes.join(', ')+'.'));
      pages.append(card);
    }
  }
}
