import type { Ingredient, Recipe } from '../types';

export type BarcodeMatch =
  | { kind: 'ingredient'; item: Ingredient }
  | { kind: 'recipe'; item: Recipe }
  | null;

export function lookupBarcode(
  code: string,
  ingredients: Ingredient[],
  recipes: Recipe[]
): BarcodeMatch {
  const normalized = code.trim().toLowerCase();
  if (!normalized) return null;

  const ing = ingredients.find(
    (i) => i.barcode?.trim().toLowerCase() === normalized || i.sku?.trim().toLowerCase() === normalized
  );
  if (ing) return { kind: 'ingredient', item: ing };

  const rec = recipes.find((r) => r.barcode?.trim().toLowerCase() === normalized);
  if (rec) return { kind: 'recipe', item: rec };

  return null;
}

export function isBarcodeDetectorSupported(): boolean {
  return typeof window !== 'undefined' && 'BarcodeDetector' in window;
}
