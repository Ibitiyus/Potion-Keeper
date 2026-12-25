import { newAlchemy } from '../alchemy/brewing.ts';
import type { AlchemyProgress } from '../alchemy/brewing.ts';
import { GameClock } from './clock.ts';
import { Saves } from './saves.ts';
import { ShopAudio } from './audio.ts';
import type { Point } from '../model.ts';

export class ShopSession {
  readonly clock = new GameClock();
  readonly audio = new ShopAudio();
  gold = 100;
  alchemy = newAlchemy();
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
      this.clock.day = save.day;
      this.clock.minute = save.minute;
      this.gold = save.gold;
      this.audio.volume = save.volume;
      this.objects = Object.assign(Object.create(null), save.objects);
      if (save.revision === 0) void this.save(save.position);
      return save.position;
    } catch {
      this.protectedSave = true;
      this.warn('Сохранение недоступно или повреждено. Можно играть без записи.');
    }
  }

  update(delta: number, position: Point): void {
    this.clock.advance(delta);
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

  commitAlchemy(previous: AlchemyProgress, next: AlchemyProgress, position: Point, balance = this.gold): Promise<boolean> {
    const point = { x: position.x, y: position.y };
    return this.enqueue(async () => {
      if (this.protectedSave || this.alchemy !== previous) return false;
      try {
        await this.persist(point, next, balance);
        this.gold = balance;
        this.alchemy = next;
        return true;
      } catch (error) {
        this.storageFailure(error);
        return false;
      }
    });
  }

  private persist(position: Point, alchemy: AlchemyProgress, balance = this.gold): Promise<void> {
    return this.saves.write({
      version: 3, day: this.clock.day, minute: this.clock.minute, position,
      gold: balance, volume: this.audio.volume, objects: { ...this.objects }, alchemy,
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
