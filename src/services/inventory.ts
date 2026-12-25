import type {
  Ingredient,
  InventoryBatch,
  ShoppingListItem,
  StockMovement,
  StockOpname,
  StockOpnameEntry,
} from '../types';
import { createId, localDateISO } from './units';

export function getIngredientStock(batches: InventoryBatch[], ingredientId: string): number {
  return batches
    .filter((b) => b.ingredientId === ingredientId && b.quantityRemaining > 0)
    .reduce((sum, b) => sum + b.quantityRemaining, 0);
}

export function getIngredientValuation(batches: InventoryBatch[], ingredientId: string): number {
  return batches
    .filter((b) => b.ingredientId === ingredientId && b.quantityRemaining > 0)
    .reduce((sum, b) => sum + b.quantityRemaining * b.unitCost, 0);
}

export function getTotalInventoryValuation(batches: InventoryBatch[]): number {
  return batches
    .filter((b) => b.quantityRemaining > 0)
    .reduce((sum, b) => sum + b.quantityRemaining * b.unitCost, 0);
}

export function getAverageUnitCost(
  batches: InventoryBatch[],
  ingredient: Ingredient | undefined
): number {
  if (!ingredient) return 0;
  const stock = getIngredientStock(batches, ingredient.id);
  if (stock > 0) {
    return getIngredientValuation(batches, ingredient.id) / stock;
  }
  return ingredient.defaultCostPerUnit || 0;
}

export interface FIFOConsumeResult {
  updatedBatches: InventoryBatch[];
  movements: StockMovement[];
  totalCost: number;
  consumedQty: number;
  shortfall: number;
}

export function consumeFIFO(
  batches: InventoryBatch[],
  ingredientId: string,
  qtyNeeded: number,
  options: {
    type?: 'production' | 'waste' | 'adjustment' | 'opname';
    date?: string;
    referenceId?: string;
    note?: string;
    userId?: string;
  } = {}
): FIFOConsumeResult {
  if (qtyNeeded <= 0) {
    return { updatedBatches: batches, movements: [], totalCost: 0, consumedQty: 0, shortfall: 0 };
  }

  const movementType = options.type || 'production';
  const date = options.date || localDateISO();
  const note = options.note || 'Konsumsi FIFO';

  const eligible = batches
    .filter((b) => b.ingredientId === ingredientId && b.quantityRemaining > 0)
    .sort((a, b) => {
      const dateCmp = a.receivedDate.localeCompare(b.receivedDate);
      if (dateCmp !== 0) return dateCmp;
      if (a.expiryDate && b.expiryDate) return a.expiryDate.localeCompare(b.expiryDate);
      return 0;
    });

  let remainingToConsume = qtyNeeded;
  let totalCost = 0;
  let consumedQty = 0;
  const deductions = new Map<string, number>();
  const movements: StockMovement[] = [];

  for (const batch of eligible) {
    if (remainingToConsume <= 1e-9) break;
    const take = Math.min(batch.quantityRemaining, remainingToConsume);
    const cost = take * batch.unitCost;
    deductions.set(batch.id, take);
    remainingToConsume -= take;
    consumedQty += take;
    totalCost += cost;

    movements.push({
      id: createId(),
      ingredientId,
      batchId: batch.id,
      type: movementType,
      quantity: -take,
      unitCost: batch.unitCost,
      totalCost: cost,
      date,
      referenceId: options.referenceId,
      note: `${note} (${batch.batchCode})`,
      userId: options.userId,
    });
  }

  const updatedBatches = batches.map((b) => {
    const taken = deductions.get(b.id);
    if (!taken) return b;
    return {
      ...b,
      quantityRemaining: Math.max(0, Number((b.quantityRemaining - taken).toFixed(6))),
    };
  });

  return {
    updatedBatches,
    movements,
    totalCost,
    consumedQty,
    shortfall: Math.max(0, Number(remainingToConsume.toFixed(6))),
  };
}

export function getExpiringBatches(
  batches: InventoryBatch[],
  daysThreshold = 3,
  todayISO: string = localDateISO()
): Array<InventoryBatch & { daysLeft: number }> {
  const todayMs = new Date(`${todayISO}T00:00:00`).getTime();
  return batches
    .filter((b) => b.quantityRemaining > 0 && Boolean(b.expiryDate))
    .map((b) => {
      const expMs = new Date(`${b.expiryDate}T00:00:00`).getTime();
      const daysLeft = Math.ceil((expMs - todayMs) / (1000 * 60 * 60 * 24));
      return { ...b, daysLeft };
    })
    .filter((b) => b.daysLeft <= daysThreshold)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

export function getLowStockIngredients(
  ingredients: Ingredient[],
  batches: InventoryBatch[]
): Array<{ ingredient: Ingredient; currentStock: number }> {
  return ingredients
    .map((ingredient) => ({
      ingredient,
      currentStock: getIngredientStock(batches, ingredient.id),
    }))
    .filter((entry) => entry.currentStock <= entry.ingredient.minStock);
}

export function generateAutoShoppingList(
  ingredients: Ingredient[],
  batches: InventoryBatch[],
  existing: ShoppingListItem[]
): ShoppingListItem[] {
  const manualItems = existing.filter((i) => i.source === 'manual');
  const low = getLowStockIngredients(ingredients, batches);
  const autoItems: ShoppingListItem[] = low.map(({ ingredient, currentStock }) => {
    const target = Math.max(ingredient.minStock * 2 - currentStock, ingredient.minStock || 1);
    const prev = existing.find((e) => e.ingredientId === ingredient.id && e.source === 'auto');
    return {
      id: prev?.id || createId(),
      ingredientId: ingredient.id,
      neededQty: Number(target.toFixed(2)),
      unit: ingredient.unit,
      checked: prev?.checked ?? false,
      source: 'auto',
    };
  });
  return [...autoItems, ...manualItems];
}

export function performStockOpname(
  ingredients: Ingredient[],
  batches: InventoryBatch[],
  actualCounts: Record<string, number>,
  date: string,
  note: string,
  userId?: string
): {
  opname: StockOpname;
  updatedBatches: InventoryBatch[];
  movements: StockMovement[];
} {
  let workingBatches = [...batches];
  const entries: StockOpnameEntry[] = [];
  const movements: StockMovement[] = [];
  let totalVarianceCost = 0;

  for (const ing of ingredients) {
    if (actualCounts[ing.id] === undefined) continue;
    const systemQty = getIngredientStock(workingBatches, ing.id);
    const actualQty = Math.max(0, Number(actualCounts[ing.id]));
    const variance = Number((actualQty - systemQty).toFixed(6));
    const avgCost = getAverageUnitCost(workingBatches, ing);
    let varianceCost = variance * avgCost;

    if (variance < -1e-6) {
      const consumed = consumeFIFO(workingBatches, ing.id, Math.abs(variance), {
        type: 'opname',
        date,
        note: `Opname selisih kurang: ${note || 'Penyesuaian'}`,
        userId,
      });
      workingBatches = consumed.updatedBatches;
      movements.push(...consumed.movements);
      varianceCost = -consumed.totalCost;
    } else if (variance > 1e-6) {
      const newBatch: InventoryBatch = {
        id: createId(),
        ingredientId: ing.id,
        batchCode: `OPN-${date.replace(/-/g, '')}`,
        quantityInitial: variance,
        quantityRemaining: variance,
        unitCost: avgCost,
        receivedDate: date,
      };
      workingBatches.push(newBatch);
      movements.push({
        id: createId(),
        ingredientId: ing.id,
        batchId: newBatch.id,
        type: 'opname',
        quantity: variance,
        unitCost: avgCost,
        totalCost: variance * avgCost,
        date,
        note: `Opname selisih lebih: ${note || 'Penyesuaian'}`,
        userId,
      });
      varianceCost = variance * avgCost;
    }

    totalVarianceCost += varianceCost;
    entries.push({
      ingredientId: ing.id,
      systemQty,
      actualQty,
      variance,
      varianceCost,
    });
  }

  return {
    opname: {
      id: createId(),
      date,
      entries,
      totalVarianceCost,
      note,
      userId,
    },
    updatedBatches: workingBatches,
    movements,
  };
}
