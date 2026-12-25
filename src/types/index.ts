export type ThemeMode = 'dark' | 'light' | 'system' | 'oled' | 'scheduled';
export type DensityMode = 'compact' | 'comfortable' | 'spacious';
export type OperationMode = 'household' | 'culinary' | 'community';
export type Language = 'id' | 'en';
export type SoundPreset = 'chime' | 'bell' | 'soft' | 'none';

export type PageId =
  | 'dashboard'
  | 'inventory'
  | 'recipes'
  | 'procurement'
  | 'production'
  | 'finance'
  | 'safety'
  | 'team'
  | 'reports'
  | 'settings'
  | 'about'
  | 'support'
  | 'feedback'
  | 'privacy'
  | 'terms'
  | 'menu';

export interface AppearanceSettings {
  theme: ThemeMode;
  scheduleStart: string;
  scheduleEnd: string;
  accentColor: string;
  glassIntensity: number;
  blurStrength: number;
  animations: boolean;
  density: DensityMode;
  reducedMotion: boolean;
  highContrast: boolean;
  fontScale: number;
  operationMode?: OperationMode;
  kitchenName?: string;
  language?: Language;
}

export type Role = 'owner' | 'admin' | 'manager' | 'chef' | 'purchaser' | 'staff';

export interface KitchenIdentity {
  name: string;
  logoDataUrl?: string;
  coverDataUrl?: string;
  description?: string;
  category?: string;
  contact?: string;
  address?: string;
}

export interface OrganizationProfile {
  id: string;
  name: string;
  mode: OperationMode;
  ownerId: string;
  createdAt: string;
  identity?: KitchenIdentity;
}

export interface InvitationCode {
  id: string;
  code: string;
  role: Role;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  revoked: boolean;
  usedBy?: string;
  usedAt?: string;
}

export interface ReminderItem {
  id: string;
  title: string;
  dueDate: string;
  done: boolean;
  createdBy?: string;
}

export interface NotificationPreferences {
  enabled: boolean;
  sound: SoundPreset;
  lowStockAlert: boolean;
  expiryAlert: boolean;
  tempAlert: boolean;
}

export type Permission =
  | 'dashboard:view'
  | 'inventory:view'
  | 'inventory:write'
  | 'recipes:view'
  | 'recipes:write'
  | 'procurement:view'
  | 'procurement:write'
  | 'production:view'
  | 'production:write'
  | 'finance:view'
  | 'finance:write'
  | 'safety:view'
  | 'safety:write'
  | 'team:view'
  | 'team:manage'
  | 'reports:view'
  | 'settings:manage';

export interface User {
  id: string;
  name: string;
  role: Role;
  pinHash: string;
  salt: string;
  active: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  role: Role;
  action: string;
  entity: string;
  entityId?: string;
  details: string;
}

export type Unit = 'pcs' | 'kg' | 'gram' | 'liter' | 'ml' | 'pack' | 'tbsp' | 'tsp';

export interface Ingredient {
  id: string;
  name: string;
  sku?: string;
  barcode?: string;
  category: string;
  unit: Unit;
  minStock: number;
  allergens: string[];
  defaultCostPerUnit: number;
  storageLocation?: string;
  updatedAt: string;
}

export interface InventoryBatch {
  id: string;
  ingredientId: string;
  batchCode: string;
  quantityInitial: number;
  quantityRemaining: number;
  unitCost: number;
  receivedDate: string;
  expiryDate?: string;
  supplierId?: string;
  purchaseOrderId?: string;
}

export type StockMovementType = 'purchase' | 'production' | 'waste' | 'adjustment' | 'opname';

export interface StockMovement {
  id: string;
  ingredientId: string;
  batchId?: string;
  type: StockMovementType;
  quantity: number;
  unitCost: number;
  totalCost: number;
  date: string;
  referenceId?: string;
  note: string;
  userId?: string;
}

export interface StockOpnameEntry {
  ingredientId: string;
  systemQty: number;
  actualQty: number;
  variance: number;
  varianceCost: number;
}

export interface StockOpname {
  id: string;
  date: string;
  entries: StockOpnameEntry[];
  totalVarianceCost: number;
  note: string;
  userId?: string;
}

export interface RecipeIngredient {
  ingredientId: string;
  quantity: number;
  unit: Unit;
}

export interface Recipe {
  id: string;
  name: string;
  category: string;
  portions: number;
  prepMinutes: number;
  cookMinutes: number;
  ingredients: RecipeIngredient[];
  steps: string[];
  allergens: string[];
  targetMarginPct: number;
  sellingPrice: number;
  barcode?: string;
  notes?: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact: string;
  phone: string;
  category: string;
  leadTimeDays: number;
  notes?: string;
}

export type POStatus = 'draft' | 'ordered' | 'received' | 'cancelled';

export interface PurchaseOrderItem {
  ingredientId: string;
  quantity: number;
  unit: Unit;
  unitCost: number;
  expiryDate?: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  orderDate: string;
  expectedDate?: string;
  receivedDate?: string;
  status: POStatus;
  items: PurchaseOrderItem[];
  totalAmount: number;
  recordAsExpense: boolean;
  notes?: string;
}

export interface ShoppingListItem {
  id: string;
  ingredientId: string;
  neededQty: number;
  unit: Unit;
  checked: boolean;
  source: 'auto' | 'manual';
}

export type ProductionStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface ProductionPlan {
  id: string;
  recipeId: string;
  scheduledDate: string;
  meal: Meal;
  plannedPortions: number;
  actualPortions: number;
  leftoverPortions: number;
  wastePortions: number;
  wasteReason?: string;
  status: ProductionStatus;
  consumedCost: number;
  notes?: string;
}

export type Meal = 'Makan Pagi' | 'Makan Siang' | 'Makan Sore' | 'Umum';
export type Funding = 'Ustadz' | 'Pribadi' | 'Gabungan';

export interface LegacyItem {
  name: string;
  qty: number;
  unit: string;
  price: number;
}

export interface Reimbursement {
  id: string;
  transactionId: string;
  date: string;
  amount: number;
  note: string;
}

export interface Transaction {
  id: string;
  type: 'income' | 'expense' | 'reimbursement';
  date: string;
  amount: number;
  note: string;
  source?: string;
  store?: string;
  meal?: Meal;
  category?: string;
  items?: LegacyItem[];
  pricing?: 'total' | 'unit';
  extra?: number;
  photo?: string;
  photos?: string[];
  funding?: Funding;
  personalAmount?: number;
  reimbursed?: boolean;
  reimbursedAmount?: number;
  reimbursementDate?: string;
  reimbursements?: Reimbursement[];
  isInventoryPurchase?: boolean;
  purchaseOrderId?: string;
}

export interface Budget {
  id: string;
  category: string;
  month: string; // YYYY-MM
  limitAmount: number;
}

export interface TemperatureLog {
  id: string;
  equipmentName: string;
  zone: 'chiller' | 'freezer' | 'hot_hold' | 'ambient';
  temperatureC: number;
  minSafeC: number;
  maxSafeC: number;
  inRange: boolean;
  timestamp: string;
  recordedBy: string;
  note?: string;
}

export interface CleaningLog {
  id: string;
  area: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  completedAt: string;
  completedBy: string;
  verified: boolean;
  note?: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
  completedBy?: string;
  completedAt?: string;
}

export interface Checklist {
  id: string;
  title: string;
  type: 'opening' | 'closing' | 'shift';
  date: string;
  items: ChecklistItem[];
}

export interface KitchenTask {
  id: string;
  title: string;
  description?: string;
  assignedRole: Role;
  assigneeName?: string;
  dueDate: string;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in_progress' | 'done';
}

export interface KitchenDatabase {
  schemaVersion: number;
  appearance: AppearanceSettings;
  users: User[];
  auditLogs: AuditLog[];
  ingredients: Ingredient[];
  batches: InventoryBatch[];
  movements: StockMovement[];
  opnames: StockOpname[];
  recipes: Recipe[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  shoppingList: ShoppingListItem[];
  productions: ProductionPlan[];
  transactions: Transaction[];
  budgets: Budget[];
  temperatureLogs: TemperatureLog[];
  cleaningLogs: CleaningLog[];
  checklists: Checklist[];
  tasks: KitchenTask[];
  organization?: OrganizationProfile;
  organizations?: OrganizationProfile[];
  activeOrganizationId?: string;
  invitations?: InvitationCode[];
  reminders?: ReminderItem[];
  notificationPrefs?: NotificationPreferences;
}
