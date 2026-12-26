import { newAlchemy } from '../alchemy/brewing.ts';
import { advanceProgression } from '../alchemy/progression.ts';
import type { AlchemyProgress } from '../alchemy/brewing.ts';
import { DAWN, DAY_MS, GameClock } from './clock.ts';
import { Saves } from './saves.ts';
import { ShopAudio } from './audio.ts';
import type { Point } from '../model.ts';
import { advanceTrade, newTrade, nextTradeDay, recordPurchase, recordBrew, tradeSummary, type TradeState } from './trade.ts';

export class ShopSession {
  readonly clock = new GameClock();
  readonly audio = new ShopAudio();
  gold = 100;
  alchemy = newAlchemy();
  trade = newTrade(1, this.gold);
  readyCustomerIds: ReadonlySet<string> = new Set<string>();
  private writes = Promise.resolve();
  objects: Record<string, number> = Object.create(null);
  private readonly saves = new Saves();
  private protectedSave = false;
  private sinceSave = 0;

  constructor(private readonly warn: (message: string) => void) {}

  async restore(): Promise<Point | undefined> {
    try {
      const save = await this.saves.load();
      if (!save) return;
      this.alchemy = save.alchemy;
      this.trade = save.trade;
      this.clock.day = save.day;
      this.clock.minute = save.minute;
      this.gold = save.gold;
      this.audio.volume = save.volume;
      this.objects = Object.assign(Object.create(null), save.objects);
      if (save.revision === 0) void this.save(save.position);
      return save.position;
    } catch {
      this.protectedSave = true;
      this.warn('Не удалось загрузить сохранение. Запись защищена, чтобы не потерять прогресс. Обновите страницу.');
    }
  }

  update(delta: number, position: Point): void {
    // A workday closes explicitly after the player reviews the report.
    const before = Math.floor(this.clock.minute);
    this.clock.minute = Math.min(1439.999, this.clock.minute + Math.max(0, delta) * 1440 / DAY_MS);
    if (Math.floor(this.clock.minute) !== before) this.trade = advanceTrade(this.trade, Math.floor(this.clock.minute));
    this.sinceSave += delta;
    if (this.sinceSave >= 15_000) {
      this.sinceSave = 0;
      void this.save(position);
    }
  }

  save(position: Point): Promise<void> {
    const point = { x: position.x, y: position.y };
    return this.enqueue(async () => {
      if (this.protectedSave) return;
      try {
        await this.persist(point, this.alchemy);
      } catch (error) {
        this.storageFailure(error);
      }
    });
  }

  commitAlchemy(previous: AlchemyProgress, next: AlchemyProgress, position: Point, balance = this.gold,
    brewed?: { quality: number; discovered: boolean; masteryGain?: number }): Promise<boolean> {
    let trade = this.trade;
    const purchases = next.purchases ?? [];
    for (let i = (previous.purchases ?? []).length; i < purchases.length; i++) {
      const row = purchases[i];
      trade = recordPurchase(trade, row.cost, `purchase-${row.day}-${i}`);
    }
    if (brewed) trade = recordBrew(trade, brewed.quality, brewed.discovered, brewed.masteryGain);
    return this.commitTrade(this.trade, trade, previous, next, position, balance);
  }

  commitTrade(previousTrade: TradeState, nextTrade: TradeState,
    previousAlchemy: AlchemyProgress, nextAlchemy: AlchemyProgress, position: Point,
    balance = this.gold, nextDay = false): Promise<boolean> {
    const point = { x: position.x, y: position.y };
    return this.enqueue(async () => {
      if (this.protectedSave || this.alchemy !== previousAlchemy || this.trade !== previousTrade ||
        !Number.isSafeInteger(balance) || balance < 0 || nextTrade.startGold + tradeSummary(nextTrade).net !== balance) return false;
      const day = nextDay ? this.clock.day + 1 : this.clock.day;
      const minute = nextDay ? DAWN : this.clock.minute;
      try {
        const progressed=advanceProgression(nextAlchemy,nextTrade);
        await this.persist(point, progressed, balance, nextTrade, day, minute);
        this.gold = balance;
        this.alchemy = progressed;
        this.trade = nextTrade;
        if (nextDay) {
          this.clock.day = day;
          this.clock.minute = minute;
          this.readyCustomerIds = new Set();
        }
        return true;
      } catch (error) {
        this.storageFailure(error);
        return false;
      }
    });
  }

  finishDay(position: Point): Promise<boolean> {
    if (this.trade.status !== 'closed') return Promise.resolve(false);
    return this.commitTrade(this.trade, nextTradeDay(this.trade, this.clock.day + 1, this.gold),
      this.alchemy, this.alchemy, position, this.gold, true);
  }

  private persist(position: Point, alchemy: AlchemyProgress, balance = this.gold, trade = this.trade,
    day = this.clock.day, minute = this.clock.minute): Promise<void> {
    return this.saves.write({
      version: 5, day, minute, position,
      gold: balance, volume: this.audio.volume, objects: { ...this.objects }, alchemy, trade,
    });
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writes.then(operation);
    this.writes = result.then(() => undefined, () => undefined);
    return result;
  }

  private storageFailure(error: unknown): void {
    this.warn(error instanceof Error && error.message.startsWith('Прогресс изменился')
      ? error.message : 'Не удалось записать сохранение в браузере.');
  }

  async reset(): Promise<boolean> {
    try {
      this.protectedSave = true;
      await this.enqueue(() => this.saves.write());
      return true;
    } catch {
      this.warn('Не удалось сбросить сохранение.');
      return false;
    }
  }
}
