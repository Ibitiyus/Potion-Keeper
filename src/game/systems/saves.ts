import { migrateSave, validSave as validateSnapshot } from './save-schema.ts';
import type { Save } from './save-schema.ts';

export { validSave } from './save-schema.ts';

export class Saves {
  private database?: Promise<IDBDatabase>;
  private revision = 0;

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
        try {
          const save = migrateSave(request.result);
          this.revision = save?.revision ?? 0;
          resolve(save);
        } catch (error) {
          reject(error);
        }
      };
    });
  }

  async write(snapshot?: Omit<Save, 'revision'>): Promise<void> {
    if (snapshot && !validateSnapshot({ ...snapshot, revision: 1 })) throw new Error('Недопустимый снимок игры');
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('sessions', 'readwrite');
      const store = transaction.objectStore('sessions');
      let failure: unknown;
      const nextRevision = this.revision + 1;
      if (snapshot) {
        const request = store.get('shop');
        request.onsuccess = () => {
          try {
            const saved = migrateSave(request.result);
            if ((saved?.revision ?? 0) !== this.revision) {
              throw new Error('Прогресс изменился в другой вкладке. Перезагрузите игру.');
            }
            // Keep the original legacy record in the same transaction before
            // replacing it; failed migrations never touch the original.
            if (request.result && request.result.version !== snapshot.version) {
              store.put(request.result, 'shop-backup-v' + request.result.version);
            }
            store.put({ ...snapshot, revision: nextRevision }, 'shop');
          } catch (error) {
            failure = error;
            transaction.abort();
          }
        };
      } else {
        store.delete('shop');
      }
      transaction.oncomplete = () => {
        this.revision = snapshot ? nextRevision : 0;
        resolve();
      };
      transaction.onabort = () => reject(failure ?? transaction.error);
    });
  }
}
