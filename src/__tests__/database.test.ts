import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyDatabase, CURRENT_SCHEMA_VERSION } from '../db/defaults';
import { migrateDatabase, verifyDatabaseIntegrity } from '../db/migrations';
import { IndexedDBAdapter } from '../db/storage';
import { createBackupZip, parseBackupFile } from '../services/export';

describe('Database Integrity, Migrations, Offline Storage & Backup/Restore', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('migrates legacy v1-v3 localStorage array into v4 IndexedDB database', async () => {
    localStorage.setItem(
      'kitchen-ledger-data',
      JSON.stringify([
        { id: 'tx1', type: 'income', date: '2026-12-01', amount: 300000, source: 'Ustadz', note: 'Kas awal' },
      ])
    );
    const adapter = new IndexedDBAdapter();
    const loaded = await adapter.load();
    expect(loaded.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(loaded.transactions).toHaveLength(1);
    expect(loaded.transactions[0].amount).toBe(300000);
  });

  it('verifies database integrity and detects orphan batches', () => {
    const db = createEmptyDatabase();
    db.ingredients.push({
      id: 'i1',
      name: 'Minyak Goreng',
      category: 'Pokok',
      unit: 'liter',
      minStock: 2,
      allergens: [],
      defaultCostPerUnit: 18000,
      updatedAt: '2026-12-25',
    });
    db.batches.push({
      id: 'b1',
      ingredientId: 'i1',
      batchCode: 'B1',
      quantityInitial: 5,
      quantityRemaining: 5,
      unitCost: 18000,
      receivedDate: '2026-12-25',
    });
    expect(verifyDatabaseIntegrity(db).valid).toBe(true);

    db.batches.push({
      id: 'b-orphan',
      ingredientId: 'missing-id',
      batchCode: 'B-ERR',
      quantityInitial: 1,
      quantityRemaining: 1,
      unitCost: 1000,
      receivedDate: '2026-12-25',
    });
    const bad = verifyDatabaseIntegrity(db);
    expect(bad.valid).toBe(false);
    expect(bad.errors[0]).toContain('Orphan batch');
  });

  it('creates and restores ZIP backup with checksum integrity', async () => {
    const db = migrateDatabase([
      { id: 'tx-bkp', type: 'expense', date: '2026-12-20', amount: 45000, store: 'Pasar', note: 'Sayur' },
    ]);
    const zipBlob = await createBackupZip(db);
    const restored = await parseBackupFile(zipBlob, 'backup.zip');
    expect(restored.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(restored.transactions).toHaveLength(1);
    expect(restored.transactions[0].store).toBe('Pasar');
  });
});
