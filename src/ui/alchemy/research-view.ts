import type { AlchemyProgress } from '../../game/alchemy/brewing.ts';
import { items, itemById } from '../../game/alchemy/catalog.ts';
import { countItem, type Stack } from '../../game/alchemy/inventory.ts';
import { progressionView } from '../../game/alchemy/progression.ts';
import { analyzeMixture, compositionHint, craftCatalyst, knownProperties, studyBook, studyIngredient, studyRecipe, type ResearchResult } from '../../game/alchemy/research.ts';
import type { TradeState } from '../../game/systems/trade.ts';
import { button, glyph, iconButton, node, pressed, sprite } from './elements.ts';
import { renderResearchEntry, traitsLine, type ResearchCommit } from './grimoire.ts';
import './research.css';

const tabs=['Образцы','Рецепты','Смеси','Книги'] as const;
type ResearchTab=typeof tabs[number];
type StudySample={key:string;stack:Stack;where:string};
function sampleAmount(p:AlchemyProgress,id:string){return countItem(p.bag,id)+countItem(p.chest,id)}
function specimens(p:AlchemyProgress):StudySample[]{
 return ([['bag','Сумка'],['chest','Сундук']] as const).flatMap(([key,label])=>
  p[key].flatMap((stack,index)=>stack?.id==='unstable-mixture'?[{key:key+':'+index,stack,where:label}]:[]));
}
const nice=(id:string)=>itemById.get(id)?.name??id;
const noData=(text:string)=>node('p','research-empty',text);

export class ResearchView {
 private tab:ResearchTab='Образцы';
 private selected:Partial<Record<ResearchTab,string>>={};
 private compared='';
 private message='';
 reset():void{this.tab='Образцы';this.selected={};this.compared='';this.message='';}
 render(progress:AlchemyProgress,trade:TradeState|undefined,update:()=>void,save:ResearchCommit):HTMLElement{
  const view=progressionView(progress,trade),root=node('section','research-workbench');
  const intro=node('header','research-intro'),copy=node('div');
  copy.append(node('h3','','Стол исследований'),node('p','','Здесь изучают магические свойства и записи; образцы остаются у вас.'));
  intro.append(glyph('eye'),copy);root.append(intro);
  if(!view.tools.includes('research')){
   root.append(noData('Стол исследований пока недоступен. Следуйте подсказкам Агаты.'));
   return root;
  }
  const nav=node('nav','research-tabs');nav.setAttribute('aria-label','Разделы исследовательского стола');
  const icons={Образцы:'leaf',Рецепты:'grimoire',Смеси:'vial',Книги:'grimoire'} as const;
  for(const tab of tabs)nav.append(pressed(iconButton(icons[tab],tab,()=>{this.tab=tab;this.message='';update()}),tab===this.tab));
  root.append(nav);
  const body=node('div','research-body');
  function selectKey(keys:string[], current?:string):string{return current&&keys.includes(current)?current:keys[0]??''}
  const action=(result:ResearchResult)=>{
    this.message=result.message;
    if(result.ok&&result.progress!==progress)save(result.progress,result.message);
    else update();
  };
  if(view.tools.includes('catalyst')){
    const count=sampleAmount(progress,'alchemy-residue'),tools=node('section','research-catalyst');
    tools.append(glyph('vial'),node('p','',`Стабилизирующий катализатор: 3 осадка → 1 катализатор. В запасе: ${count}.`));
    const craft=button('Создать катализатор',()=>action(craftCatalyst(progress,trade)),'alchemy-primary');craft.disabled=count<3;tools.append(craft);root.append(tools);
  }
  if(this.tab==='Образцы'){
    const available=items.filter(x=>x.category==='ingredient'&&sampleAmount(progress,x.id)>0);
    if(!available.length)body.append(noData('В сумке и сундуке нет образцов. Возьмите или купите ингредиенты, затем вернитесь к столу.'));
    else {
      this.selected.Образцы=selectKey(available.map(x=>x.id),this.selected.Образцы);
      const list=node('div','research-list');list.setAttribute('aria-label','Ингредиенты в наличии');
      for(const item of available){
        const hidden=(item.traits.hidden??[]).filter(x=>!knownProperties(progress,item.id).includes(x)).length;
        const b=this.choice(item.name,item.icon,`${sampleAmount(progress,item.id)} шт. · ${hidden?'Есть неизвестное свойство':'Изучено'}`,item.id===this.selected.Образцы,()=>{
          this.selected.Образцы=item.id;this.compared='';this.message='';update();
        });
        list.append(b);
      }
      const item=available.find(x=>x.id===this.selected.Образцы)!;
      const paper=node('article','specimen-paper');paper.append(node('h3','',item.name));
      const picture=node('div','specimen-picture');picture.append(sprite(item.icon));paper.append(picture,node('p','',item.description));
      const known=knownProperties(progress,item.id);const hidden=(item.traits.hidden??[]).filter(x=>!known.includes(x)).length;
      paper.append(node('p','','Известные свойства:'),traitsLine(known,'specimen-traits'),
        node('p','research-note',hidden?'Есть ещё неизвестное свойство. Исследование не расходует образец.':'Все свойства этого образца уже изучены.'));
      const actions=node('div','research-actions'),study=button(hidden?'Исследовать образец':'Образец изучен',()=>action(studyIngredient(progress,item.id,trade)),'alchemy-primary');
      study.disabled=!hidden;actions.append(study);paper.append(actions);
      if(available.length>1){
        const label=node('label','research-compare');label.append(node('span','','Сравнить свойства с другим образцом'));
        const select=node('select');select.setAttribute('aria-label','Второй образец для сравнения');
        const empty=node('option','','Без второго образца');empty.value='';select.append(empty);
        for(const candidate of available.filter(x=>x.id!==item.id)){const option=node('option','',candidate.name);option.value=candidate.id;select.append(option)}
        if(!available.some(x=>x.id===this.compared&&x.id!==item.id))this.compared='';
        select.value=this.compared;select.addEventListener('change',()=>{this.compared=select.value;this.message='';update()});label.append(select);paper.append(label);
        if(this.compared){const hints=node('ul','research-hints');for(const hint of compositionHint(progress,[item.id,this.compared]))hints.append(node('li','',hint));paper.append(hints);}
      }
      body.append(list,paper);
    }
  } else if(this.tab==='Рецепты'||this.tab==='Книги'){
    const books=this.tab==='Книги';
    const rows=view.recipes.filter(r=>r.status==='available'||r.status==='researching');
    if(books&&!trade?.upgrades.includes('library')){
      body.append(noData('Для изучения алхимических книг нужна библиотека. Её можно купить в улучшениях лавки.'));
    }else if(!rows.length)body.append(noData('Новых доступных рецептов пока нет. Продолжайте текущую цель: '+view.goal.description));
    else{
      this.selected[this.tab]=selectKey(rows.map(r=>r.id),this.selected[this.tab]);
      const list=node('div','research-list');list.setAttribute('aria-label',books?'Доступные книги':'Доступные исследования');
      for(const row of rows){
        const sources=progress.progression?.studies[row.id]??[],done=sources.includes(books?'book':'research');
        list.append(this.choice(nice(row.id),undefined,done?'Запись изучена':row.branch+' · '+row.mechanic,row.id===this.selected[this.tab],()=>{
          this.selected[this.tab]=row.id;this.message='';update();
        }));
      }
      const row=rows.find(r=>r.id===this.selected[this.tab])!,sources=progress.progression?.studies[row.id]??[];
      const paper=node('article','specimen-paper');
      const canResearch=row.id==='healing'||view.tools.includes('advanced-research');
      paper.append(renderResearchEntry(progress,row,{trade,save,
        ...(books?{onBook:()=>action(studyBook(progress,row.id,trade)),bookDone:sources.includes('book')}:canResearch?{onStudy:()=>action(studyRecipe(progress,row.id,trade)),studyDone:sources.includes('research')}:{})}));
      if(!books&&!canResearch)paper.append(node('p','research-note','После первой продажи откроются расширенные исследования рецептов.'));
      body.append(list,paper);
    }
  } else {
    const samples=specimens(progress);
    if(!samples.length)body.append(noData('Нестабильных смесей нет. Если опыт не удастся, можно сохранить образец для анализа или сразу переработать.'));
    else {
      this.selected.Смеси=selectKey(samples.map(s=>s.key),this.selected.Смеси);
      const list=node('div','research-list');list.setAttribute('aria-label','Нестабильные смеси');
      for(const [index,sample] of samples.entries())list.append(this.choice('Образец №'+(index+1),itemById.get(sample.stack.id)?.icon,`${sample.where} · ${sample.stack.quantity} шт.`,sample.key===this.selected.Смеси,()=>{this.selected.Смеси=sample.key;this.message='';update()}));
      const current=samples.find(s=>s.key===this.selected.Смеси)!;
      const paper=node('article','specimen-paper');paper.append(node('h3','','Нестабильная смесь'));
      const pic=node('div','specimen-picture');pic.append(sprite(itemById.get(current.stack.id)!.icon));paper.append(pic,node('p','','Рассмотри осадок и следы реакции. Анализ не расходует смесь и не приносит золота.'));
      const actions=node('div','research-actions');actions.append(button('Проанализировать смесь',()=>action(analyzeMixture(progress,current.stack,trade)),'alchemy-primary'));
      paper.append(actions,node('p','research-note','После анализа образец можно переработать или выбросить из инвентаря.'));
      body.append(list,paper);
    }
  }
  root.append(body);
  if(this.message){const detail=node('p','research-feedback',this.message);detail.setAttribute('role','status');root.append(detail);}
  return root;
 }
 private choice(name:string,icon:string|undefined,subtitle:string,selected:boolean,action:()=>void):HTMLButtonElement{
   const b=pressed(button('',action,'research-choice'),selected);
   if(icon)b.append(sprite(icon));else b.append(glyph('grimoire'));
   const main=node('span','choice-name',name);main.append(node('small','choice-sub',subtitle));b.append(main);return b;
 }
}
