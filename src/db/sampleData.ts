import { localDateISO } from '../services/units';
import type { KitchenDatabase, User } from '../types';
import { CURRENT_SCHEMA_VERSION, DEFAULT_APPEARANCE } from './defaults';

export function buildSampleKitchenDatabase(existingUsers: User[]): KitchenDatabase {
  const today = localDateISO();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = localDateISO(yesterdayDate);

  const nextWeekDate = new Date();
  nextWeekDate.setDate(nextWeekDate.getDate() + 5);
  const nextWeek = localDateISO(nextWeekDate);

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appearance: { ...DEFAULT_APPEARANCE },
    users: existingUsers,
    auditLogs: [
      {
        id: 'audit-sample-1',
        timestamp: new Date().toISOString(),
        userId: existingUsers[0]?.id || 'system',
        userName: existingUsers[0]?.name || 'Owner',
        role: existingUsers[0]?.role || 'owner',
        action: 'seed',
        entity: 'database',
        details: 'Memuat data contoh operasional dapur komersial',
      },
    ],
    ingredients: [
      {
        id: 'ing-beras',
        name: 'Beras Pandan Wangi',
        category: 'Bahan Pokok',
        unit: 'kg',
        minStock: 10,
        allergens: [],
        defaultCostPerUnit: 14500,
        barcode: '8991001001',
        updatedAt: today,
      },
      {
        id: 'ing-ayam',
        name: 'Fillet Dada Ayam',
        category: 'Protein',
        unit: 'kg',
        minStock: 8,
        allergens: [],
        defaultCostPerUnit: 42000,
        barcode: '8991001002',
        updatedAt: today,
      },
      {
        id: 'ing-susu',
        name: 'Susu Full Cream UHT',
        category: 'Dairy',
        unit: 'liter',
        minStock: 6,
        allergens: ['Susu / Laktosa'],
        defaultCostPerUnit: 19000,
        barcode: '8991001003',
        updatedAt: today,
      },
    ],
    batches: [
      {
        id: 'batch-1',
        ingredientId: 'ing-beras',
        batchCode: 'B-BERAS-01',
        quantityInitial: 25,
        quantityRemaining: 21,
        unitCost: 14000,
        receivedDate: yesterday,
      },
      {
        id: 'batch-2',
        ingredientId: 'ing-ayam',
        batchCode: 'B-AYAM-01',
        quantityInitial: 12,
        quantityRemaining: 9,
        unitCost: 42000,
        receivedDate: yesterday,
        expiryDate: nextWeek,
      },
      {
        id: 'batch-3',
        ingredientId: 'ing-susu',
        batchCode: 'B-SUSU-01',
        quantityInitial: 5,
        quantityRemaining: 4,
        unitCost: 19000,
        receivedDate: today,
        expiryDate: nextWeek,
      },
    ],
    movements: [
      {
        id: 'mov-1',
        ingredientId: 'ing-beras',
        batchId: 'batch-1',
        type: 'production',
        quantity: -4,
        unitCost: 14000,
        totalCost: 56000,
        date: today,
        note: 'Produksi Nasi Ayam Panggang (batch-1)',
      },
      {
        id: 'mov-2',
        ingredientId: 'ing-ayam',
        batchId: 'batch-2',
        type: 'production',
        quantity: -3,
        unitCost: 42000,
        totalCost: 126000,
        date: today,
        note: 'Produksi Nasi Ayam Panggang (batch-2)',
      },
    ],
    opnames: [],
    recipes: [
      {
        id: 'rec-ayam-panggang',
        name: 'Nasi Ayam Panggang Rempah',
        category: 'Menu Utama',
        portions: 20,
        prepMinutes: 25,
        cookMinutes: 40,
        ingredients: [
          { ingredientId: 'ing-beras', quantity: 4, unit: 'kg' },
          { ingredientId: 'ing-ayam', quantity: 3, unit: 'kg' },
        ],
        steps: [
          'Cuci beras dan masak dengan kaldu.',
          'Marinasi fillet ayam dengan bumbu rempah 20 menit.',
          'Panggang hingga suhu internal 74°C lalu sajikan.',
        ],
        allergens: [],
        targetMarginPct: 65,
        sellingPrice: 28000,
        updatedAt: today,
      },
    ],
    suppliers: [
      {
        id: 'sup-induk',
        name: 'UD Sumber Pangan Segar',
        contact: 'Hendra',
        phone: '0812-8800-1122',
        category: 'Bahan Pokok & Protein',
        leadTimeDays: 1,
      },
    ],
    purchaseOrders: [],
    shoppingList: [
      {
        id: 'shop-1',
        ingredientId: 'ing-susu',
        neededQty: 8,
        unit: 'liter',
        checked: false,
        source: 'auto',
      },
    ],
    productions: [
      {
        id: 'prod-sample-1',
        recipeId: 'rec-ayam-panggang',
        scheduledDate: today,
        meal: 'Makan Siang',
        plannedPortions: 20,
        actualPortions: 20,
        leftoverPortions: 1,
        wastePortions: 0,
        status: 'completed',
        consumedCost: 182000,
      },
    ],
    transactions: [
      {
        id: 'tx-inc-1',
        type: 'income',
        date: yesterday,
        amount: 1200000,
        source: 'Dana Operasional Ustadz',
        note: 'Kas mingguan dapur',
      },
      {
        id: 'tx-inc-2',
        type: 'income',
        date: today,
        amount: 560000,
        source: 'Penjualan Katering Siang',
        note: '20 porsi Nasi Ayam Panggang',
      },
      {
        id: 'tx-exp-1',
        type: 'expense',
        date: yesterday,
        amount: 854000,
        store: 'UD Sumber Pangan Segar',
        category: 'Bahan Baku',
        meal: 'Umum',
        funding: 'Ustadz',
        personalAmount: 0,
        note: 'Belanja stok beras dan ayam',
        isInventoryPurchase: true,
      },
      {
        id: 'tx-exp-2',
        type: 'expense',
        date: today,
        amount: 85000,
        store: 'Agen Gas & Listrik',
        category: 'Operasional',
        meal: 'Makan Siang',
        funding: 'Pribadi',
        personalAmount: 85000,
        reimbursed: false,
        reimbursedAmount: 0,
        note: 'Isi ulang gas LPG 12kg',
        isInventoryPurchase: false,
      },
    ],
    budgets: [
      {
        id: 'bdg-1',
        category: 'Operasional',
        month: today.slice(0, 7),
        limitAmount: 1500000,
      },
    ],
    temperatureLogs: [
      {
        id: 'temp-1',
        equipmentName: 'Chiller Utama',
        zone: 'chiller',
        temperatureC: 3.4,
        minSafeC: 0,
        maxSafeC: 5,
        inRange: true,
        timestamp: `${today} 08:00`,
        recordedBy: existingUsers[0]?.name || 'Owner',
      },
    ],
    cleaningLogs: [
      {
        id: 'clean-1',
        area: 'Meja Persiapan Protein',
        frequency: 'daily',
        completedAt: `${today} 07:30`,
        completedBy: existingUsers[0]?.name || 'Owner',
        verified: true,
      },
    ],
    checklists: [
      {
        id: 'chk-1',
        title: 'Checklist Pembukaan Dapur',
        type: 'opening',
        date: today,
        items: [
          { id: 'c1', label: 'Cek suhu chiller & freezer', done: true },
          { id: 'c2', label: 'Sanitasi meja persiapan', done: true },
          { id: 'c3', label: 'Cek stok bahan harian', done: false },
        ],
      },
    ],
    tasks: [
      {
        id: 'task-1',
        title: 'Restock Susu Full Cream UHT',
        assignedRole: 'purchaser',
        dueDate: today,
        priority: 'high',
        status: 'todo',
      },
    ],
  };
}
