import type { Unit } from '../types';

export function createId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function localDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function localTimeHM(date: Date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function localDateTimeString(date: Date = new Date()): string {
  return `${localDateISO(date)} ${localTimeHM(date)}`;
}

export function rupiah(n: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(n) ? n : 0);
}

export function parseRupiah(value: string | number): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.round(value) : 0;
  }
  const digits = value.normalize('NFKC').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function formatNominalInput(value: string | number): string {
  if (value === '') return '';
  const n = parseRupiah(value);
  return n > 0 ? `Rp ${Math.round(n).toLocaleString('id-ID')}` : value === '0' ? 'Rp 0' : '';
}

export function parseQuantity(value: string): number {
  const normalized = value.trim().replace(',', '.');
  if (!normalized) return NaN;
  if (normalized.includes('/')) {
    const [numerator, denominator] = normalized.split('/').map(Number);
    return denominator && Number.isFinite(numerator) && Number.isFinite(denominator)
      ? numerator / denominator
      : NaN;
  }
  return Number(normalized);
}

export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return '';
  return String(Number(value.toFixed(4))).replace('.', ',');
}

export function unitLabel(unit: string): string {
  const names: Record<string, string> = {
    pcs: 'Pcs',
    kg: 'Kg',
    gram: 'Gram',
    liter: 'Liter',
    ml: 'ml',
    pack: 'Pack',
    tbsp: 'Sdm',
    tsp: 'Sdt',
  };
  return names[unit.toLowerCase()] || unit;
}

type Dimension = 'mass' | 'volume' | 'count';

const UNIT_FACTORS: Record<Unit, { dim: Dimension; toBase: number }> = {
  gram: { dim: 'mass', toBase: 1 },
  kg: { dim: 'mass', toBase: 1000 },
  ml: { dim: 'volume', toBase: 1 },
  liter: { dim: 'volume', toBase: 1000 },
  tsp: { dim: 'volume', toBase: 5 },
  tbsp: { dim: 'volume', toBase: 15 },
  pcs: { dim: 'count', toBase: 1 },
  pack: { dim: 'count', toBase: 1 },
};

export function canConvertUnit(from: Unit, to: Unit): boolean {
  if (from === to) return true;
  return UNIT_FACTORS[from].dim === UNIT_FACTORS[to].dim;
}

export function convertUnit(quantity: number, from: Unit, to: Unit): number {
  if (!Number.isFinite(quantity)) return 0;
  if (from === to) return quantity;
  const f = UNIT_FACTORS[from];
  const t = UNIT_FACTORS[to];
  if (f.dim !== t.dim) {
    throw new Error(`Incompatible units: cannot convert ${from} to ${to}`);
  }
  return (quantity * f.toBase) / t.toBase;
}
