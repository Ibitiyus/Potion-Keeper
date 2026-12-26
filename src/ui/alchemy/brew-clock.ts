import { REACTION_STEP_MS } from '../../game/alchemy/reaction.ts';

/** Fixed-step active time. A suspended page cannot bank time to cook in the background. */
export class BrewClock {
  private last?: number;
  private carry = 0;
  private active = false;

  constructor(private readonly step = REACTION_STEP_MS) {}

  resume(): void { this.active = true; this.last = undefined; this.carry = 0; }
  pause(): void { this.active = false; this.last = undefined; this.carry = 0; }

  advance(now: number): number {
    if (!this.active || !Number.isFinite(now)) return 0;
    if (this.last === undefined) { this.last = now; return 0; }
    const delta = now - this.last;
    this.last = now;
    // Visibility events normally pause first, but do not integrate a suspended frame.
    if (delta < 0 || delta > 1000) { this.pause(); return -1; }
    this.carry += delta;
    const steps = Math.floor((this.carry+1e-7) / this.step);
    this.carry -= steps * this.step;
    return steps;
  }
}
