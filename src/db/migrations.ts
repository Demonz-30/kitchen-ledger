import type { KitchenDatabase, Transaction } from '../types';
import { parseRupiah } from '../services/units';
import { CURRENT_SCHEMA_VERSION, DEFAULT_APPEARANCE, createEmptyDatabase } from './defaults';

export function normalizeLegacyTransaction(raw: Partial<Transaction>): Transaction {
  const type = raw.type || 'expense';
  const personalAmount = parseRupiah(raw.personalAmount || 0);
  const reimbursedAmount =
    raw.reimbursedAmount != null
      ? parseRupiah(raw.reimbursedAmount)
      : raw.reimbursed
        ? personalAmount
        : 0;

  return {
    id: String(raw.id || Date.now().toString(36)),
    type,
    date: String(raw.date || ''),
    amount: parseRupiah(raw.amount || 0),
    note: String(raw.note || ''),
    source: raw.source,
    store: raw.store,
    meal: type === 'expense' ? raw.meal || 'Umum' : raw.meal,
    category: raw.category,
    items: Array.isArray(raw.items) ? raw.items : undefined,
    pricing: raw.pricing,
    extra: raw.extra != null ? parseRupiah(raw.extra) : undefined,
    photo: raw.photo,
    photos: Array.isArray(raw.photos) ? raw.photos : undefined,
    funding: type === 'expense' ? raw.funding || 'Ustadz' : raw.funding,
    personalAmount,
    reimbursed: Boolean(raw.reimbursed || (personalAmount > 0 && reimbursedAmount >= personalAmount)),
    reimbursedAmount,
    reimbursementDate: raw.reimbursementDate,
    reimbursements: Array.isArray(raw.reimbursements) ? raw.reimbursements : undefined,
    isInventoryPurchase: Boolean(raw.isInventoryPurchase),
    purchaseOrderId: raw.purchaseOrderId,
  };
}

export function migrateDatabase(raw: unknown): KitchenDatabase {
  const base = createEmptyDatabase();
  if (!raw) return base;

  // Legacy v1-v3 array of transactions
  if (Array.isArray(raw)) {
    return {
      ...base,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      transactions: raw.map((item) => normalizeLegacyTransaction(item as Partial<Transaction>)),
    };
  }

  if (typeof raw !== 'object') return base;
  const obj = raw as Partial<KitchenDatabase> & { transactions?: Partial<Transaction>[] };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appearance: {
      ...DEFAULT_APPEARANCE,
      ...(obj.appearance || {}),
    },
    users: Array.isArray(obj.users) ? obj.users : [],
    auditLogs: Array.isArray(obj.auditLogs) ? obj.auditLogs : [],
    ingredients: Array.isArray(obj.ingredients) ? obj.ingredients : [],
    batches: Array.isArray(obj.batches) ? obj.batches : [],
    movements: Array.isArray(obj.movements) ? obj.movements : [],
    opnames: Array.isArray(obj.opnames) ? obj.opnames : [],
    recipes: Array.isArray(obj.recipes) ? obj.recipes : [],
    suppliers: Array.isArray(obj.suppliers) ? obj.suppliers : [],
    purchaseOrders: Array.isArray(obj.purchaseOrders) ? obj.purchaseOrders : [],
    shoppingList: Array.isArray(obj.shoppingList) ? obj.shoppingList : [],
    productions: Array.isArray(obj.productions) ? obj.productions : [],
    transactions: Array.isArray(obj.transactions)
      ? obj.transactions.map((t) => normalizeLegacyTransaction(t))
      : [],
    budgets: Array.isArray(obj.budgets) ? obj.budgets : [],
    temperatureLogs: Array.isArray(obj.temperatureLogs) ? obj.temperatureLogs : [],
    cleaningLogs: Array.isArray(obj.cleaningLogs) ? obj.cleaningLogs : [],
    checklists: Array.isArray(obj.checklists) ? obj.checklists : [],
    tasks: Array.isArray(obj.tasks) ? obj.tasks : [],
  };
}

export interface IntegrityReport {
  valid: boolean;
  errors: string[];
  warnings: string[];
  stats: {
    transactions: number;
    ingredients: number;
    batches: number;
    recipes: number;
    users: number;
  };
}

export function verifyDatabaseIntegrity(db: KitchenDatabase): IntegrityReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (db.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    errors.push(`Expected schemaVersion ${CURRENT_SCHEMA_VERSION}, got ${db.schemaVersion}`);
  }

  const ingredientIds = new Set(db.ingredients.map((i) => i.id));
  const recipeIds = new Set(db.recipes.map((r) => r.id));

  for (const batch of db.batches) {
    if (!ingredientIds.has(batch.ingredientId)) {
      errors.push(`Orphan batch ${batch.id} references missing ingredient ${batch.ingredientId}`);
    }
    if (batch.quantityRemaining < -1e-6) {
      errors.push(`Negative remaining quantity on batch ${batch.id}: ${batch.quantityRemaining}`);
    }
    if (batch.quantityRemaining > batch.quantityInitial + 1e-6) {
      warnings.push(`Batch ${batch.id} remaining (${batch.quantityRemaining}) exceeds initial (${batch.quantityInitial})`);
    }
  }

  for (const recipe of db.recipes) {
    if (recipe.portions <= 0) {
      errors.push(`Recipe ${recipe.name} (${recipe.id}) has non-positive portions: ${recipe.portions}`);
    }
    for (const ri of recipe.ingredients) {
      if (!ingredientIds.has(ri.ingredientId)) {
        warnings.push(`Recipe ${recipe.name} references missing ingredient ${ri.ingredientId}`);
      }
    }
  }

  for (const plan of db.productions) {
    if (!recipeIds.has(plan.recipeId)) {
      warnings.push(`Production ${plan.id} references missing recipe ${plan.recipeId}`);
    }
  }

  for (const tx of db.transactions) {
    if (!Number.isFinite(tx.amount) || tx.amount < 0) {
      errors.push(`Invalid transaction amount on ${tx.id}: ${tx.amount}`);
    }
    if ((tx.personalAmount || 0) > tx.amount) {
      warnings.push(`Transaction ${tx.id} personalAmount exceeds total amount`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats: {
      transactions: db.transactions.length,
      ingredients: db.ingredients.length,
      batches: db.batches.length,
      recipes: db.recipes.length,
      users: db.users.length,
    },
  };
}
