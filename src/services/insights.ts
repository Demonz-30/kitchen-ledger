import type { PageId } from '../context/AppContext';
import type { KitchenDatabase } from '../types';
import type { CashFlowPoint, DonutSlice } from '../components/ui/Charts';
import { calculateFinancialSummary } from './finance';
import { getExpiringBatches, getIngredientValuation, getLowStockIngredients } from './inventory';
import { analyzeRecipeCost } from './recipes';
import { localDateISO, rupiah } from './units';

export interface SmartAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
  targetPage: PageId;
}

export interface KitchenInsights {
  pulseScore: number;
  pulseSummary: string;
  smartAlerts: SmartAlert[];
  cashFlow7d: CashFlowPoint[];
  mealSlices: DonutSlice[];
  topValuedIngredients: Array<{ id: string; name: string; valuation: number }>;
  avgFoodCostPct: number;
  lowMarginRecipes: Array<{ id: string; name: string; marginPct: number; recommendedPrice: number }>;
  wasteRatePct: number;
  totalWasteCost: number;
}

const SLICE_COLORS = ['#8b5cf6', '#34d399', '#fbbf24', '#60a5fa', '#f43f5e'];

export function computeKitchenInsights(db: KitchenDatabase, todayISO: string = localDateISO()): KitchenInsights {
  const fin = calculateFinancialSummary(db);
  const lowStock = getLowStockIngredients(db.ingredients, db.batches);
  const expiring = getExpiringBatches(db.batches, 3, todayISO);
  const expired = expiring.filter((b) => b.daysLeft <= 0);
  const outOfRangeTemps = db.temperatureLogs.filter((t) => !t.inRange && t.timestamp.startsWith(todayISO));
  const todayChecklists = db.checklists.filter((c) => c.date === todayISO);
  const incompleteChecklists = todayChecklists.filter((c) => c.items.some((i) => !i.done));

  const deductions =
    lowStock.length * 6 +
    expired.length * 10 +
    (expiring.length - expired.length) * 4 +
    outOfRangeTemps.length * 12 +
    incompleteChecklists.length * 4 +
    (fin.cashBalance < 0 ? 10 : 0);

  const pulseScore = Math.max(0, Math.min(100, 100 - deductions));
  const pulseSummary =
    pulseScore >= 85
      ? 'Operasional dapur sangat sehat dan terkendali.'
      : pulseScore >= 60
        ? 'Perlu perhatian pada stok menipis atau kedaluwarsa.'
        : 'Kondisi kritis: segera tindak lanjuti peringatan prioritas.';

  const smartAlerts: SmartAlert[] = [];
  if (expired.length > 0) {
    smartAlerts.push({
      id: 'exp-critical',
      severity: 'critical',
      title: `${expired.length} batch sudah kedaluwarsa`,
      detail: 'Segera pisahkan atau catat waste di Inventaris.',
      targetPage: 'inventory',
    });
  }
  if (outOfRangeTemps.length > 0) {
    smartAlerts.push({
      id: 'temp-critical',
      severity: 'critical',
      title: `${outOfRangeTemps.length} log suhu di luar batas aman`,
      detail: outOfRangeTemps.map((t) => `${t.equipmentName} (${t.temperatureC}°C)`).join(', '),
      targetPage: 'safety',
    });
  }
  if (lowStock.length > 0) {
    smartAlerts.push({
      id: 'low-stock',
      severity: 'warning',
      title: `${lowStock.length} bahan di bawah stok minimum`,
      detail: lowStock.slice(0, 3).map((x) => x.ingredient.name).join(', '),
      targetPage: 'procurement',
    });
  }
  if (fin.outstandingTotal > 0) {
    smartAlerts.push({
      id: 'talangan',
      severity: 'info',
      title: `Talangan belum diganti: ${rupiah(fin.outstandingTotal)}`,
      detail: 'Tinjau riwayat penggantian di Keuangan & Kas.',
      targetPage: 'finance',
    });
  }
  if (todayChecklists.length === 0) {
    smartAlerts.push({
      id: 'checklist-missing',
      severity: 'info',
      title: 'Belum ada checklist harian hari ini',
      detail: 'Buat checklist pembukaan atau penutupan dapur.',
      targetPage: 'team',
    });
  }

  // Last 7 days cash flow from actual transactions
  const cashFlow7d: CashFlowPoint[] = [];
  const baseDate = new Date(`${todayISO}T00:00:00`);
  for (let i = 6; i >= 0; i--) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() - i);
    const iso = localDateISO(d);
    const dayTxs = db.transactions.filter((t) => t.date === iso);
    cashFlow7d.push({
      label: iso.slice(5),
      income: dayTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
      expense: dayTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    });
  }

  // Meal breakdown donut
  const mealTotals = new Map<string, number>();
  for (const t of db.transactions) {
    if (t.type !== 'expense') continue;
    const key = t.meal || 'Umum';
    mealTotals.set(key, (mealTotals.get(key) || 0) + t.amount);
  }
  const mealSlices: DonutSlice[] = Array.from(mealTotals.entries()).map(([label, value], idx) => ({
    label,
    value,
    color: SLICE_COLORS[idx % SLICE_COLORS.length],
  }));

  // Top valued ingredients
  const topValuedIngredients = db.ingredients
    .map((ing) => ({
      id: ing.id,
      name: ing.name,
      valuation: getIngredientValuation(db.batches, ing.id),
    }))
    .filter((x) => x.valuation > 0)
    .sort((a, b) => b.valuation - a.valuation)
    .slice(0, 5);

  // Recipe food-cost & margin intelligence
  const recipeAnalyses = db.recipes.map((r) => ({
    recipe: r,
    analysis: analyzeRecipeCost(r, db.ingredients, db.batches),
  }));
  const pricedRecipes = recipeAnalyses.filter((x) => x.recipe.sellingPrice > 0);
  const avgFoodCostPct =
    pricedRecipes.length > 0
      ? Number(
          (
            pricedRecipes.reduce(
              (s, x) => s + (x.analysis.costPerPortion / x.recipe.sellingPrice) * 100,
              0
            ) / pricedRecipes.length
          ).toFixed(1)
        )
      : 0;
  const lowMarginRecipes = pricedRecipes
    .filter((x) => x.analysis.currentMarginPct < x.recipe.targetMarginPct)
    .map((x) => ({
      id: x.recipe.id,
      name: x.recipe.name,
      marginPct: x.analysis.currentMarginPct,
      recommendedPrice: x.analysis.recommendedPrice,
    }));

  const produced = db.productions.reduce((s, p) => s + p.actualPortions, 0);
  const wasted = db.productions.reduce((s, p) => s + p.wastePortions, 0);
  const wasteRatePct = produced > 0 ? Number(((wasted / produced) * 100).toFixed(1)) : 0;

  return {
    pulseScore,
    pulseSummary,
    smartAlerts,
    cashFlow7d,
    mealSlices,
    topValuedIngredients,
    avgFoodCostPct,
    lowMarginRecipes,
    wasteRatePct,
    totalWasteCost: fin.wasteCost,
  };
}
