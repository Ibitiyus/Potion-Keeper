import type { Point } from '../model.ts';

export interface Save {
  version: 1;
  day: number;
  minute: number;
  position: Point;
  gold: number;
  volume: number;
  objects: Record<string, number>;
}

export function validSave(value: unknown): value is Save {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<Save>;
  return s.version === 1 && Number.isSafeInteger(s.day) && s.day! >= 1
    && Number.isFinite(s.minute) && s.minute! >= 0 && s.minute! < 1440
    && Number.isFinite(s.position?.x) && Number.isFinite(s.position?.y)
    && Number.isSafeInteger(s.gold) && s.gold! >= 0
    && Number.isFinite(s.volume) && s.volume! >= 0 && s.volume! <= 1
    && Boolean(s.objects && typeof s.objects === 'object' && !Array.isArray(s.objects)
      && Object.values(s.objects).every(n => Number.isSafeInteger(n) && n >= 0));
}

export class Saves {
  private database?: Promise<IDBDatabase>;

  private open(): Promise<IDBDatabase> {
    return this.database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open('potion-keeper', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('sessions');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('IndexedDB заблокирована'));
    });
  }

  async load(): Promise<Save | undefined> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const request = db.transaction('sessions').objectStore('sessions').get('shop');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        if (request.result === undefined || validSave(request.result)) resolve(request.result);
        else reject(new Error('Сохранение повреждено или имеет неизвестную версию'));
      };
    });
  }

  async write(save?: Save): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('sessions', 'readwrite');
      const store = transaction.objectStore('sessions');
      if (save) store.put(save, 'shop');
      else store.delete('shop');
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
  }
}
