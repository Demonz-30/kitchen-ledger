import { Capacitor } from '@capacitor/core';
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import type { KitchenDatabase } from '../types';
import { createEmptyDatabase } from './defaults';
import { migrateDatabase } from './migrations';

const IDB_NAME = 'kitchen_ledger_db';
const IDB_STORE = 'state';
const IDB_KEY = 'kitchen_database';
const LEGACY_LS_KEY = 'kitchen-ledger-data';
export const SQLITE_CHUNK_SIZE = 400_000;
const CHUNK_PREFIX = `${IDB_KEY}:chunk:`;
const CHUNK_INDEX_WIDTH = 6;

export interface StorageAdapter {
  readonly kind: 'indexeddb' | 'sqlite';
  init(): Promise<void>;
  load(): Promise<KitchenDatabase>;
  save(db: KitchenDatabase): Promise<void>;
}

function chunkKey(index: number): string {
  return `${CHUNK_PREFIX}${String(index).padStart(CHUNK_INDEX_WIDTH, '0')}`;
}

/** Splits a serialized database so every SQLite row stays safely below Android's CursorWindow limit. */
export function splitDatabasePayload(
  payload: string,
  chunkSize = SQLITE_CHUNK_SIZE
): Array<{ key: string; payload: string }> {
  if (!Number.isInteger(chunkSize) || chunkSize < 1) throw new Error('Invalid chunk size');
  const chunks: Array<{ key: string; payload: string }> = [];
  for (let offset = 0, index = 0; offset < payload.length; offset += chunkSize, index++) {
    chunks.push({ key: chunkKey(index), payload: payload.slice(offset, offset + chunkSize) });
  }
  return chunks;
}

export function assembleDatabasePayload(
  chunks: Array<{ key: string; payload: string }>,
  expectedLength?: number
): string {
  const ordered = [...chunks].sort((a, b) => a.key.localeCompare(b.key));
  const payload = ordered.map((chunk) => chunk.payload).join('');
  if (expectedLength !== undefined && payload.length !== expectedLength) {
    throw new Error('Payload database tidak lengkap');
  }
  return payload;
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
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => {
          database.close();
          this.db = null;
        };
        resolve(database);
      };
      request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
      request.onblocked = () => reject(new Error('IndexedDB diblokir oleh tab lain'));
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
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to write IndexedDB'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB write aborted'));
      const store = tx.objectStore(IDB_STORE);
      store.put(data, IDB_KEY);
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
      const stored = String(res.values[0].payload ?? '');
      let meta: { chunked?: boolean; chunks?: number; length?: number } | null = null;
      try {
        meta = JSON.parse(stored) as { chunked?: boolean; chunks?: number; length?: number };
      } catch {
        meta = null;
      }
      if (meta?.chunked) {
        const count = Number(meta.chunks);
        const length = Number(meta.length);
        if (!Number.isInteger(count) || count < 1 || count > 1000 || !Number.isInteger(length)) {
          throw new Error('Metadata database SQLite tidak valid');
        }
        const chunkRes = await conn.query(
          'SELECT key, payload FROM kv_state WHERE key LIKE ? ORDER BY key',
          [`${CHUNK_PREFIX}%`]
        );
        const chunks = (chunkRes.values || []).map((row) => ({
          key: String(row.key),
          payload: String(row.payload ?? ''),
        }));
        if (chunks.length !== count) throw new Error('Potongan database SQLite tidak lengkap');
        const payload = assembleDatabasePayload(chunks, length);
        return migrateDatabase(JSON.parse(payload));
      }
      return migrateDatabase(JSON.parse(stored));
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
    const chunks = splitDatabasePayload(payload);
    const now = new Date().toISOString();
    const meta = JSON.stringify({ chunked: true, chunks: chunks.length, length: payload.length });
    const statements = [
      {
        statement: 'DELETE FROM kv_state WHERE key = ? OR key LIKE ?',
        values: [IDB_KEY, `${CHUNK_PREFIX}%`],
      },
      {
        statement: 'INSERT INTO kv_state (key, payload, updated_at) VALUES (?, ?, ?)',
        values: [IDB_KEY, meta, now],
      },
      ...chunks.map((chunk) => ({
        statement: 'INSERT INTO kv_state (key, payload, updated_at) VALUES (?, ?, ?)',
        values: [chunk.key, chunk.payload, now],
      })),
    ];
    await conn.executeSet(statements, true);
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
