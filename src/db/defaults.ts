import type { AppearanceSettings, KitchenDatabase } from '../types';

export const CURRENT_SCHEMA_VERSION = 4;

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  theme: 'dark',
  scheduleStart: '18:00',
  scheduleEnd: '06:00',
  accentColor: '#8b5cf6',
  glassIntensity: 68,
  blurStrength: 18,
  animations: true,
  density: 'comfortable',
  reducedMotion: false,
  highContrast: false,
  fontScale: 1,
};

export function createEmptyDatabase(): KitchenDatabase {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appearance: { ...DEFAULT_APPEARANCE },
    users: [],
    auditLogs: [],
    ingredients: [],
    batches: [],
    movements: [],
    opnames: [],
    recipes: [],
    suppliers: [],
    purchaseOrders: [],
    shoppingList: [],
    productions: [],
    transactions: [],
    budgets: [],
    temperatureLogs: [],
    cleaningLogs: [],
    checklists: [],
    tasks: [],
  };
}
