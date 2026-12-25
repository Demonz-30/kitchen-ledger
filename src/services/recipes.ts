import type { Ingredient, InventoryBatch, Recipe } from '../types';
import { getAverageUnitCost } from './inventory';
import { convertUnit } from './units';

export interface RecipeCostAnalysis {
  totalCost: number;
  costPerPortion: number;
  currentMarginPct: number;
  recommendedPrice: number;
  profitPerPortion: number;
  missingIngredients: string[];
}

export function analyzeRecipeCost(
  recipe: Recipe,
  ingredients: Ingredient[],
  batches: InventoryBatch[]
): RecipeCostAnalysis {
  const ingMap = new Map(ingredients.map((i) => [i.id, i]));
  let totalCost = 0;
  const missingIngredients: string[] = [];

  for (const line of recipe.ingredients) {
    const ing = ingMap.get(line.ingredientId);
    if (!ing) {
      missingIngredients.push(line.ingredientId);
      continue;
    }
    try {
      const convertedQty = convertUnit(line.quantity, line.unit, ing.unit);
      const unitCost = getAverageUnitCost(batches, ing);
      totalCost += convertedQty * unitCost;
    } catch {
      // Fallback 1:1 if incompatible units were entered
      const unitCost = getAverageUnitCost(batches, ing);
      totalCost += line.quantity * unitCost;
    }
  }

  const portions = Math.max(1, recipe.portions || 1);
  const costPerPortion = totalCost / portions;
  const sellingPrice = Math.max(0, recipe.sellingPrice || 0);
  const profitPerPortion = sellingPrice - costPerPortion;
  const currentMarginPct =
    sellingPrice > 0 ? Number(((profitPerPortion / sellingPrice) * 100).toFixed(1)) : 0;

  const targetMargin = Math.min(95, Math.max(0, recipe.targetMarginPct || 60));
  const rawRecommended =
    targetMargin < 100 ? costPerPortion / (1 - targetMargin / 100) : costPerPortion * 2;
  // Round up to nearest Rp 500 for clean menu pricing
  const recommendedPrice = rawRecommended > 0 ? Math.ceil(rawRecommended / 500) * 500 : 0;

  return {
    totalCost,
    costPerPortion,
    currentMarginPct,
    recommendedPrice,
    profitPerPortion,
    missingIngredients,
  };
}
