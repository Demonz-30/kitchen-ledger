import type {
  AppearanceSettings,
  Budget,
  Checklist,
  Ingredient,
  InventoryBatch,
  KitchenDatabase,
  KitchenTask,
  ProductionPlan,
  PurchaseOrder,
  Recipe,
  StockMovement,
  Supplier,
  TemperatureLog,
  CleaningLog,
  Transaction,
  User,
} from '../types';
import { createAuditEntry } from '../services/auth';
import { consumeFIFO, generateAutoShoppingList, performStockOpname } from '../services/inventory';
import { convertUnit, createId, localDateISO } from '../services/units';
import type { StorageAdapter } from './storage';

export class KitchenRepository {
  private adapter: StorageAdapter;
  private db: KitchenDatabase;

  constructor(adapter: StorageAdapter, initialDb: KitchenDatabase) {
    this.adapter = adapter;
    this.db = initialDb;
  }

  getState(): KitchenDatabase {
    return this.db;
  }

  async commit(next: KitchenDatabase, audit?: { user: User | null; action: string; entity: string; details: string; entityId?: string }): Promise<KitchenDatabase> {
    const withAudit: KitchenDatabase = audit
      ? {
          ...next,
          auditLogs: [
            createAuditEntry(audit.user, audit.action, audit.entity, audit.details, audit.entityId),
            ...next.auditLogs,
          ].slice(0, 500),
        }
      : next;
    await this.adapter.save(withAudit);
    this.db = withAudit;
    return this.db;
  }

  async updateAppearance(appearance: AppearanceSettings): Promise<KitchenDatabase> {
    return this.commit({ ...this.db, appearance });
  }

  async upsertUser(user: User, actor: User | null): Promise<KitchenDatabase> {
    const exists = this.db.users.some((u) => u.id === user.id);
    const users = exists
      ? this.db.users.map((u) => (u.id === user.id ? user : u))
      : [...this.db.users, user];
    return this.commit(
      { ...this.db, users },
      { user: actor, action: exists ? 'update' : 'create', entity: 'user', entityId: user.id, details: `${user.name} (${user.role})` }
    );
  }

  async upsertTransaction(tx: Transaction, actor: User | null): Promise<KitchenDatabase> {
    const exists = this.db.transactions.some((t) => t.id === tx.id);
    const transactions = exists
      ? this.db.transactions.map((t) => (t.id === tx.id ? tx : t))
      : [tx, ...this.db.transactions];
    return this.commit(
      { ...this.db, transactions },
      {
        user: actor,
        action: exists ? 'update' : 'create',
        entity: 'transaction',
        entityId: tx.id,
        details: `${tx.type}: ${tx.store || tx.source || tx.note || tx.id} (${tx.amount})`,
      }
    );
  }

  async deleteTransaction(id: string, actor: User | null): Promise<KitchenDatabase> {
    const transactions = this.db.transactions.filter((t) => t.id !== id);
    return this.commit(
      { ...this.db, transactions },
      { user: actor, action: 'delete', entity: 'transaction', entityId: id, details: `Deleted transaction ${id}` }
    );
  }

  async upsertIngredient(ing: Ingredient, actor: User | null): Promise<KitchenDatabase> {
    const exists = this.db.ingredients.some((i) => i.id === ing.id);
    const ingredients = exists
      ? this.db.ingredients.map((i) => (i.id === ing.id ? ing : i))
      : [...this.db.ingredients, ing];
    const shoppingList = generateAutoShoppingList(ingredients, this.db.batches, this.db.shoppingList);
    return this.commit(
      { ...this.db, ingredients, shoppingList },
      { user: actor, action: exists ? 'update' : 'create', entity: 'ingredient', entityId: ing.id, details: ing.name }
    );
  }

  async addBatch(batch: InventoryBatch, actor: User | null): Promise<KitchenDatabase> {
    const batches = [...this.db.batches, batch];
    const movement: StockMovement = {
      id: createId(),
      ingredientId: batch.ingredientId,
      batchId: batch.id,
      type: 'purchase',
      quantity: batch.quantityInitial,
      unitCost: batch.unitCost,
      totalCost: batch.quantityInitial * batch.unitCost,
      date: batch.receivedDate,
      referenceId: batch.purchaseOrderId,
      note: `Batch masuk ${batch.batchCode}`,
      userId: actor?.id,
    };
    const movements = [movement, ...this.db.movements];
    const shoppingList = generateAutoShoppingList(this.db.ingredients, batches, this.db.shoppingList);
    return this.commit(
      { ...this.db, batches, movements, shoppingList },
      { user: actor, action: 'create', entity: 'batch', entityId: batch.id, details: `Batch ${batch.batchCode} (+${batch.quantityInitial})` }
    );
  }

  async adjustStock(
    ingredientId: string,
    delta: number,
    reason: 'adjustment' | 'waste',
    note: string,
    actor: User | null
  ): Promise<KitchenDatabase> {
    const date = localDateISO();
    const ing = this.db.ingredients.find((i) => i.id === ingredientId);
    if (!ing) throw new Error('Bahan tidak ditemukan');

    let batches = [...this.db.batches];
    let movements = [...this.db.movements];

    if (delta < 0) {
      const res = consumeFIFO(batches, ingredientId, Math.abs(delta), {
        type: reason,
        date,
        note: note || (reason === 'waste' ? 'Waste bahan' : 'Penyesuaian kurang'),
        userId: actor?.id,
      });
      batches = res.updatedBatches;
      movements = [...res.movements, ...movements];
    } else if (delta > 0) {
      const batch: InventoryBatch = {
        id: createId(),
        ingredientId,
        batchCode: `ADJ-${date.replace(/-/g, '')}`,
        quantityInitial: delta,
        quantityRemaining: delta,
        unitCost: ing.defaultCostPerUnit || 0,
        receivedDate: date,
      };
      batches.push(batch);
      movements = [
        {
          id: createId(),
          ingredientId,
          batchId: batch.id,
          type: 'adjustment',
          quantity: delta,
          unitCost: batch.unitCost,
          totalCost: delta * batch.unitCost,
          date,
          note: note || 'Penyesuaian tambah',
          userId: actor?.id,
        },
        ...movements,
      ];
    }

    const shoppingList = generateAutoShoppingList(this.db.ingredients, batches, this.db.shoppingList);
    return this.commit(
      { ...this.db, batches, movements, shoppingList },
      { user: actor, action: reason, entity: 'ingredient', entityId: ingredientId, details: `${ing.name}: ${delta}` }
    );
  }

  async runOpname(actualCounts: Record<string, number>, note: string, actor: User | null): Promise<KitchenDatabase> {
    const date = localDateISO();
    const result = performStockOpname(this.db.ingredients, this.db.batches, actualCounts, date, note, actor?.id);
    const shoppingList = generateAutoShoppingList(this.db.ingredients, result.updatedBatches, this.db.shoppingList);
    return this.commit(
      {
        ...this.db,
        batches: result.updatedBatches,
        movements: [...result.movements, ...this.db.movements],
        opnames: [result.opname, ...this.db.opnames],
        shoppingList,
      },
      { user: actor, action: 'opname', entity: 'inventory', entityId: result.opname.id, details: `Stock opname (${result.opname.entries.length} item)` }
    );
  }

  async upsertRecipe(recipe: Recipe, actor: User | null): Promise<KitchenDatabase> {
    const exists = this.db.recipes.some((r) => r.id === recipe.id);
    const recipes = exists
      ? this.db.recipes.map((r) => (r.id === recipe.id ? recipe : r))
      : [...this.db.recipes, recipe];
    return this.commit(
      { ...this.db, recipes },
      { user: actor, action: exists ? 'update' : 'create', entity: 'recipe', entityId: recipe.id, details: recipe.name }
    );
  }

  async upsertSupplier(supplier: Supplier, actor: User | null): Promise<KitchenDatabase> {
    const exists = this.db.suppliers.some((s) => s.id === supplier.id);
    const suppliers = exists
      ? this.db.suppliers.map((s) => (s.id === supplier.id ? supplier : s))
      : [...this.db.suppliers, supplier];
    return this.commit(
      { ...this.db, suppliers },
      { user: actor, action: exists ? 'update' : 'create', entity: 'supplier', entityId: supplier.id, details: supplier.name }
    );
  }

  async createPurchaseOrder(po: PurchaseOrder, actor: User | null): Promise<KitchenDatabase> {
    const purchaseOrders = [po, ...this.db.purchaseOrders];
    return this.commit(
      { ...this.db, purchaseOrders },
      { user: actor, action: 'create', entity: 'purchase_order', entityId: po.id, details: `${po.poNumber} (${po.totalAmount})` }
    );
  }

  async receivePurchaseOrder(poId: string, actor: User | null): Promise<KitchenDatabase> {
    const po = this.db.purchaseOrders.find((p) => p.id === poId);
    if (!po || po.status === 'received') return this.db;
    const receivedDate = localDateISO();
    const newBatches: InventoryBatch[] = [];
    const newMovements: StockMovement[] = [];

    for (const item of po.items) {
      const ing = this.db.ingredients.find((i) => i.id === item.ingredientId);
      const qtyInBase = ing ? convertUnit(item.quantity, item.unit, ing.unit) : item.quantity;
      const unitCostInBase = qtyInBase > 0 ? (item.quantity * item.unitCost) / qtyInBase : item.unitCost;

      const batch: InventoryBatch = {
        id: createId(),
        ingredientId: item.ingredientId,
        batchCode: `${po.poNumber}-${newBatches.length + 1}`,
        quantityInitial: qtyInBase,
        quantityRemaining: qtyInBase,
        unitCost: unitCostInBase,
        receivedDate,
        expiryDate: item.expiryDate,
        supplierId: po.supplierId,
        purchaseOrderId: po.id,
      };
      newBatches.push(batch);
      newMovements.push({
        id: createId(),
        ingredientId: item.ingredientId,
        batchId: batch.id,
        type: 'purchase',
        quantity: qtyInBase,
        unitCost: unitCostInBase,
        totalCost: qtyInBase * unitCostInBase,
        date: receivedDate,
        referenceId: po.id,
        note: `Terima PO ${po.poNumber}`,
        userId: actor?.id,
      });
    }

    const batches = [...this.db.batches, ...newBatches];
    const movements = [...newMovements, ...this.db.movements];
    const purchaseOrders = this.db.purchaseOrders.map((p) =>
      p.id === poId ? { ...p, status: 'received' as const, receivedDate } : p
    );

    let transactions = this.db.transactions;
    if (po.recordAsExpense) {
      const supplier = this.db.suppliers.find((s) => s.id === po.supplierId);
      transactions = [
        {
          id: createId(),
          type: 'expense',
          date: receivedDate,
          amount: po.totalAmount,
          store: supplier?.name || po.poNumber,
          category: 'Bahan Baku',
          meal: 'Umum',
          funding: 'Ustadz',
          personalAmount: 0,
          note: `Penerimaan PO ${po.poNumber}`,
          isInventoryPurchase: true,
          purchaseOrderId: po.id,
        },
        ...transactions,
      ];
    }

    const shoppingList = generateAutoShoppingList(this.db.ingredients, batches, this.db.shoppingList);
    return this.commit(
      { ...this.db, batches, movements, purchaseOrders, transactions, shoppingList },
      { user: actor, action: 'receive', entity: 'purchase_order', entityId: po.id, details: `Diterima PO ${po.poNumber}` }
    );
  }

  async scheduleProduction(plan: ProductionPlan, actor: User | null): Promise<KitchenDatabase> {
    const productions = [plan, ...this.db.productions];
    return this.commit(
      { ...this.db, productions },
      { user: actor, action: 'schedule', entity: 'production', entityId: plan.id, details: `${plan.plannedPortions} porsi (${plan.scheduledDate})` }
    );
  }

  async updateProductionStatus(planId: string, status: 'in_progress' | 'cancelled', actor: User | null): Promise<KitchenDatabase> {
    const productions = this.db.productions.map((p) => (p.id === planId ? { ...p, status } : p));
    return this.commit(
      { ...this.db, productions },
      { user: actor, action: status, entity: 'production', entityId: planId, details: `Status produksi -> ${status}` }
    );
  }

  async toggleShoppingItem(itemId: string): Promise<KitchenDatabase> {
    const shoppingList = this.db.shoppingList.map((i) =>
      i.id === itemId ? { ...i, checked: !i.checked } : i
    );
    return this.commit({ ...this.db, shoppingList });
  }

  async completeProduction(
    planId: string,
    actualPortions: number,
    leftoverPortions: number,
    wastePortions: number,
    wasteReason: string,
    actor: User | null
  ): Promise<KitchenDatabase> {
    const plan = this.db.productions.find((p) => p.id === planId);
    if (!plan || plan.status === 'completed') return this.db;
    const recipe = this.db.recipes.find((r) => r.id === plan.recipeId);
    if (!recipe) throw new Error('Resep tidak ditemukan');

    const scale = actualPortions / Math.max(1, recipe.portions);
    let batches = [...this.db.batches];
    const newMovements: StockMovement[] = [];
    let consumedCost = 0;

    for (const line of recipe.ingredients) {
      const ing = this.db.ingredients.find((i) => i.id === line.ingredientId);
      if (!ing) continue;
      const qtyInBase = convertUnit(line.quantity * scale, line.unit, ing.unit);
      const res = consumeFIFO(batches, ing.id, qtyInBase, {
        type: 'production',
        date: plan.scheduledDate,
        referenceId: plan.id,
        note: `Produksi ${recipe.name}`,
        userId: actor?.id,
      });
      batches = res.updatedBatches;
      newMovements.push(...res.movements);
      consumedCost += res.totalCost;
    }

    const productions = this.db.productions.map((p) =>
      p.id === planId
        ? {
            ...p,
            status: 'completed' as const,
            actualPortions,
            leftoverPortions,
            wastePortions,
            wasteReason,
            consumedCost,
          }
        : p
    );

    const shoppingList = generateAutoShoppingList(this.db.ingredients, batches, this.db.shoppingList);
    return this.commit(
      {
        ...this.db,
        batches,
        movements: [...newMovements, ...this.db.movements],
        productions,
        shoppingList,
      },
      {
        user: actor,
        action: 'complete',
        entity: 'production',
        entityId: plan.id,
        details: `${recipe.name}: ${actualPortions} porsi, waste ${wastePortions}`,
      }
    );
  }

  async addTemperatureLog(log: TemperatureLog, actor: User | null): Promise<KitchenDatabase> {
    return this.commit(
      { ...this.db, temperatureLogs: [log, ...this.db.temperatureLogs] },
      { user: actor, action: 'create', entity: 'temperature_log', entityId: log.id, details: `${log.equipmentName}: ${log.temperatureC}°C` }
    );
  }

  async addCleaningLog(log: CleaningLog, actor: User | null): Promise<KitchenDatabase> {
    return this.commit(
      { ...this.db, cleaningLogs: [log, ...this.db.cleaningLogs] },
      { user: actor, action: 'create', entity: 'cleaning_log', entityId: log.id, details: log.area }
    );
  }

  async upsertBudget(budget: Budget, actor: User | null): Promise<KitchenDatabase> {
    const exists = this.db.budgets.some((b) => b.id === budget.id);
    const budgets = exists
      ? this.db.budgets.map((b) => (b.id === budget.id ? budget : b))
      : [...this.db.budgets, budget];
    return this.commit(
      { ...this.db, budgets },
      { user: actor, action: exists ? 'update' : 'create', entity: 'budget', entityId: budget.id, details: `${budget.category} (${budget.month})` }
    );
  }

  async upsertChecklist(checklist: Checklist, actor: User | null): Promise<KitchenDatabase> {
    const exists = this.db.checklists.some((c) => c.id === checklist.id);
    const checklists = exists
      ? this.db.checklists.map((c) => (c.id === checklist.id ? checklist : c))
      : [checklist, ...this.db.checklists];
    return this.commit(
      { ...this.db, checklists },
      { user: actor, action: exists ? 'update' : 'create', entity: 'checklist', entityId: checklist.id, details: checklist.title }
    );
  }

  async upsertTask(task: KitchenTask, actor: User | null): Promise<KitchenDatabase> {
    const exists = this.db.tasks.some((t) => t.id === task.id);
    const tasks = exists
      ? this.db.tasks.map((t) => (t.id === task.id ? task : t))
      : [task, ...this.db.tasks];
    return this.commit(
      { ...this.db, tasks },
      { user: actor, action: exists ? 'update' : 'create', entity: 'task', entityId: task.id, details: task.title }
    );
  }
}
