import balance from '../../data/alchemy/reaction.json' with { type: 'json' };
import type { Batch } from './batches.ts';

export interface Charge { batch: Batch; method: Batch['preparation']; at?: number; affinity?: number }
export interface ReactionAction { heat: number; stir: number }
const clamp = (n: number) => Math.min(100, Math.max(0, n));
export const stages = ['Растворение', 'Активация', 'Связывание', 'Стабилизация'];

export function simulate(charges: Charge[], optimal: number, actions: readonly ReactionAction[], instruments = 45) {
  let temperature = 20, stability = 50, potential = 0, purity = 0, saturation = 0;
  let homogeneity = 25, toxicity = 0, stage = 0, progress = 0, heatScore = 0, stirScore = 0;
  let ticks = 0, raw = 0, preparation = 0;
  let loaded=0, sequence=0, componentRarity=0;
  // Charge only the material added by this action. Later additions cannot retroactively
  // change early target temperatures. Equal-time additions retain their recorded order.
  const load=(at:number)=>{
    for (const { batch, method, affinity = 0 } of charges.filter(c=>(c.at ?? 0)===at)) {
      const [release, steadiness, impurity] = balance.methods[method];
      const next = ++loaded, old=next-1;
      componentRarity=(componentRarity*old+({common:0,fine:50,rare:100})[batch.rarity])/next;
      const dried=batch.state==='dried' ? 5 : 0, warped=batch.state==='distorted' ? 12 : 0;
      const magic=clamp(batch.saturation+release+warped-dried);
      const calm=clamp(batch.stability+steadiness+dried-warped);
      const clash=old ? Math.abs(magic-saturation)/8 : 0;
      saturation=(saturation*old+magic)/next;
      purity=(purity*old+clamp(batch.purity-impurity-warped))/next;
      stability=clamp((stability*old+calm)/next-clash+affinity*.18);
      raw=(raw*old+(batch.freshness+batch.purity)/2)/next;
      preparation=(preparation*old+clamp(100-Math.abs(batch.saturation-batch.stability-steadiness+release)/2))/next;
      sequence=(sequence*old+clamp(95-clash*2+(affinity*(stage-1))*.7))/next;
      toxicity=clamp(toxicity+warped*.25+Math.max(0,magic-calm-35)*.12);
    }
  };
  load(0);
  const target = () => clamp(optimal + balance.offsets[Math.min(stage, 3)] + (saturation - stability) * .12);
  for (const [index,action] of actions.entries()) {
    if(stage>=4) break;
    if(index) load(index);
    for (let step = 0; step < 8 && stage < 4; step++) {
      temperature += (action.heat - temperature) * .15;
      const error = Math.abs(target() - temperature);
      const stirring = Math.abs(balance.stir[stage] - action.stir);
      heatScore += clamp(110 - error * 2);
      stirScore += clamp(110 - stirring);
      homogeneity = clamp(homogeneity + (action.stir - 15) * .035);
      potential = clamp(potential + saturation * temperature / 5000);
      toxicity = clamp(toxicity + Math.max(0, temperature - target() - 15) * .08);
      stability = clamp(stability + (25 - stirring) * .03);
      progress += Math.max(0, 11 - error * .35 - stirring * .06);
      ticks++;
      if (progress >= 100) { stage++; progress = 0; }
    }
  }
  if(actions.length && stage<4) load(actions.length);
  const components = [raw, preparation, heatScore / (ticks || 1), .75*stirScore / (ticks || 1)+.25*sequence,
    stability, stage * 25, clamp(instruments)];
  const score = Math.min(stage < 4 ? 25 + stage * 20 : 100, toxicity > 70 ? 39 : 100,
    Math.round(components.reduce((sum, value, i) => sum + value * balance.weights[i], 0)));
  // Only highly skilled, fully equipped brews can cross the final mastery threshold.
  const goal=balance.masterpiece;
  const quality=stage===4 && score>=goal.quality && instruments>=goal.instruments && purity>=goal.purity &&
    stability>=goal.stability && toxicity<=goal.maxToxicity && heatScore/ticks>=goal.heatControl &&
    stirScore/ticks>=goal.stirControl ? 100 : score;
  return { quality, componentRarity, temperature, stage, progress, stability, purity: clamp(purity), toxicity, potential,
    saturation: clamp(saturation), homogeneity, target: target(), elapsed:ticks*.25, critical:toxicity>70, ready:stage===4 && toxicity<=70, warning:"", sediment:0, foam:0, dissolution:stage*25, binding:stage*25 };
}

// Stage 4.2: advances only on a recorded fixed timestep. The UI owns active time;
// no wall clock is consulted, so background suspension never cooks a potion.
export const REACTION_STEP_MS = 250;
export const MAX_REACTION_STEPS = 720;
export type ReactionVersion = 2;
const rateByMethod: Record<Batch['preparation'], [number, number, number]> = {
  whole: [1, 0, 0], sliced: [1.12, -1, 2], ground: [1.40, -8, 8],
  dried: [.78, 16, -5], extract: [1.65, -12, 14],
};
export function simulateContinuous(charges: Charge[], optimal: number, actions: readonly ReactionAction[], instruments=45, modifiers:{moonBase?:boolean;catalyst?:boolean;optimalFor?:(loaded:number)=>number}={}) {
  let temperature=20, stability=50, potential=0, saturation=0, purity=0, raw=0, release=0, preparation=0;
  let homogeneity=35, toxicity=0, sediment=0, foam=0, stage=0, progress=0, ticks=0, loaded=0;
  let dissolution=0, binding=0, heatScore=0, mixScore=0, sequence=0, componentRarity=0, critical=false;
  const difficulty=()=>1+Math.max(0,loaded-2)*.24;
  const target=()=>clamp((modifiers.optimalFor?.(loaded)??optimal) + balance.offsets[Math.min(stage,3)]*.65+(saturation-stability)*.1);
  const load=(at:number)=>{
    for (const {batch,method,affinity=0} of charges.filter(c=>(c.at??0)===at)){
      const [speed,steady,power]=rateByMethod[method], old=loaded++;
      const warped=batch.state==='distorted'?12:0, dry=batch.state==='dried'?6:0;
      const mag=clamp(batch.saturation+power+warped-dry-(modifiers.catalyst?7:0));
      const calm=clamp(batch.stability+steady+dry-warped+affinity*.2+(modifiers.moonBase?8:0)+(modifiers.catalyst?12:0));
      const clash=old?Math.abs(saturation-mag)*.12:0;
      const blend=(before:number,current:number)=>(before*old+current)/loaded;
      saturation=blend(saturation,mag); stability=clamp(blend(stability,calm)-clash);
      purity=blend(purity,clamp(batch.purity+ (method==='extract'?7:0)-warped-(modifiers.catalyst?8:0)));
      raw=blend(raw,(batch.purity+batch.freshness)/2);
      release=blend(release,speed*(.85+batch.freshness/300)*(modifiers.moonBase?.82:1));
      preparation=blend(preparation,clamp(78+steady*.3+Math.min(12,batch.stability/7)-Math.max(0,mag-calm)*.25));
      sequence=blend(sequence,clamp(92-clash*2-(stage>=2?17:0)+affinity*(stage===1?.4:.1)));
      componentRarity=blend(componentRarity,({common:0,fine:50,rare:100})[batch.rarity]);
      toxicity=clamp(toxicity+warped*.35+Math.max(0,mag-calm-35)*.12);
      if(old){dissolution*=old/loaded;binding*=old/loaded;homogeneity=clamp(homogeneity-9); }
    }
  };
  load(0);
  for(const [index,action] of actions.slice(0,MAX_REACTION_STEPS).entries()){
    if(stage>=4 || critical)break;
    if(index)load(index);
    if(!loaded)continue;
    const stirring=clamp(action.stir)/100;
    const fire=clamp(action.heat)/100;
    // 0 fire approaches room temperature, never instant cooling.
    temperature+=(20+80*fire-temperature)*.075;
    const error=Math.abs(target()-temperature), overheated=Math.max(0,temperature-target()-18);
    const heatFactor=Math.max(.24,1-error/66);
    // Agitation is useful during dissolution/binding, less in activation, harmful when resting.
    const wanted=[.65,.25,.65,0][stage];
    const agitationPenalty=Math.abs(stirring-wanted);
    const agitation=stage<=2?stirring:0;
    dissolution=clamp(dissolution+(.4+agitation*1.35)*heatFactor*release*3.1/difficulty());
    homogeneity=clamp(homogeneity+(stirring*.95-.17-sediment*.002)*(stage===3?.4:1));
    sediment=clamp(sediment+((1-stirring)*(.18+(100-dissolution)*.005)-stirring*.95)*(stage===3?.18:1));
    foam=clamp(foam+Math.max(0,stirring-(stage===3?.05:.70))*(stage===3?2.1:1.2)-.35);
    potential=clamp(potential+(saturation/100)*heatFactor*1.7*release);
    binding=clamp(binding+Math.max(.18,(.45+homogeneity/100)*heatFactor)*1.8/difficulty());
    stability=clamp(stability+.10+(stage===3 && stirring<.15?.48:0)-overheated*.023-foam*.007);
    toxicity=clamp(toxicity+overheated*(modifiers.catalyst?.045:.07)+foam*.005+Math.max(0,saturation-stability-40)*.014-
      (overheated===0 && foam<20?.10:0));
    purity=clamp(purity-overheated*.007-foam*.0008);
    heatScore+=clamp(105-error*1.25);
    mixScore+=clamp(105-agitationPenalty*65-sediment*.12);
    ticks++;
    const pace = [
      (.70+stirring*.7)*heatFactor*release,
      (.55+potential/90)*heatFactor,
      (.60+homogeneity/120)*heatFactor,
      (.76+stability/140)*(1-stirring*.48)*heatFactor,
    ][stage];
    progress=clamp(progress+pace*3.7/difficulty()*(modifiers.moonBase?.92:1));
    const condition=[dissolution>=45, potential>=15, binding>=35, stability>=25 && dissolution>=45 && loaded>=2][stage];
    // Quality may suffer, but a poor (non-critical) mixture cannot softlock indefinitely.
    if(progress>=100 && condition && (stage!==3 || loaded===charges.length)){
      stage++;progress=0;
    }
    critical=toxicity>=78 || stability<=5;
  }
  if(!critical && stage<4 && actions.length)load(actions.length);
  const heat=heatScore/(ticks||1), mix=mixScore/(ticks||1);
  const completion=(stage*25+progress/4);
  const quality0=clamp(raw*.20+preparation*.10+heat*.14+mix*.13+sequence*.08+
    stability*.16+completion*.12+clamp(instruments)*.07 - toxicity*.28 - sediment*.15);
  const perfect=stage===4 && quality0>=85 && instruments>=90 && purity>=85 && stability>=90 && toxicity<=3 && heat>=85 && mix>=90;
  const quality=critical?Math.min(19,Math.round(quality0)):Math.max(20,perfect?100:Math.min(stage===4?99:59,Math.round(quality0)));
  const ready=stage===4 && !critical;
  const warning=!critical && !ready && ticks>=MAX_REACTION_STEPS?'Настой долго не стабилизируется. Можно разлить слабое зелье.':critical?'Реакция сорвалась. Осталась нестабильная смесь.':
    ready?'Настой готов. Разлейте по флаконам.':toxicity>32?'Чёрный дым: убавьте огонь.':foam>28?'Пена: остановите перемешивание.':
    temperature>target()+16?'Бурное кипение: убавьте огонь.':sediment>23?'Осадок: перемешайте настой.':
    stage===3 && (actions.at(-1)?.stir??0)>0?'Оставьте настой отстояться.':
    temperature<target()-14?'Усильте огонь: настой остывает.':dissolution<35?'Перемешивание ускорит растворение.':'Ровное свечение: реакция устойчива.';
  return {quality,componentRarity,temperature,stage,progress,stability,purity,toxicity,potential,saturation,homogeneity,target:target(),
    elapsed:ticks*REACTION_STEP_MS/1000,critical,ready,warning,sediment,foam,dissolution,binding};
}
