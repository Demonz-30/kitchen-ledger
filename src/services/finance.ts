import type { Funding, KitchenDatabase, Transaction } from '../types';
import { getTotalInventoryValuation } from './inventory';

export interface FinancialSummary {
  totalIncome: number;
  totalExpenseCash: number;
  inventoryPurchases: number;
  operatingExpenses: number;
  cogs: number;
  wasteCost: number;
  grossProfit: number;
  netProfit: number;
  cashBalance: number;
  inventoryValuation: number;
  personalTotal: number;
  reimbursedTotal: number;
  outstandingTotal: number;
  ustadzBalance: number;
}

export function getTransactionReimbursed(tx: Transaction): number {
  if (tx.reimbursements && tx.reimbursements.length > 0) {
    return tx.reimbursements.reduce((sum, r) => sum + r.amount, 0);
  }
  if (tx.reimbursedAmount != null) return tx.reimbursedAmount;
  return tx.reimbursed ? tx.personalAmount || 0 : 0;
}

export interface FundingValidationInput {
  funding: Funding | undefined;
  total: number;
  personalAmount: number;
  previousReimbursed: number;
  newReimbursement: number;
}

/** Enforces funding invariants and guarantees reimbursements never exceed the personal advance. */
export function validatePersonalFunding(input: FundingValidationInput): string | null {
  const { funding, total, personalAmount, previousReimbursed, newReimbursement } = input;
  if (!Number.isFinite(total) || total <= 0) return 'Total pengeluaran harus lebih dari 0.';
  if (!Number.isFinite(personalAmount) || personalAmount < 0 || personalAmount > total) {
    return 'Nominal talangan pribadi harus antara 0 dan total pengeluaran.';
  }
  if (funding === 'Ustadz' && personalAmount !== 0) {
    return 'Sumber dana Ustadz tidak boleh memiliki talangan pribadi.';
  }
  if (funding === 'Pribadi' && personalAmount !== total) {
    return 'Sumber dana Pribadi harus menalangi seluruh total pengeluaran.';
  }
  if (funding === 'Gabungan' && (personalAmount === 0 || personalAmount >= total)) {
    return 'Sumber dana Gabungan memerlukan talangan pribadi lebih dari 0 dan kurang dari total.';
  }
  if (!Number.isFinite(previousReimbursed) || previousReimbursed < 0) {
    return 'Riwayat penggantian tidak valid.';
  }
  if (previousReimbursed > personalAmount) {
    return 'Talangan pribadi tidak boleh lebih kecil dari penggantian yang sudah tercatat.';
  }
  if (!Number.isFinite(newReimbursement) || newReimbursement < 0) {
    return 'Nominal penggantian baru tidak valid.';
  }
  if (newReimbursement > personalAmount - previousReimbursed) {
    return 'Penggantian baru melebihi sisa talangan pribadi.';
  }
  return null;
}

/**
 * Computes financial metrics WITHOUT double-counting inventory:
 * - Inventory purchases (`isInventoryPurchase: true`) affect Cash Flow & Inventory Valuation, NOT immediate P&L expenses.
 * - Actual COGS & Waste come from FIFO StockMovements (`production` and `waste`).
 * - Non-inventory expenses (`!isInventoryPurchase`) count as Operating Expenses in P&L.
 */
export function calculateFinancialSummary(
  db: KitchenDatabase,
  range?: { from?: string; to?: string }
): FinancialSummary {
  const inRange = (date: string) => {
    if (range?.from && date < range.from) return false;
    if (range?.to && date > range.to) return false;
    return true;
  };

  const txs = db.transactions.filter((t) => inRange(t.date));
  const movements = db.movements.filter((m) => inRange(m.date));

  const totalIncome = txs
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const expenses = txs.filter((t) => t.type === 'expense');
  const totalExpenseCash = expenses.reduce((sum, t) => sum + t.amount, 0);

  const inventoryPurchases = expenses
    .filter((t) => Boolean(t.isInventoryPurchase))
    .reduce((sum, t) => sum + t.amount, 0);

  const operatingExpenses = expenses
    .filter((t) => !t.isInventoryPurchase)
    .reduce((sum, t) => sum + t.amount, 0);

  const productionCost = movements
    .filter((m) => m.type === 'production')
    .reduce((sum, m) => sum + m.totalCost, 0);

  const wasteCost = movements
    .filter((m) => m.type === 'waste')
    .reduce((sum, m) => sum + m.totalCost, 0);

  const cogs = productionCost + wasteCost;
  const grossProfit = totalIncome - cogs;
  const netProfit = grossProfit - operatingExpenses;
  const cashBalance = totalIncome - totalExpenseCash;
  const inventoryValuation = getTotalInventoryValuation(db.batches);

  const personalTotal = expenses.reduce((sum, t) => sum + (t.personalAmount || 0), 0);
  const reimbursedTotal = expenses.reduce((sum, t) => sum + getTransactionReimbursed(t), 0);
  const outstandingTotal = personalTotal - reimbursedTotal;
  const ustadzBalance = totalIncome - totalExpenseCash + personalTotal;

  return {
    totalIncome,
    totalExpenseCash,
    inventoryPurchases,
    operatingExpenses,
    cogs,
    wasteCost,
    grossProfit,
    netProfit,
    cashBalance,
    inventoryValuation,
    personalTotal,
    reimbursedTotal,
    outstandingTotal,
    ustadzBalance,
  };
}
