import type { CurrencyCode, Recipe, Unit } from './types';
import { UNIT_INFO } from './units';

/**
 * Prix unitaires SAISIS par l'utilisateur (ou par l'administrateur comme référence datée).
 * MonMenu ne contient aucun prix de marché : sans saisie, aucun coût chiffré n'est affiché.
 */
export type PriceUnit = 'kg' | 'l' | 'piece' | 'botte' | 'gousse';
export interface PriceEntry {
  per: PriceUnit;
  amount: number;
  currency: CurrencyCode;
  updatedAt: string;
}
export type PriceBook = Record<string, PriceEntry>;

const PRICE_BASE: Record<PriceUnit, { dim: string; factor: number }> = {
  kg: { dim: 'mass', factor: 1000 },
  l: { dim: 'volume', factor: 1000 },
  piece: { dim: 'count', factor: 1 },
  botte: { dim: 'botte', factor: 1 },
  gousse: { dim: 'gousse', factor: 1 },
};

/** Coût d'une quantité d'ingrédient, ou null si aucun prix compatible n'est connu. */
export function ingredientCost(ingredientId: string, quantity: number, unit: Unit, prices: PriceBook, currency: CurrencyCode): number | null {
  if (unit === 'qs' || unit === 'pincee') return 0; // quantités négligeables
  const p = prices[ingredientId];
  if (!p || p.currency !== currency) return null;
  const u = UNIT_INFO[unit];
  const base = PRICE_BASE[p.per];
  if (u.dim !== base.dim) return null;
  return ((quantity * u.factor) / base.factor) * p.amount;
}

export interface CostEstimate {
  amount: number;
  /** Ingrédients obligatoires sans prix renseigné. */
  missing: string[];
  complete: boolean;
}

export function recipeCost(r: Recipe, householdSize: number, prices: PriceBook, currency: CurrencyCode, staples: Set<string> = new Set()): CostEstimate {
  const factor = householdSize / r.servings;
  let amount = 0;
  const missing: string[] = [];
  for (const ri of r.ingredients) {
    if (ri.optional || ri.ingredientId === 'eau') continue;
    const c = ingredientCost(ri.ingredientId, ri.quantity * factor, ri.unit, prices, currency);
    if (c === null) {
      if (!staples.has(ri.ingredientId)) missing.push(ri.ingredientId);
    } else amount += c;
  }
  return { amount, missing, complete: missing.length === 0 };
}
