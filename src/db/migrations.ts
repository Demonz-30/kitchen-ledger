import type {
  AppearanceSettings,
  AuditLog,
  Budget,
  Checklist,
  CleaningLog,
  Ingredient,
  InventoryBatch,
  InvitationCode,
  KitchenDatabase,
  KitchenIdentity,
  KitchenTask,
  NotificationPreferences,
  OrganizationProfile,
  ProductionPlan,
  PurchaseOrder,
  Recipe,
  Reimbursement,
  ReminderItem,
  Role,
  ShoppingListItem,
  StockMovement,
  StockOpname,
  Supplier,
  TemperatureLog,
  Transaction,
  User,
} from '../types';
import { parseRupiah } from '../services/units';
import { CURRENT_SCHEMA_VERSION, DEFAULT_APPEARANCE, createEmptyDatabase } from './defaults';

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function asString(value: unknown, fallback = '', maxLength = 2000): string {
  return typeof value === 'string' ? value.slice(0, maxLength) : fallback;
}

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const n = finiteNumber(value, fallback);
  return Math.min(max, Math.max(min, n));
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

function normalizeAppearance(raw: unknown): AppearanceSettings {
  const source = asRecord(raw) || {};
  const next: AppearanceSettings = {
    theme: isOneOf(source.theme, ['dark', 'light', 'system', 'oled', 'scheduled'] as const)
      ? source.theme
      : DEFAULT_APPEARANCE.theme,
    scheduleStart: /^([01]\d|2[0-3]):[0-5]\d$/.test(asString(source.scheduleStart))
      ? asString(source.scheduleStart)
      : DEFAULT_APPEARANCE.scheduleStart,
    scheduleEnd: /^([01]\d|2[0-3]):[0-5]\d$/.test(asString(source.scheduleEnd))
      ? asString(source.scheduleEnd)
      : DEFAULT_APPEARANCE.scheduleEnd,
    accentColor: /^#[0-9a-f]{6}$/i.test(asString(source.accentColor))
      ? asString(source.accentColor)
      : DEFAULT_APPEARANCE.accentColor,
    glassIntensity: clamp(source.glassIntensity, 15, 95, DEFAULT_APPEARANCE.glassIntensity),
    blurStrength: clamp(source.blurStrength, 0, 36, DEFAULT_APPEARANCE.blurStrength),
    animations: typeof source.animations === 'boolean' ? source.animations : DEFAULT_APPEARANCE.animations,
    density: isOneOf(source.density, ['compact', 'comfortable', 'spacious'] as const)
      ? source.density
      : DEFAULT_APPEARANCE.density,
    reducedMotion:
      typeof source.reducedMotion === 'boolean' ? source.reducedMotion : DEFAULT_APPEARANCE.reducedMotion,
    highContrast:
      typeof source.highContrast === 'boolean' ? source.highContrast : DEFAULT_APPEARANCE.highContrast,
    fontScale: clamp(source.fontScale, 0.85, 1.25, DEFAULT_APPEARANCE.fontScale),
  };
  if (isOneOf(source.operationMode, ['household', 'culinary', 'community'] as const)) {
    next.operationMode = source.operationMode;
  }
  if (typeof source.kitchenName === 'string') next.kitchenName = source.kitchenName.slice(0, 120);
  if (isOneOf(source.language, ['id', 'en'] as const)) next.language = source.language;
  return next;
}

function isSafeImageDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 4 * 1024 * 1024 &&
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
  );
}

function normalizeIdentity(raw: unknown): KitchenIdentity | undefined {
  const source = asRecord(raw);
  if (!source) return undefined;
  const identity: KitchenIdentity = { name: asString(source.name, 'Kitchen Ledger', 120) };
  if (typeof source.category === 'string') identity.category = source.category.slice(0, 120);
  if (typeof source.contact === 'string') identity.contact = source.contact.slice(0, 200);
  if (typeof source.address === 'string') identity.address = source.address.slice(0, 500);
  if (typeof source.description === 'string') identity.description = source.description.slice(0, 1000);
  if (isSafeImageDataUrl(source.logoDataUrl)) identity.logoDataUrl = source.logoDataUrl;
  if (isSafeImageDataUrl(source.coverDataUrl)) identity.coverDataUrl = source.coverDataUrl;
  return identity;
}

function normalizeOrganization(raw: unknown): OrganizationProfile | undefined {
  const source = asRecord(raw);
  if (!source) return undefined;
  const id = asString(source.id, '', 120);
  const name = asString(source.name, '', 160);
  if (!id || !name) return undefined;
  return {
    id,
    name,
    mode: isOneOf(source.mode, ['household', 'culinary', 'community'] as const)
      ? source.mode
      : 'culinary',
    ownerId: asString(source.ownerId, 'owner', 120),
    createdAt: asString(source.createdAt, new Date().toISOString(), 64),
    identity: normalizeIdentity(source.identity),
  };
}

function normalizeNotificationPrefs(raw: unknown): NotificationPreferences | undefined {
  const source = asRecord(raw);
  if (!source) return undefined;
  return {
    enabled: typeof source.enabled === 'boolean' ? source.enabled : true,
    sound: isOneOf(source.sound, ['chime', 'bell', 'soft', 'none'] as const) ? source.sound : 'chime',
    lowStockAlert: typeof source.lowStockAlert === 'boolean' ? source.lowStockAlert : true,
    expiryAlert: typeof source.expiryAlert === 'boolean' ? source.expiryAlert : true,
    tempAlert: typeof source.tempAlert === 'boolean' ? source.tempAlert : true,
  };
}

function normalizeInvitations(raw: unknown): InvitationCode[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const roles: readonly Role[] = ['owner', 'admin', 'manager', 'chef', 'purchaser', 'staff'];
  return raw
    .map((item): InvitationCode | null => {
      const source = asRecord(item);
      if (!source) return null;
      const id = asString(source.id, '', 120);
      const code = asString(source.code, '', 40);
      if (!id || !code || !isOneOf(source.role, roles)) return null;
      const invite: InvitationCode = {
        id,
        code,
        role: source.role,
        createdBy: asString(source.createdBy, 'System', 120),
        createdAt: asString(source.createdAt, '', 64),
        expiresAt: asString(source.expiresAt, '', 64),
        revoked: Boolean(source.revoked),
      };
      if (typeof source.usedBy === 'string') invite.usedBy = source.usedBy.slice(0, 120);
      if (typeof source.usedAt === 'string') invite.usedAt = source.usedAt.slice(0, 64);
      return invite;
    })
    .filter((item): item is InvitationCode => item !== null);
}

function normalizeReminders(raw: unknown): ReminderItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .map((item): ReminderItem | null => {
      const source = asRecord(item);
      if (!source) return null;
      const id = asString(source.id, '', 120);
      const title = asString(source.title, '', 240);
      if (!id || !title) return null;
      const reminder: ReminderItem = {
        id,
        title,
        dueDate: asString(source.dueDate, '', 32),
        done: Boolean(source.done),
      };
      if (typeof source.createdBy === 'string') reminder.createdBy = source.createdBy.slice(0, 120);
      return reminder;
    })
    .filter((item): item is ReminderItem => item !== null);
}

function normalizeUsers(raw: unknown): User[] {
  if (!Array.isArray(raw)) return [];
  const roles: readonly Role[] = ['owner', 'admin', 'manager', 'chef', 'purchaser', 'staff'];
  return raw
    .map((item): User | null => {
      const source = asRecord(item);
      if (!source) return null;
      const id = asString(source.id, '', 120);
      const name = asString(source.name, '', 120);
      if (!id || !name || !isOneOf(source.role, roles)) return null;
      return {
        id,
        name,
        role: source.role,
        pinHash: asString(source.pinHash, '', 512),
        salt: asString(source.salt, '', 256),
        active: typeof source.active === 'boolean' ? source.active : false,
        createdAt: asString(source.createdAt, '', 64),
      };
    })
    .filter((item): item is User => item !== null);
}

function sanitizeReceiptRef(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 8 * 1024 * 1024) return undefined;
  if (value.startsWith('native:receipts/') && !value.includes('..')) return value;
  if (/^data:image\/(png|jpeg|webp);base64,/.test(value)) return value;
  if (/^photos\/[A-Za-z0-9._-]+$/.test(value) && !value.includes('..')) return value;
  return undefined;
}

function normalizeReimbursements(raw: unknown, txId: string, txDate: string): Reimbursement[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .map((item, index): Reimbursement | null => {
      const source = asRecord(item);
      if (!source) return null;
      const amount = parseRupiah(finiteNumber(source.amount));
      if (amount <= 0) return null;
      return {
        id: asString(source.id, `${txId}-r${index}`, 120),
        transactionId: asString(source.transactionId, txId, 120),
        date: asString(source.date, txDate, 32),
        amount,
        note: asString(source.note, '', 500),
      };
    })
    .filter((item): item is Reimbursement => item !== null);
}

export function normalizeLegacyTransaction(raw: Partial<Transaction>): Transaction {
  const type = raw.type || 'expense';
  const id = String(raw.id || Date.now().toString(36));
  const date = String(raw.date || '');
  const personalAmount = parseRupiah(raw.personalAmount || 0);
  const reimbursedAmount =
    raw.reimbursedAmount != null
      ? parseRupiah(raw.reimbursedAmount)
      : raw.reimbursed
        ? personalAmount
        : 0;
  const reimbursementDate = typeof raw.reimbursementDate === 'string' ? raw.reimbursementDate : undefined;
  const photo = sanitizeReceiptRef(raw.photo);
  const photos = Array.isArray(raw.photos)
    ? raw.photos.map(sanitizeReceiptRef).filter((item): item is string => Boolean(item))
    : undefined;

  return {
    id,
    type,
    date,
    amount: parseRupiah(raw.amount || 0),
    note: typeof raw.note === 'string' ? raw.note : '',
    source: typeof raw.source === 'string' ? raw.source : undefined,
    store: typeof raw.store === 'string' ? raw.store : undefined,
    meal: type === 'expense' ? raw.meal || 'Umum' : raw.meal,
    category: typeof raw.category === 'string' ? raw.category : undefined,
    items: Array.isArray(raw.items)
      ? raw.items
          .filter((item) => Boolean(asRecord(item)))
          .map((item) => ({
            name: asString(item.name, '', 300),
            qty: finiteNumber(item.qty, 0),
            unit: asString(item.unit, 'pcs', 40),
            price: parseRupiah(finiteNumber(item.price, 0)),
          }))
      : undefined,
    pricing: raw.pricing === 'unit' || raw.pricing === 'total' ? raw.pricing : undefined,
    extra: raw.extra != null ? parseRupiah(raw.extra) : undefined,
    photo,
    photos,
    funding: type === 'expense' ? raw.funding || 'Ustadz' : raw.funding,
    personalAmount,
    reimbursed: Boolean(raw.reimbursed || (personalAmount > 0 && reimbursedAmount >= personalAmount)),
    reimbursedAmount,
    reimbursementDate,
    reimbursements: normalizeReimbursements(raw.reimbursements, id, date),
    isInventoryPurchase: Boolean(raw.isInventoryPurchase),
    purchaseOrderId: typeof raw.purchaseOrderId === 'string' ? raw.purchaseOrderId : undefined,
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
      transactions: raw
        .filter((item) => Boolean(asRecord(item)))
        .map((item) => normalizeLegacyTransaction(item as Partial<Transaction>)),
    };
  }

  if (typeof raw !== 'object') return base;
  const obj = raw as Partial<KitchenDatabase> & { transactions?: Partial<Transaction>[] };
  const organizations = Array.isArray(obj.organizations)
    ? obj.organizations
        .map(normalizeOrganization)
        .filter((item): item is OrganizationProfile => Boolean(item))
    : undefined;
  const activeOrganizationId =
    typeof obj.activeOrganizationId === 'string' ? obj.activeOrganizationId : undefined;
  const organization = normalizeOrganization(obj.organization);
  const invitations = normalizeInvitations(obj.invitations);
  const reminders = normalizeReminders(obj.reminders);
  const notificationPrefs = normalizeNotificationPrefs(obj.notificationPrefs);

  const migrated: KitchenDatabase = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appearance: normalizeAppearance(obj.appearance),
    users: normalizeUsers(obj.users),
    auditLogs: Array.isArray(obj.auditLogs) ? (obj.auditLogs as AuditLog[]) : [],
    ingredients: Array.isArray(obj.ingredients) ? (obj.ingredients as Ingredient[]) : [],
    batches: Array.isArray(obj.batches) ? (obj.batches as InventoryBatch[]) : [],
    movements: Array.isArray(obj.movements) ? (obj.movements as StockMovement[]) : [],
    opnames: Array.isArray(obj.opnames) ? (obj.opnames as StockOpname[]) : [],
    recipes: Array.isArray(obj.recipes) ? (obj.recipes as Recipe[]) : [],
    suppliers: Array.isArray(obj.suppliers) ? (obj.suppliers as Supplier[]) : [],
    purchaseOrders: Array.isArray(obj.purchaseOrders) ? (obj.purchaseOrders as PurchaseOrder[]) : [],
    shoppingList: Array.isArray(obj.shoppingList) ? (obj.shoppingList as ShoppingListItem[]) : [],
    productions: Array.isArray(obj.productions) ? (obj.productions as ProductionPlan[]) : [],
    transactions: Array.isArray(obj.transactions)
      ? obj.transactions
          .filter((item) => Boolean(asRecord(item)))
          .map((item) => normalizeLegacyTransaction(item))
      : [],
    budgets: Array.isArray(obj.budgets) ? (obj.budgets as Budget[]) : [],
    temperatureLogs: Array.isArray(obj.temperatureLogs)
      ? (obj.temperatureLogs as TemperatureLog[])
      : [],
    cleaningLogs: Array.isArray(obj.cleaningLogs) ? (obj.cleaningLogs as CleaningLog[]) : [],
    checklists: Array.isArray(obj.checklists) ? (obj.checklists as Checklist[]) : [],
    tasks: Array.isArray(obj.tasks) ? (obj.tasks as KitchenTask[]) : [],
  };
  if (organization) migrated.organization = organization;
  if (organizations) migrated.organizations = organizations;
  if (activeOrganizationId) migrated.activeOrganizationId = activeOrganizationId;
  if (invitations) migrated.invitations = invitations;
  if (reminders) migrated.reminders = reminders;
  if (notificationPrefs) migrated.notificationPrefs = notificationPrefs;
  return migrated;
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
