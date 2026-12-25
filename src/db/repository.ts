import type {
  AppearanceSettings,
  Budget,
  Checklist,
  Ingredient,
  InventoryBatch,
  InvitationCode,
  KitchenDatabase,
  KitchenIdentity,
  KitchenTask,
  NotificationPreferences,
  OrganizationProfile,
  Permission,
  ProductionPlan,
  PurchaseOrder,
  Recipe,
  ReminderItem,
  Role,
  StockMovement,
  Supplier,
  TemperatureLog,
  CleaningLog,
  Transaction,
  User,
} from '../types';
import {
  canAssignRole,
  createAuditEntry,
  createLocalUser,
  generateSecureInviteCode,
  hasPermission,
  isInvitationUsable,
} from '../services/auth';
import { consumeFIFO, generateAutoShoppingList, performStockOpname } from '../services/inventory';
import { convertUnit, createId, localDateISO } from '../services/units';
import type { StorageAdapter } from './storage';

function requirePermission(actor: User | null | undefined, permission: Permission): User {
  if (!actor || !hasPermission(actor.role, permission)) {
    throw new Error(`Tidak memiliki izin ${permission}`);
  }
  return actor;
}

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

  async updateAppearance(appearance: AppearanceSettings, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'settings:manage');
    return this.commit({ ...this.db, appearance });
  }

  async updateNotificationPrefs(prefs: NotificationPreferences, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'settings:manage');
    return this.commit(
      { ...this.db, notificationPrefs: prefs },
      { user: actor, action: 'update', entity: 'notification_prefs', details: `Sound: ${prefs.sound}, Enabled: ${prefs.enabled}` }
    );
  }

  async upsertOrganization(org: OrganizationProfile, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'settings:manage');
    const list = this.db.organizations || (this.db.organization ? [this.db.organization] : []);
    const exists = list.some((o) => o.id === org.id);
    const organizations = exists ? list.map((o) => (o.id === org.id ? org : o)) : [...list, org];
    return this.commit(
      { ...this.db, organization: org, organizations, activeOrganizationId: org.id },
      { user: actor, action: 'update', entity: 'organization', entityId: org.id, details: `${org.name} (${org.mode})` }
    );
  }

  async switchOrganization(orgId: string, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'settings:manage');
    const list = this.db.organizations || [];
    const found = list.find((o) => o.id === orgId);
    if (!found) return this.db;
    return this.commit(
      { ...this.db, organization: found, activeOrganizationId: found.id },
      { user: actor, action: 'switch', entity: 'organization', entityId: found.id, details: `Switched to ${found.name}` }
    );
  }

  async updateOrganizationIdentity(identity: KitchenIdentity, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'settings:manage');
    const currentId = this.db.activeOrganizationId || this.db.organization?.id || 'org-default';
    const list = this.db.organizations || [];
    const existing = list.find((o) => o.id === currentId) || this.db.organization || {
      id: currentId,
      name: identity.name || 'Kitchen Ledger',
      mode: this.db.appearance.operationMode || 'culinary',
      ownerId: actor?.id || 'owner',
      createdAt: new Date().toISOString(),
    };
    const updatedOrg: OrganizationProfile = { ...existing, name: identity.name || existing.name, identity };
    const organizations = list.some((o) => o.id === currentId)
      ? list.map((o) => (o.id === currentId ? updatedOrg : o))
      : [...list, updatedOrg];
    return this.commit(
      {
        ...this.db,
        organization: updatedOrg,
        organizations,
        activeOrganizationId: updatedOrg.id,
        appearance: { ...this.db.appearance, kitchenName: identity.name },
      },
      { user: actor, action: 'update', entity: 'identity', entityId: updatedOrg.id, details: `Updated identity: ${identity.name}` }
    );
  }

  async createInvitation(role: Role, expiresHours: number, actor: User | null): Promise<KitchenDatabase> {
    if (!canAssignRole(actor?.role, role)) {
      throw new Error('Tidak memiliki izin membuat undangan untuk peran tersebut');
    }
    if (!Number.isFinite(expiresHours) || expiresHours <= 0 || expiresHours > 24 * 30) {
      throw new Error('Masa berlaku undangan tidak valid');
    }
    const now = Date.now();
    const invite: InvitationCode = {
      id: createId(),
      code: generateSecureInviteCode(),
      role,
      createdBy: actor?.name || 'System',
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + expiresHours * 3600 * 1000).toISOString(),
      revoked: false,
    };
    const invitations = [invite, ...(this.db.invitations || [])];
    return this.commit(
      { ...this.db, invitations },
      { user: actor, action: 'create', entity: 'invitation', entityId: invite.id, details: `Invite ${invite.code} (${role})` }
    );
  }

  async redeemInvitation(
    code: string,
    name: string,
    pin: string,
    now = Date.now()
  ): Promise<{ next: KitchenDatabase; user: User }> {
    const normalized = code.trim().toUpperCase();
    const invite = (this.db.invitations || []).find((item) => item.code.toUpperCase() === normalized);
    if (!invite || !isInvitationUsable(invite, now)) {
      throw new Error('Kode undangan tidak valid, sudah dipakai, dicabut, atau kedaluwarsa');
    }
    const user = await createLocalUser(name, invite.role, pin);
    const invitations = (this.db.invitations || []).map((item) =>
      item.id === invite.id
        ? { ...item, usedBy: user.id, usedAt: new Date(now).toISOString() }
        : item
    );
    const next = await this.commit(
      { ...this.db, invitations, users: [...this.db.users, user] },
      { user, action: 'redeem', entity: 'invitation', entityId: invite.id, details: `Undangan ditukar oleh ${user.name} (${user.role})` }
    );
    return { next, user };
  }

  async revokeInvitation(inviteId: string, actor: User | null): Promise<KitchenDatabase> {
    if (!actor || !hasPermission(actor.role, 'team:manage')) {
      throw new Error('Tidak memiliki izin mencabut undangan');
    }
    const invitations = (this.db.invitations || []).map((inv) =>
      inv.id === inviteId ? { ...inv, revoked: true } : inv
    );
    return this.commit(
      { ...this.db, invitations },
      { user: actor, action: 'revoke', entity: 'invitation', entityId: inviteId, details: `Revoked invite ${inviteId}` }
    );
  }

  async upsertReminder(reminder: ReminderItem, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'team:view');
    const list = this.db.reminders || [];
    const exists = list.some((r) => r.id === reminder.id);
    const reminders = exists
      ? list.map((r) => (r.id === reminder.id ? reminder : r))
      : [reminder, ...list];
    return this.commit(
      { ...this.db, reminders },
      { user: actor, action: exists ? 'update' : 'create', entity: 'reminder', entityId: reminder.id, details: reminder.title }
    );
  }

  async deleteReminder(id: string, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'team:view');
    const reminders = (this.db.reminders || []).filter((r) => r.id !== id);
    return this.commit(
      { ...this.db, reminders },
      { user: actor, action: 'delete', entity: 'reminder', entityId: id, details: `Deleted reminder ${id}` }
    );
  }

  async upsertUser(user: User, actor: User | null): Promise<KitchenDatabase> {
    if (!actor || !hasPermission(actor.role, 'team:manage')) {
      throw new Error('Tidak memiliki izin mengelola anggota tim');
    }
    const existing = this.db.users.find((u) => u.id === user.id);
    if (existing && !canAssignRole(actor.role, existing.role)) {
      throw new Error('Tidak memiliki izin mengubah peran anggota tersebut');
    }
    if (!canAssignRole(actor.role, user.role)) {
      throw new Error('Hanya Owner yang dapat menetapkan peran Owner');
    }
    const exists = Boolean(existing);
    const users = exists
      ? this.db.users.map((u) => (u.id === user.id ? user : u))
      : [...this.db.users, user];
    return this.commit(
      { ...this.db, users },
      { user: actor, action: exists ? 'update' : 'create', entity: 'user', entityId: user.id, details: `${user.name} (${user.role})` }
    );
  }

  async upsertTransaction(tx: Transaction, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'finance:write');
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
    requirePermission(actor, 'finance:write');
    const transactions = this.db.transactions.filter((t) => t.id !== id);
    return this.commit(
      { ...this.db, transactions },
      { user: actor, action: 'delete', entity: 'transaction', entityId: id, details: `Deleted transaction ${id}` }
    );
  }

  async upsertIngredient(ing: Ingredient, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'inventory:write');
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
    requirePermission(actor, 'inventory:write');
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
    requirePermission(actor, 'inventory:write');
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
    requirePermission(actor, 'inventory:write');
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
    requirePermission(actor, 'recipes:write');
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
    requirePermission(actor, 'procurement:write');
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
    requirePermission(actor, 'procurement:write');
    const purchaseOrders = [po, ...this.db.purchaseOrders];
    return this.commit(
      { ...this.db, purchaseOrders },
      { user: actor, action: 'create', entity: 'purchase_order', entityId: po.id, details: `${po.poNumber} (${po.totalAmount})` }
    );
  }

  async receivePurchaseOrder(poId: string, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'procurement:write');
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
    requirePermission(actor, 'production:write');
    const productions = [plan, ...this.db.productions];
    return this.commit(
      { ...this.db, productions },
      { user: actor, action: 'schedule', entity: 'production', entityId: plan.id, details: `${plan.plannedPortions} porsi (${plan.scheduledDate})` }
    );
  }

  async updateProductionStatus(planId: string, status: 'in_progress' | 'cancelled', actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'production:write');
    const productions = this.db.productions.map((p) => (p.id === planId ? { ...p, status } : p));
    return this.commit(
      { ...this.db, productions },
      { user: actor, action: status, entity: 'production', entityId: planId, details: `Status produksi -> ${status}` }
    );
  }

  async toggleShoppingItem(itemId: string, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'procurement:write');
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
    requirePermission(actor, 'production:write');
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
    requirePermission(actor, 'safety:write');
    return this.commit(
      { ...this.db, temperatureLogs: [log, ...this.db.temperatureLogs] },
      { user: actor, action: 'create', entity: 'temperature_log', entityId: log.id, details: `${log.equipmentName}: ${log.temperatureC}°C` }
    );
  }

  async addCleaningLog(log: CleaningLog, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'safety:write');
    return this.commit(
      { ...this.db, cleaningLogs: [log, ...this.db.cleaningLogs] },
      { user: actor, action: 'create', entity: 'cleaning_log', entityId: log.id, details: log.area }
    );
  }

  async upsertBudget(budget: Budget, actor: User | null): Promise<KitchenDatabase> {
    requirePermission(actor, 'finance:write');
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
    requirePermission(actor, 'team:view');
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
    requirePermission(actor, 'team:view');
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
