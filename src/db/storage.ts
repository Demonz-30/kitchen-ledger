import { Capacitor } from '@capacitor/core';
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import type { KitchenDatabase } from '../types';
import { createEmptyDatabase } from './defaults';
import { migrateDatabase } from './migrations';

const IDB_NAME = 'kitchen_ledger_db';
const IDB_STORE = 'state';
const IDB_KEY = 'kitchen_database';
const LEGACY_LS_KEY = 'kitchen-ledger-data';

export interface StorageAdapter {
  readonly kind: 'indexeddb' | 'sqlite';
  init(): Promise<void>;
  load(): Promise<KitchenDatabase>;
  save(db: KitchenDatabase): Promise<void>;
}

export class IndexedDBAdapter implements StorageAdapter {
  readonly kind = 'indexeddb' as const;
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    if (this.db) return;
    this.db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(IDB_STORE)) {
          database.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
    });
  }

  async load(): Promise<KitchenDatabase> {
    await this.init();
    const database = this.db!;
    const existing = await new Promise<unknown>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to read IndexedDB'));
    });

    if (existing) {
      return migrateDatabase(existing);
    }

    // One-time migration from legacy localStorage
    if (typeof localStorage !== 'undefined') {
      const legacyRaw = localStorage.getItem(LEGACY_LS_KEY);
      if (legacyRaw) {
        try {
          const parsed = JSON.parse(legacyRaw);
          const migrated = migrateDatabase(parsed);
          await this.save(migrated);
          return migrated;
        } catch {
          // Ignore malformed legacy localStorage
        }
      }
    }

    const empty = createEmptyDatabase();
    await this.save(empty);
    return empty;
  }

  async save(data: KitchenDatabase): Promise<void> {
    await this.init();
    const database = this.db!;
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(data, IDB_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('Failed to write IndexedDB'));
    });
  }
}

export class SQLiteAdapter implements StorageAdapter {
  readonly kind = 'sqlite' as const;
  private sqlite = new SQLiteConnection(CapacitorSQLite);
  private dbName = 'kitchen_ledger_sqlite';

  async init(): Promise<void> {
    const conn = await this.sqlite.createConnection(this.dbName, false, 'no-encryption', 1, false);
    await conn.open();
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS kv_state (
        key TEXT PRIMARY KEY NOT NULL,
        payload TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  }

  async load(): Promise<KitchenDatabase> {
    const conn = await this.sqlite.retrieveConnection(this.dbName, false);
    const res = await conn.query('SELECT payload FROM kv_state WHERE key = ?', [IDB_KEY]);
    if (res.values && res.values.length > 0) {
      const parsed = JSON.parse(String(res.values[0].payload));
      return migrateDatabase(parsed);
    }

    if (typeof localStorage !== 'undefined') {
      const legacyRaw = localStorage.getItem(LEGACY_LS_KEY);
      if (legacyRaw) {
        try {
          const migrated = migrateDatabase(JSON.parse(legacyRaw));
          await this.save(migrated);
          return migrated;
        } catch {
          // Ignore malformed legacy localStorage
        }
      }
    }

    const empty = createEmptyDatabase();
    await this.save(empty);
    return empty;
  }

  async save(data: KitchenDatabase): Promise<void> {
    const conn = await this.sqlite.retrieveConnection(this.dbName, false);
    const payload = JSON.stringify(data);
    const now = new Date().toISOString();
    await conn.run(
      'INSERT OR REPLACE INTO kv_state (key, payload, updated_at) VALUES (?, ?, ?)',
      [IDB_KEY, payload, now]
    );
  }
}

export async function createStorageAdapter(): Promise<StorageAdapter> {
  if (Capacitor.isNativePlatform()) {
    try {
      const sqlite = new SQLiteAdapter();
      await sqlite.init();
      return sqlite;
    } catch (err) {
      console.warn('SQLite unavailable, falling back to IndexedDB:', err);
    }
  }
  const idb = new IndexedDBAdapter();
  await idb.init();
  return idb;
}
