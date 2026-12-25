import balance from '../../data/alchemy/reaction.json' with { type: 'json' };
import type { Batch } from './batches.ts';

export interface Charge { batch: Batch; method: Batch['preparation'] }
export interface ReactionAction { heat: number; stir: number }
const clamp = (n: number) => Math.min(100, Math.max(0, n));
export const stages = ['Растворение', 'Активация', 'Связывание', 'Стабилизация'];

export function simulate(charges: Charge[], optimal: number, actions: readonly ReactionAction[]) {
  let temperature = 20, stability = 50, potential = 0, purity = 0, saturation = 0;
  let homogeneity = 25, toxicity = 0, stage = 0, progress = 0, heatScore = 0, stirScore = 0;
  let ticks = 0, raw = 0, preparation = 0;
  for (const { batch, method } of charges) {
    const [release, steadiness, impurity] = balance.methods[method];
    saturation += (batch.saturation + release) / charges.length;
    purity += (batch.purity - impurity) / charges.length;
    stability += (batch.stability - 50 + steadiness) / charges.length;
    raw += (batch.freshness + batch.purity) / (2 * charges.length);
    preparation += clamp(100 - Math.abs(batch.saturation - batch.stability - steadiness + release) / 2) / charges.length;
  }
  const target = () => clamp(optimal + balance.offsets[Math.min(stage, 3)] + (saturation - stability) * .12);
  for (const action of actions) {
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
  const components = [raw, preparation, heatScore / (ticks || 1), stirScore / (ticks || 1),
    stability, stage * 25, Math.min(100, homogeneity + potential)];
  const quality = Math.min(stage < 4 ? 25 + stage * 20 : 100, toxicity > 70 ? 39 : 100,
    Math.round(components.reduce((sum, value, i) => sum + value * balance.weights[i], 0)));
  return { quality, temperature, stage, progress, stability, purity: clamp(purity), toxicity, potential,
    saturation: clamp(saturation), homogeneity, target: target() };
}
