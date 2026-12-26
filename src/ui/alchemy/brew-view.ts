import { MAX_REACTION_STEPS, stages, type ReactionAction } from '../../game/alchemy/reaction.ts';
import { sameBatch, type Batch } from '../../game/alchemy/batches.ts';
import { previewReaction, resolveBrew, qualityLabel } from '../../game/alchemy/brewing.ts';
import type { AlchemyProgress, BrewInput } from '../../game/alchemy/brewing.ts';
import { effectById, itemById, recipeById, recipes, type Recipe } from '../../game/alchemy/catalog.ts';
import { countItem, type Stack } from '../../game/alchemy/inventory.ts';
import type { Portion } from '../../game/alchemy/workbench.ts';
import { progressionView } from '../../game/alchemy/progression.ts';
import { compositionHint, knownProperties } from '../../game/alchemy/research.ts';
import { marketValue, type TradeState } from '../../game/systems/trade.ts';
import { button, describe, node, sprite, iconButton, glyph, pressed } from './elements.ts';
import { BrewClock } from './brew-clock.ts';
import { artSize, paintBrew, type BrewArtState } from './brew-stage42-art.ts';
import './brew-stage42.css';

type Method=Batch['preparation'];
type Reaction=ReturnType<typeof previewReaction>;
type Chosen=Portion & { at:number };
const label:Record<Method,string>={whole:'Целиком',ground:'Измельчить',sliced:'Нарезать',dried:'Высушить',extract:'Экстракт'};
const methodHint:Record<Method,string>={whole:'Растворяется медленно, зато реакция предсказуема.',ground:'Раскрывает свойства быстрее; настой сложнее удержать.',sliced:'Свойства высвобождаются умеренно; сохранено для старых рецептов.',dried:'Спокойнее и устойчивее; часть силы ослабевает.',extract:'Концентрирует свойства; требует внимательного контроля.'};
const stageHint=['Компоненты отдают настою свои свойства.','Магия начинает действовать: держите мягкое тепло.','Свойства соединяются. Мешалка помогает связать настой.','Остановите мешалку и дайте настою успокоиться.'];
const heatModes=[{value:0,name:'Погасить',className:'off'},{value:35,name:'Слабый',className:'low'},{value:65,name:'Умеренный',className:'medium'},{value:100,name:'Сильный',className:'high'}] as const;
const containerName={bag:'Сумка',chest:'Сундук'};
const rarityLabel={common:'Обычная',fine:'Отборная',rare:'Редкая'};
const qualityText=(q:number)=>qualityLabel(q);
const sourceKey=(p:Portion)=>`${p.source}:${p.slot}`;
const copyPortion=(p:Portion):Portion=>({...p,...(p.batch?{batch:{...p.batch}}:{})});
const elementText=(n:HTMLElement,s:string)=>{if(n.textContent!==s)n.textContent=s;};

export interface BrewOptions {
  trade?: TradeState;
  onRecipe?: (id?:string)=>void;
  onReturn?: ()=>void;
  onTutorialSkip?:()=>void;
  onTutorialReplay?:()=>void;
  resultDiscovered?:boolean;
}
interface ActiveView {
  root:HTMLElement; canvas:HTMLCanvasElement; progress:AlchemyProgress; improved:boolean;
  equipment:readonly string[]; update:(r:Reaction)=>void; reaction:Reaction;
}
export function availablePortions(progress:AlchemyProgress,id?:string,kind:'ingredient'|'base'='ingredient'):Portion[] {
  const result:Portion[]=[];
  for(const source of ['bag','chest'] as const)progress[source].forEach((stack,slot)=>{
    if(!stack||itemById.get(stack.id)?.category!==kind||(id&&stack.id!==id))return;
    result.push({source,slot,id:stack.id,method:'whole',...(stack.batch?{batch:{...stack.batch}}:{})});
  });
  return result;
}
export function portionsValid(progress:AlchemyProgress,portions:readonly Portion[]):boolean {
  const used=new Map<string,number>();
  for(const portion of portions){
    const stack=progress[portion.source]?.[portion.slot],key=sourceKey(portion),count=(used.get(key)??0)+1;
    if(!stack||stack.id!==portion.id||stack.quantity<count||!sameBatch(stack.batch,portion.batch))return false;
    used.set(key,count);
  }
  return true;
}

export class BrewView {
  private base?:Portion;
  private baseRecipe?:string;
  private prefill?:Recipe;
  private portions:Chosen[]=[];
  private heat:number=35;
  private stirring=false;
  private method:Method='whole';
  private catalyst=false;
  private actions:ReactionAction[]=[];
  private started=false;
  private running=false;
  private committing=false;
  private openDetails=false;
  private confirmAction:''|'early'|'discard'='';
  private clock=new BrewClock();
  private view?:ActiveView;
  private raf?:number;
  private visualTime=0;
  private lastFrame?:number;
  private lastPaint=0;
  private lastAddition?:{id:string;method:Method;at:number};
  private availabilityNote='';
  analysis:string[]=[];
  result?:Stack;
  resultDiscovered=false;
  outcomeNote?:string;

  constructor(){
    if(typeof window!=='undefined'){
      window.addEventListener('blur',()=>this.pause());
      document.addEventListener('visibilitychange',()=>{if(document.hidden)this.pause();});
      window.addEventListener('pagehide',()=>this.pause());
    }
  }
  hasDraft():boolean { return this.started||Boolean(this.result)||this.portions.length>0||Boolean(this.prefill); }
  reset(recipe?:Recipe):void {
    this.pause();if(this.raf!==undefined)cancelAnimationFrame(this.raf);this.raf=undefined;this.view=undefined;
    this.base=undefined;this.baseRecipe=recipe?.id;this.prefill=recipe;this.portions=[];this.actions=[];
    this.heat=35;this.stirring=false;this.method='whole';this.catalyst=false;this.started=false;this.committing=false;
    this.analysis=[];this.result=undefined;this.resultDiscovered=false;this.outcomeNote=undefined;this.availabilityNote='';
    this.confirmAction='';this.openDetails=false;this.visualTime=0;this.lastFrame=undefined;this.lastPaint=0;this.lastAddition=undefined;
  }
  pause():void {
    this.running=false;this.clock.pause();this.lastFrame=undefined;
    if(this.raf!==undefined){cancelAnimationFrame(this.raf);this.raf=undefined;}
    if(this.view){this.view.update(this.view.reaction);this.draw(this.view);}
  }
  /** Explicit resume only; returning from a background tab never resumes by itself. */
  resume():void {
    if(!this.started||this.committing||!this.view||this.view.reaction.ready||this.view.reaction.critical||!this.valid(this.view.progress))return;
    this.confirmAction='';this.running=true;this.clock.resume();this.lastFrame=undefined;this.view.update(this.view.reaction);this.schedule();
  }
  private input():BrewInput {
    const selected=[...(this.base?[this.base]:[]),...this.portions];
    const input:BrewInput={simulationVersion:2,base:this.base?.id??'',ingredients:this.portions.map(p=>p.id),
      ...(this.baseRecipe?{baseRecipe:this.baseRecipe}:{}),method:this.method,steps:this.portions.map(p=>({method:p.method,at:p.at})),
      temperature:this.heat,mixing:this.stirring?65:0,actions:this.actions.map(a=>({...a}))};
    if(this.base){input.sources=selected.map(p=>({container:p.source,slot:p.slot}));input.portions=selected.map(copyPortion);}
    if(this.catalyst)Object.assign(input,{catalyst:true});
    return input;
  }
  private valid(progress:AlchemyProgress):boolean {
    return Boolean(this.base)&&this.portions.length>=2&&portionsValid(progress,[this.base!,...this.portions])&&(!this.catalyst||this.catalystCount(progress)>0);
  }
  private remaining(progress:AlchemyProgress,portion:Portion):number {
    const stack=progress[portion.source]?.[portion.slot];
    return Math.max(0,(stack?.id===portion.id?stack.quantity:0)-this.portions.filter(p=>sourceKey(p)===sourceKey(portion)).length);
  }
  private catalystCount(progress:AlchemyProgress):number{return countItem(progress.bag,'residue-catalyst')+countItem(progress.chest,'residue-catalyst');}
  private chooseDefault(progress:AlchemyProgress,unlocked:ReturnType<typeof progressionView>):void {
    if(this.started)return;
    if(this.base&&!portionsValid(progress,[this.base]))this.base=undefined;
    if(this.base&&!unlocked.bases.includes(this.base.id))this.base=undefined;
    if(!this.base&&unlocked.bases.length===1){const p=availablePortions(progress,unlocked.bases[0],'base')[0];if(p)this.base=p;}
    if(this.prefill){
      const recipe=this.prefill;this.prefill=undefined;this.base=availablePortions(progress,recipe.base,'base')[0]??this.base;
      this.portions=[];const missing:string[]=[];
      for(const id of recipe.ingredients.slice(0,unlocked.maxIngredients)){
        const choice=availablePortions(progress,id).find(p=>this.remaining(progress,p)>0);
        if(choice)this.portions.push({...choice,at:0,method:'whole'});else missing.push(itemById.get(id)?.name??id);
      }
      this.availabilityNote=missing.length?`Не хватает: ${missing.join(', ')}. Можно дополнить состав.`:'';
    }
  }
  private draw(v:ActiveView):void {
    const ctx=v.canvas.getContext('2d');if(!ctx)return;
    const art:BrewArtState={base:Boolean(this.base),ingredients:this.portions,phase:this.started?'brew':'prep',reaction:v.reaction,
      heat:this.heat,stir:this.stirring,paused:!this.running,time:this.visualTime,
      ...(this.lastAddition?{added:{...this.lastAddition,age:this.visualTime-this.lastAddition.at}}:{}),pouring:this.committing};
    paintBrew(ctx,art);
  }
  private schedule():void { if(this.raf===undefined&&this.running)this.raf=requestAnimationFrame(this.frame); }
  private readonly frame=(now:number):void=>{
    this.raf=undefined;const v=this.view;
    if(!v||!v.root.isConnected||document.hidden){this.pause();return;}
    if(!this.running)return;
    if(this.lastFrame!==undefined)this.visualTime+=Math.max(0,Math.min(.1,(now-this.lastFrame)/1000));
    this.lastFrame=now;
    if(!this.valid(v.progress)){this.availabilityNote='Выбранная партия переместилась или закончилась. Состав не списан — проверьте запасы.';this.pause();return;}
    const elapsed=this.clock.advance(now);
    if(elapsed<0){this.pause();return;}
    for(let i=0;i<elapsed&&!v.reaction.ready&&!v.reaction.critical&&this.actions.length<MAX_REACTION_STEPS;i++){
      this.actions.push({heat:this.heat,stir:this.stirring?65:0});
      v.reaction=previewReaction(v.progress,this.input(),v.improved,v.equipment);
    }
    if(elapsed){v.update(v.reaction);if(v.reaction.ready||v.reaction.critical||this.actions.length>=MAX_REACTION_STEPS){this.pause();return;}}
    if(now-this.lastPaint>=32){this.draw(v);this.lastPaint=now;}
    this.schedule();
  };
  private canvas():HTMLCanvasElement {
    const canvas=node('canvas','brew42-canvas');canvas.width=artSize.width;canvas.height=artSize.height;
    canvas.setAttribute('aria-label','Пиксельный котёл на рабочем столе');canvas.setAttribute('role','img');return canvas;
  }
  private makeMethod(methods:readonly Method[],current:Method,apply:(method:Method)=>void,description=true):HTMLElement {
    const wrap=node('div','brew42-method');
    if(methods.length===1){wrap.append(node('p','brew42-tool-name','Целиком'),node('p','brew42-small',methodHint.whole));return wrap;}
    const select=node('select');select.setAttribute('aria-label','Способ обработки компонента');
    for(const m of methods)if(m!=='sliced'||current==='sliced')select.add(new Option(label[m],m));
    select.value=current;select.addEventListener('change',()=>apply(select.value as Method));wrap.append(select);
    if(description)wrap.append(node('p','brew42-small',methodHint[current]??''));return wrap;
  }
  private ingredientList(progress:AlchemyProgress,unlocked:ReturnType<typeof progressionView>,redraw:()=>void,terminal=false):HTMLElement {
    const list=node('div','brew42-supplies');
    for(const p of availablePortions(progress)){
      const item=itemById.get(p.id)!,remaining=this.remaining(progress,p);
      const choose=button('',()=>{
        if(terminal||this.portions.length>=unlocked.maxIngredients||this.remaining(progress,p)<=0)return;
        if(this.started&&!unlocked.tools.includes('sequence'))return;
        if(!portionsValid(progress,[...(this.base?[this.base]:[]),...this.portions,p]))return;
        this.portions.push({...p,method:this.method,at:this.actions.length});
        this.lastAddition={id:p.id,method:this.method,at:this.visualTime};this.availabilityNote='';redraw();
      },'brew42-ingredient');
      const img=node('span','brew42-item-socket');img.append(sprite(item.icon));
      const names=node('span','brew42-item-copy');names.append(node('strong','',item.name),node('small','',`${containerName[p.source]}${p.batch&&p.batch.rarity!=='common'?' · '+rarityLabel[p.batch.rarity]:''}`));
      if(!this.started){const known=knownProperties(progress,p.id).map(id=>effectById.get(id)?.name??id);if(known.length)names.append(node('small','brew42-prop',known.join(' · ')));}
      choose.append(img,names,node('b','brew42-qty',String(remaining)));
      choose.disabled=terminal||remaining<=0||this.portions.length>=unlocked.maxIngredients||this.started&&!unlocked.tools.includes('sequence');
      choose.setAttribute('aria-label',`Добавить ${item.name}, ${containerName[p.source]}, доступно ${remaining}`);
      list.append(choose);
    }
    if(!list.childElementCount)list.append(node('p','brew42-small','В сумке и сундуке нет ингредиентов. Пополните запасы у Агаты.'));
    return list;
  }
  private selection(unlocked:ReturnType<typeof progressionView>,redraw:()=>void):HTMLElement {
    const area=node('section','brew42-selection');area.append(node('h3','brew42-pixel',`Состав ${this.portions.length}/${unlocked.maxIngredients}`));
    if(this.base){const row=node('div','brew42-base-chip');row.append(sprite(itemById.get(this.base.id)!.icon),node('span','',`${itemById.get(this.base.id)!.name} · ${containerName[this.base.source]}`));area.append(row);}
    for(const [index,p] of this.portions.entries()){
      const item=itemById.get(p.id)!;const card=node('div','brew42-chosen');card.append(sprite(item.icon));
      const txt=node('div','brew42-chosen-copy');txt.append(node('strong','',item.name),node('small','',`${label[p.method]} · ${containerName[p.source]}`));card.append(txt);
      if(!this.started){const remove=button('−',()=>{this.portions.splice(index,1);redraw();},'brew42-remove');remove.setAttribute('aria-label',`Убрать ${item.name}`);card.append(remove);
        if(unlocked.methods.length>1){const sel=node('select','brew42-portion-method');sel.setAttribute('aria-label',`Обработка: ${item.name}`);for(const m of unlocked.methods)if(m!=='sliced'||p.method==='sliced')sel.add(new Option(label[m],m));sel.value=p.method;sel.onchange=()=>{p.method=sel.value as Method;redraw();};card.append(sel);}}
      area.append(card);
    }
    if(!this.portions.length)area.append(node('p','brew42-small','Выберите два компонента из запасов.'));
    return area;
  }
  private basePicker(progress:AlchemyProgress,unlocked:ReturnType<typeof progressionView>,redraw:()=>void):HTMLElement {
    const field=node('label','brew42-field');field.append(node('span','','Основа настойки'));
    const select=node('select');select.setAttribute('aria-label','Жидкая основа');select.add(new Option('Выберите основу',''));
    const entries=availablePortions(progress,undefined,'base').filter(p=>unlocked.bases.includes(p.id));
    for(const [index,p] of entries.entries()){const stack=progress[p.source][p.slot]!;select.add(new Option(`${itemById.get(p.id)?.name} · ${containerName[p.source]} · ${stack.quantity}`,String(index)));}
    const selected=this.base?entries.findIndex(p=>sourceKey(p)===sourceKey(this.base!)):-1;select.value=selected>=0?String(selected):'';
    select.onchange=()=>{this.base=select.value===''?undefined:entries[Number(select.value)];redraw();};
    field.append(select);return field;
  }
  private tutorial(progress:AlchemyProgress,opts:BrewOptions,redraw:()=>void):HTMLElement|undefined {
    const p=progressionView(progress,opts.trade),first=!progress.discovered.includes('healing')&&!p.tutorial.skipped&&!p.tutorial.completed;
    if(!first)return;
    const paper=node('aside','brew42-agata');paper.append(node('b','','Агата · первая варка'),node('p','','Вода, серебролист и янтарная смола. Начните со слабого огня и мешайте, пока травы растворяются.'));
    const row=node('div','brew42-tutorial-actions');const yes=button('Подготовить состав',()=>{this.prefill=recipeById.get('healing');redraw();},'alchemy-primary');row.append(yes);
    if(opts.onTutorialSkip)row.append(button('Пропустить',opts.onTutorialSkip,'brew42-subtle'));paper.append(row);return paper;
  }
  render(progress:AlchemyProgress,redraw:()=>void,brew:(input:BrewInput)=>void,improved=false,equipment:readonly string[]=[],opts:BrewOptions={}):HTMLElement {
    // Re-render after a failed commit should reopen the exact pending brew, never consume again by itself.
    if(this.committing)this.committing=false;
    if(this.result)return this.renderResult(progress,redraw,opts,equipment);
    const unlocked=progressionView(progress,opts.trade);
    if(!unlocked.methods.includes(this.method))this.method='whole';
    this.chooseDefault(progress,unlocked);
    const reaction=previewReaction(progress,this.input(),improved,equipment);
    const root=node('div',`brew42 ${this.started?'brew42-active':'brew42-prep'}`),canvas=this.canvas();
    let update:(r:Reaction)=>void=()=>{};
    if(this.started){
      const side=node('section','brew42-brew-side');side.append(this.selection(unlocked,redraw));
      if(unlocked.tools.includes('sequence')&&!reaction.ready&&!reaction.critical){
        const title=node('h3','brew42-pixel','Добавить');side.append(title,this.makeMethod(unlocked.methods,this.method,m=>{this.method=m;redraw();}),this.ingredientList(progress,unlocked,redraw,reaction.ready||reaction.critical));
      }
      const scene=node('section','brew42-scene');const imageFrame=node('div','brew42-image-frame');imageFrame.append(canvas);scene.append(imageFrame);
      const status=node('div','brew42-live');const stageLine=node('div','brew42-stage-line'),heading=node('strong'),stageNo=node('span','brew42-small');stageLine.append(heading,stageNo);
      const meter=node('div','brew42-stages');const bars=stages.map((s,i)=>{const span=node('i');span.title=s;span.dataset.stage=String(i);meter.append(span);return span;});meter.setAttribute('role','meter');meter.setAttribute('aria-valuemin','0');meter.setAttribute('aria-valuemax','100');meter.setAttribute('aria-label','Прогресс реакции');
      const signal=node('p','brew42-signal');signal.setAttribute('role','status');signal.setAttribute('aria-live','polite');
      status.append(stageLine,meter,signal);scene.append(status);
      const controls=node('section','brew42-controls');controls.append(node('h3','brew42-pixel','Огонь'));
      const grid=node('div','brew42-heat-grid');const heatButtons=heatModes.map(mode=>{const el=pressed(button(mode.name,()=>{this.heat=mode.value;update(reactionNow());},`brew42-fire-${mode.className}`),this.heat===mode.value);el.prepend(glyph('heat'));grid.append(el);return el;});controls.append(grid);
      const stir=pressed(iconButton('stir','Мешалка: выкл.',()=>{this.stirring=!this.stirring;update(reactionNow());},'brew42-toggle'),this.stirring);
      const stirTip=node('p','brew42-small brew42-stir-tip','Мешалка растворяет компоненты, но мешает отстаиванию.');controls.append(stir,stirTip);
      const resume=button('Продолжить',()=>{this.running?this.pause():this.resume();},'brew42-resume');controls.append(resume);
      const finish=iconButton('vial','Разлить зелье',()=>{
        const r=reactionNow();if(!this.valid(progress)||this.committing)return;
        if(!r.ready&&!r.critical){if(r.elapsed<8)return;this.confirmAction='early';this.pause();redraw();return;}
        this.submit(progress,brew);
      },'alchemy-primary brew42-pour');controls.append(finish);
      const details=node('details','brew42-detail');details.open=this.openDetails;details.addEventListener('toggle',()=>{this.openDetails=details.open;});const data=node('p','brew42-small');details.append(node('summary','','Наблюдения'),data);controls.append(details);
      const cancel=button('Сбросить состав',()=>{this.confirmAction='discard';this.pause();redraw();},'brew42-subtle');controls.append(cancel);
      const caution=node('section','brew42-confirm');caution.hidden=!this.confirmAction;
      if(this.confirmAction){const early=this.confirmAction==='early';caution.append(node('strong','',early?'Реакция ещё не закончилась':'Начать заново?'),node('p','',early?'Ранний розлив снизит качество; неизвестный состав может дать нестабильную смесь.':'Ничего ещё не списано: ингредиенты останутся в сумке и сундуке.'));
        caution.append(button('Отмена',()=>{this.confirmAction='';redraw();}),button(early?'Разлить раньше':'Сбросить',()=>{this.confirmAction='';if(early)this.submit(progress,brew);else{this.reset();redraw();}},'alchemy-primary'));}
      controls.append(caution);root.append(side,scene,controls);
      const reactionNow=()=>this.view?.reaction??reaction;
      update=(r:Reaction)=>{
        const terminal=r.ready||r.critical,canBrew=this.valid(progress),blocked=!canBrew||this.committing||Boolean(this.confirmAction);
        for(const [i,b] of heatButtons.entries()){pressed(b,this.heat===heatModes[i].value);b.disabled=terminal||blocked;}
        pressed(stir,this.stirring);elementText(stir,this.stirring?'Мешалка: вкл.':'Мешалка: выкл.');if(!stir.querySelector('svg'))stir.prepend(glyph('stir'));stir.disabled=terminal||blocked;
        const message=!canBrew?this.availabilityNote||'Проверьте выбранные партии в сумке и сундуке.':r.critical?'Реакция сорвалась. Осталась нестабильная смесь.':r.ready?'Реакция завершилась. Разлейте настой.':!this.running?'Пауза · настой не портится.':r.warning||stageHint[r.stage]||'Следите за настоем.';
        elementText(signal,message);signal.dataset.signal=r.critical?'critical':r.ready?'ready':!this.running?'paused':r.toxicity>32||r.foam>28||r.temperature>r.target+16?'warning':'steady';
        elementText(heading,r.ready?'Настой готов':r.critical?'Реакция сорвана':stages[r.stage]??'Стабилизация');elementText(stageNo,`${Math.min(4,r.stage+1)}/4 · ${Math.floor(r.elapsed)} с`);
        for(const [i,bar] of bars.entries()){const n=i<r.stage?100:i===r.stage?r.progress:0;bar.style.setProperty('--stage-progress',`${Math.round(n)}%`);bar.dataset.active=String(i===r.stage&&!terminal);}
        meter.setAttribute('aria-valuenow',String(Math.round(Math.min(100,r.stage*25+r.progress/4))));
        elementText(resume,this.running?'Пауза':'Продолжить');resume.disabled=terminal||blocked;resume.hidden=terminal;
        finish.disabled=blocked||(!terminal&&r.elapsed<8);elementText(finish,r.critical?'Переработать смесь':r.ready?'Разлить настой':'Разлить раньше…');if(!finish.querySelector('svg'))finish.prepend(glyph('vial'));
        finish.classList.toggle('brew42-secondary-pour',!terminal);finish.classList.toggle('brew42-ready',r.ready);
        const observation=[`Температура: ${r.temperature<37?'прохладная':r.temperature<68?'тёплая':'горячая'}`,`Осадок: ${r.sediment>=23?'заметный':'мало'}`,`Пена: ${r.foam>=28?'много':'мало'}`];
        if(equipment.includes('thermometer'))observation.push(`Термометр: ${Math.round(r.temperature)}°`);
        if(equipment.includes('analyzer'))observation.push(`Стабильность ${Math.round(r.stability)} · чистота ${Math.round(r.purity)} · однородность ${Math.round(r.homogeneity)} · примеси ${Math.round(r.toxicity)}`);
        elementText(data,observation.join(' · '));
        elementText(stirTip,r.stage===3?'Для стабилизации выключите мешалку.':'Мешалка помогает растворению и связыванию.');
        root.dataset.terminal=terminal?'true':'false';root.dataset.running=String(this.running);cancel.disabled=this.committing;
        if(!this.running&&this.view?.root===root)this.draw(this.view);
      };
    }else{
      const shelf=node('section','brew42-prep-shelf');shelf.append(node('h3','brew42-pixel','Запасы'),node('p','brew42-small','Можно брать прямо из сундука и сумки.'));
      shelf.append(this.basePicker(progress,unlocked,redraw));if(unlocked.methods.length>1){const method=node('div','brew42-next-method');method.append(node('b','','Обработка следующего компонента'),this.makeMethod(unlocked.methods,this.method,m=>{this.method=m;redraw();}));shelf.append(method);}
      shelf.append(this.ingredientList(progress,unlocked,redraw));
      const board=node('section','brew42-prep-board');const header=node('div','brew42-prep-heading');header.append(node('h3','brew42-pixel','Подготовка'),node('span','brew42-small',unlocked.stageLabel));board.append(header);
      const table=node('div','brew42-prep-table');const still=node('div','brew42-still');still.append(canvas,node('p','brew42-small','Ступка, основа и котёл. Запасы списываются только при завершении варки.'));
      const selection=this.selection(unlocked,redraw);table.append(still,selection);board.append(table);
      const advice=node('div','brew42-advice');const tutorial=this.tutorial(progress,opts,redraw);if(tutorial)advice.append(tutorial);
      else if(this.portions.length)advice.append(node('p','',compositionHint(progress,this.portions.map(p=>p.id)).slice(0,2).join(' ')));
      if(this.availabilityNote)advice.append(node('p','brew42-message',this.availabilityNote));
      const recipe=this.base?resolveBrew(progress,this.input()):undefined;if(recipe&&progress.discovered.includes(recipe.id))advice.append(node('p','brew42-known',`Известный рецепт · ${itemById.get(recipe.product)?.name??recipe.product}`));
      if(unlocked.tools.includes('catalyst')&&this.catalystCount(progress)>0){const toggle=pressed(button(this.catalyst?'Катализатор добавлен':'Добавить катализатор',()=>{this.catalyst=!this.catalyst;redraw();},'brew42-subtle'),this.catalyst);advice.append(toggle,node('p','brew42-small','Один катализатор помогает стабилизации.'))}
      if(!tutorial&&unlocked.tutorial.skipped&&opts.onTutorialReplay)advice.append(button('Повторить обучение',opts.onTutorialReplay,'brew42-subtle'));
      board.append(advice);
      const dock=node('div','brew42-dock');const reset=button('Очистить',()=>{this.portions=[];this.baseRecipe=undefined;this.availabilityNote='';redraw();},'brew42-subtle');reset.disabled=!this.portions.length;
      const start=iconButton('cauldron','Начать варку',()=>{if(!this.valid(progress))return;this.started=true;this.running=true;this.clock.resume();this.lastFrame=undefined;redraw();},'alchemy-primary');start.setAttribute('aria-label','Начать варку');start.disabled=!this.valid(progress)||this.portions.length>unlocked.maxIngredients;
      dock.append(reset,start);board.append(dock);root.append(shelf,board);
    }
    this.view={root,canvas,progress,improved,equipment,update,reaction};update(reaction);this.draw(this.view);
    if(this.running)this.schedule();return root;
  }
  private submit(progress:AlchemyProgress,brew:(input:BrewInput)=>void):void {
    if(this.committing||!this.valid(progress))return;
    this.pause();this.committing=true;if(this.view){this.view.update(this.view.reaction);this.draw(this.view);}brew(this.input());
  }
  private renderResult(progress:AlchemyProgress,redraw:()=>void,opts:BrewOptions,equipment:readonly string[]):HTMLElement {
    this.pause();this.view=undefined;
    const result=this.result!,item=itemById.get(result.id)!,potion=result.potion!,quality=potion.quality,recipe=recipes.find(r=>r.product===result.id);
    const receipt=node('section','brew42-receipt');const left=node('div','brew42-result-pedestal');left.append(node('p','brew42-pixel brew42-result-kicker',result.id==='unstable-mixture'?'ЭКСПЕРИМЕНТ ЗАВЕРШЁН':'НАСТОЙ ГОТОВ'));
    const art=node('div','brew42-bottled');art.append(sprite(item.icon));left.append(art,node('h2','',item.name));
    left.append(node('strong','brew42-quality-label',`${qualityText(quality)} качество`));const mark=node('div','brew42-quality');mark.dataset.quality=quality>=70?'high':quality>=40?'medium':'low';mark.append(node('strong','',String(quality)),node('span','','/100'));left.append(mark);
    const right=node('section','brew42-result-notes');right.append(node('h3','brew42-pixel','Результат'));
    if(result.id==='unstable-mixture')right.append(node('p','',this.outcomeNote||'Неудачный эксперимент. Смесь не считается готовым зельем.'));else{
      const effect=effectById.get(potion.effect.id);right.append(node('p','',`${effect?.name??'Основное действие'} · сила ${potion.effect.power} · ${potion.effect.seconds} с`));const value=node('p','brew42-market');value.append(glyph('coin'),document.createTextNode(`Рыночная стоимость · ${marketValue(result)} зол.`));right.append(value);
    }
    if(this.resultDiscovered||opts.resultDiscovered)right.append(node('p','brew42-known','Новый рецепт записан в гримуар!'));
    const significant=this.analysis.filter(x=>!/все четыре стадии|мастерство:/iu.test(x)).slice(0,3);
    for(const line of significant)right.append(node('p','brew42-result-line',line));
    if(!significant.length)right.append(node('p','brew42-result-line',quality>=70?'Настой удался.':'Зелье готово; качество можно улучшить управлением реакцией.'));
    right.append(node('p','brew42-small',`Следующая цель: ${progressionView(progress,opts.trade).goal.title}`));
    const details=node('details','brew42-result-detail');details.append(node('summary','','Подробные свойства'),describe(result,equipment.includes('analyzer')));right.append(details);
    const actions=node('div','brew42-result-actions');actions.append(iconButton('cauldron','Приготовить ещё',()=>{this.reset(recipe);redraw();},'alchemy-primary'));
    if(opts.onRecipe&&recipe&&progress.discovered.includes(recipe.id))actions.append(iconButton('grimoire','Открыть рецепт',()=>opts.onRecipe?.(recipe.id)));
    if(opts.onReturn)actions.append(button('В лавку',opts.onReturn));receipt.append(left,right,actions);return receipt;
  }
}
