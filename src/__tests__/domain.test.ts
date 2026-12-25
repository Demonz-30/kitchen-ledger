import { describe, expect, it } from 'vitest';
import { createEmptyDatabase } from '../db/defaults';
import { createLocalUser, hasPermission, verifyUserPin } from '../services/auth';
import { lookupBarcode } from '../services/barcode';
import { calculateFinancialSummary } from '../services/finance';
import { consumeFIFO, getIngredientStock, getTotalInventoryValuation } from '../services/inventory';
import { analyzeRecipeCost } from '../services/recipes';
import { convertUnit, parseQuantity, parseRupiah } from '../services/units';
import type { Ingredient, InventoryBatch, Recipe } from '../types';

describe('Units & Currency', () => {
  it('parses Rupiah and fractional quantities accurately', () => {
    expect(parseRupiah('Rp 60.000')).toBe(60000);
    expect(parseQuantity('1/2')).toBe(0.5);
    expect(parseQuantity('2,5')).toBe(2.5);
  });

  it('converts compatible mass and volume units and rejects incompatible ones', () => {
    expect(convertUnit(500, 'gram', 'kg')).toBe(0.5);
    expect(convertUnit(2, 'liter', 'ml')).toBe(2000);
    expect(convertUnit(3, 'tsp', 'ml')).toBe(15);
    expect(() => convertUnit(1, 'kg', 'liter')).toThrow();
  });
});

describe('FIFO Inventory & Recipe Costing', () => {
  const rice: Ingredient = {
    id: 'ing-rice',
    name: 'Beras',
    category: 'Pokok',
    unit: 'kg',
    minStock: 5,
    allergens: [],
    defaultCostPerUnit: 12000,
    barcode: '89912345',
    updatedAt: '2026-12-25T00:00:00Z',
  };

  const batches: InventoryBatch[] = [
    {
      id: 'b1',
      ingredientId: 'ing-rice',
      batchCode: 'B-OLD',
      quantityInitial: 5,
      quantityRemaining: 5,
      unitCost: 10000,
      receivedDate: '2026-12-01',
    },
    {
      id: 'b2',
      ingredientId: 'ing-rice',
      batchCode: 'B-NEW',
      quantityInitial: 10,
      quantityRemaining: 10,
      unitCost: 14000,
      receivedDate: '2026-12-10',
    },
  ];

  it('consumes oldest batch first (FIFO) and computes exact cost', () => {
    const res = consumeFIFO(batches, 'ing-rice', 7, { type: 'production', date: '2026-12-25' });
    expect(res.consumedQty).toBe(7);
    expect(res.shortfall).toBe(0);
    // 5 * 10,000 + 2 * 14,000 = 78,000
    expect(res.totalCost).toBe(78000);
    expect(getIngredientStock(res.updatedBatches, 'ing-rice')).toBe(8);
    expect(getTotalInventoryValuation(res.updatedBatches)).toBe(8 * 14000);
  });

  it('computes recipe food cost, margin, and recommended price with unit conversion', () => {
    const recipe: Recipe = {
      id: 'rec-1',
      name: 'Nasi Putih',
      category: 'Utama',
      portions: 10,
      prepMinutes: 10,
      cookMinutes: 25,
      ingredients: [{ ingredientId: 'ing-rice', quantity: 1000, unit: 'gram' }],
      steps: ['Cuci beras', 'Masak'],
      allergens: [],
      targetMarginPct: 60,
      sellingPrice: 5000,
      updatedAt: '2026-12-25T00:00:00Z',
    };
    const analysis = analyzeRecipeCost(recipe, [rice], batches);
    // Avg cost = (5*10000 + 10*14000)/15 = 12666.67 per kg -> 1266.67 per portion
    expect(Math.round(analysis.costPerPortion)).toBe(1267);
    expect(analysis.recommendedPrice).toBe(3500);
  });

  it('finds ingredients by barcode', () => {
    const match = lookupBarcode('89912345', [rice], []);
    expect(match?.kind).toBe('ingredient');
    expect(match?.item.name).toBe('Beras');
  });
});

describe('Finance Without Double Counting & RBAC Auth', () => {
  it('excludes inventory purchases from OpEx and uses FIFO COGS instead', () => {
    const db = createEmptyDatabase();
    db.transactions = [
      { id: 't1', type: 'income', date: '2026-12-25', amount: 500000, note: 'Dana' },
      {
        id: 't2',
        type: 'expense',
        date: '2026-12-25',
        amount: 200000,
        note: 'Beli stok beras',
        isInventoryPurchase: true,
      },
      {
        id: 't3',
        type: 'expense',
        date: '2026-12-25',
        amount: 50000,
        note: 'Gas LPG',
        isInventoryPurchase: false,
      },
    ];
    db.movements = [
      {
        id: 'm1',
        ingredientId: 'ing-rice',
        type: 'production',
        quantity: -5,
        unitCost: 12000,
        totalCost: 60000,
        date: '2026-12-25',
        note: 'Masak siang',
      },
    ];
    const fin = calculateFinancialSummary(db);
    expect(fin.cashBalance).toBe(250000); // 500k - 250k cash
    expect(fin.cogs).toBe(60000);
    expect(fin.operatingExpenses).toBe(50000);
    expect(fin.netProfit).toBe(390000); // 500k - 60k COGS - 50k OpEx (200k stock not double-counted!)
  });

  it('hashes PINs locally and enforces RBAC permissions', async () => {
    const user = await createLocalUser('Chef Budi', 'chef', '1234');
    expect(user.pinHash).not.toBe('1234');
    expect(await verifyUserPin(user, '1234')).toBe(true);
    expect(await verifyUserPin(user, '9999')).toBe(false);
    expect(hasPermission('chef', 'recipes:write')).toBe(true);
    expect(hasPermission('chef', 'finance:write')).toBe(false);
    expect(hasPermission('staff', 'production:write')).toBe(true);
    expect(hasPermission('staff', 'settings:manage')).toBe(false);
  });
});
