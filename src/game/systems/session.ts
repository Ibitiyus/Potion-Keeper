import { GameClock } from './clock.ts';
import { Saves } from './saves.ts';
import { ShopAudio } from './audio.ts';
import type { Point } from '../model.ts';

export class ShopSession {
  readonly clock = new GameClock();
  readonly audio = new ShopAudio();
  gold = 0;
  objects: Record<string, number> = Object.create(null);
  private readonly saves = new Saves();
  private protectedSave = false;
  private sinceSave = 0;

  constructor(private readonly warn: (message: string) => void) {}

  async restore(): Promise<Point | undefined> {
    try {
      const save = await this.saves.load();
      if (!save) return;
      this.clock.day = save.day;
      this.clock.minute = save.minute;
      this.gold = save.gold;
      this.audio.volume = save.volume;
      this.objects = Object.assign(Object.create(null), save.objects);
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

  async save(position: Point): Promise<void> {
    if (this.protectedSave) return;
    try {
      await this.saves.write({
        version: 1, day: this.clock.day, minute: this.clock.minute,
        position: { x: position.x, y: position.y }, gold: this.gold,
        volume: this.audio.volume, objects: { ...this.objects },
      });
    } catch {
      this.warn('Не удалось записать сохранение в браузере.');
    }
  }

  async reset(): Promise<boolean> {
    try {
      this.protectedSave = true;
      await this.saves.write();
      return true;
    } catch {
      this.warn('Не удалось сбросить сохранение.');
      return false;
    }
  }
}
