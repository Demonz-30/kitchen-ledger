import { describe, expect, it } from 'vitest';
import { createEmptyDatabase } from '../db/defaults';
import { KitchenRepository } from '../db/repository';
import { IndexedDBAdapter } from '../db/storage';
import { createLocalUser } from '../services/auth';
import { calculateFinancialSummary } from '../services/finance';
import { getIngredientStock } from '../services/inventory';

describe('End-to-End Kitchen Operations Workflows', () => {
  it('runs full Procurement -> FIFO Inventory -> Production -> Finance -> Safety -> Team workflow', async () => {
    const adapter = new IndexedDBAdapter();
    const repo = new KitchenRepository(adapter, createEmptyDatabase());
    const owner = await createLocalUser('Owner Test', 'owner', '1234');
    await repo.upsertUser(owner, owner);

    // 1. Add Ingredient
    await repo.upsertIngredient(
      {
        id: 'ing-ayam',
        name: 'Daging Ayam',
        category: 'Protein',
        unit: 'kg',
        minStock: 3,
        allergens: [],
        defaultCostPerUnit: 35000,
        barcode: '89900011',
        updatedAt: '2026-12-25',
      },
      owner
    );

    // 2. Add Supplier & Create + Receive PO
    await repo.upsertSupplier(
      { id: 'sup-1', name: 'Pasar Induk', contact: 'Pak Budi', phone: '0812', category: 'Protein', leadTimeDays: 1 },
      owner
    );
    await repo.createPurchaseOrder(
      {
        id: 'po-1',
        poNumber: 'PO-20261225-1',
        supplierId: 'sup-1',
        orderDate: '2026-12-25',
        status: 'ordered',
        items: [{ ingredientId: 'ing-ayam', quantity: 10, unit: 'kg', unitCost: 32000 }],
        totalAmount: 320000,
        recordAsExpense: true,
      },
      owner
    );
    let state = await repo.receivePurchaseOrder('po-1', owner);
    expect(getIngredientStock(state.batches, 'ing-ayam')).toBe(10);

    // 3. Add Recipe & Schedule + Start + Complete Production (uses 2 kg = 2000 gram)
    await repo.upsertRecipe(
      {
        id: 'rec-ayam',
        name: 'Ayam Bakar',
        category: 'Utama',
        portions: 10,
        prepMinutes: 20,
        cookMinutes: 30,
        ingredients: [{ ingredientId: 'ing-ayam', quantity: 2000, unit: 'gram' }],
        steps: ['Marinasi', 'Bakar'],
        allergens: [],
        targetMarginPct: 60,
        sellingPrice: 25000,
        updatedAt: '2026-12-25',
      },
      owner
    );
    await repo.scheduleProduction(
      {
        id: 'prod-1',
        recipeId: 'rec-ayam',
        scheduledDate: '2026-12-25',
        meal: 'Makan Siang',
        plannedPortions: 10,
        actualPortions: 0,
        leftoverPortions: 0,
        wastePortions: 0,
        status: 'scheduled',
        consumedCost: 0,
      },
      owner
    );
    await repo.updateProductionStatus('prod-1', 'in_progress', owner);
    state = await repo.completeProduction('prod-1', 10, 1, 0, '', owner);

    // 10 kg - 2 kg = 8 kg remaining; consumedCost = 2 * 32,000 = 64,000
    expect(getIngredientStock(state.batches, 'ing-ayam')).toBe(8);
    expect(state.productions[0].consumedCost).toBe(64000);

    // 4. Income & Finance check (no double counting of PO 320,000)
    state = await repo.upsertTransaction(
      { id: 'inc-1', type: 'income', date: '2026-12-25', amount: 500000, source: 'Penjualan', note: 'Siang' },
      owner
    );
    const fin = calculateFinancialSummary(state);
    expect(fin.cashBalance).toBe(180000); // 500k - 320k cash
    expect(fin.cogs).toBe(64000);
    expect(fin.netProfit).toBe(436000); // 500k - 64k COGS

    // 5. Food Safety log
    state = await repo.addTemperatureLog(
      {
        id: 'tmp-1',
        equipmentName: 'Chiller 1',
        zone: 'chiller',
        temperatureC: 3.2,
        minSafeC: 0,
        maxSafeC: 5,
        inRange: true,
        timestamp: '2026-12-25 12:00',
        recordedBy: owner.name,
      },
      owner
    );
    expect(state.temperatureLogs[0].inRange).toBe(true);
    expect(state.auditLogs.length).toBeGreaterThanOrEqual(7);
  });
});
