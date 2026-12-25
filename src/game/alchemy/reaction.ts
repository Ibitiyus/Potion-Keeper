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
    saturation: clamp(saturation), homogeneity, target: target() };
}
