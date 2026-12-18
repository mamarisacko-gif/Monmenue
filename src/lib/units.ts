import type { Unit } from './types';

export type Dimension = 'mass' | 'volume' | 'count' | 'botte' | 'gousse' | 'pincee' | 'qs';

/** Facteur vers l'unité de base de la dimension (g, ml, pièce…). Cuillères : valeurs ménagères usuelles. */
export const UNIT_INFO: Record<Unit, { dim: Dimension; factor: number; label: string; plural?: string }> = {
  g: { dim: 'mass', factor: 1, label: 'g' },
  kg: { dim: 'mass', factor: 1000, label: 'kg' },
  ml: { dim: 'volume', factor: 1, label: 'ml' },
  cl: { dim: 'volume', factor: 10, label: 'cl' },
  l: { dim: 'volume', factor: 1000, label: 'l' },
  cas: { dim: 'volume', factor: 15, label: 'c. à soupe' },
  cac: { dim: 'volume', factor: 5, label: 'c. à café' },
  piece: { dim: 'count', factor: 1, label: '', plural: '' },
  botte: { dim: 'botte', factor: 1, label: 'botte', plural: 'bottes' },
  gousse: { dim: 'gousse', factor: 1, label: 'gousse', plural: 'gousses' },
  pincee: { dim: 'pincee', factor: 1, label: 'pincée', plural: 'pincées' },
  qs: { dim: 'qs', factor: 1, label: 'selon le goût' },
};

export function toBase(quantity: number, unit: Unit): { dim: Dimension; value: number } {
  const info = UNIT_INFO[unit];
  return { dim: info.dim, value: quantity * info.factor };
}

export function areCompatible(a: Unit, b: Unit): boolean {
  return UNIT_INFO[a].dim === UNIT_INFO[b].dim;
}

const ceilTo = (v: number, step: number) => Math.ceil(v / step - 1e-9) * step;
const roundTo = (v: number, step: number) => Math.round(v / step) * step;

/**
 * Convertit une quantité de base en quantité « à acheter » lisible.
 * Les arrondis se font toujours vers le haut pour ne jamais manquer d'un ingrédient.
 */
export function toShoppingQuantity(dim: Dimension, base: number, spoonsOnly = false): { quantity: number | null; unit: Unit } {
  switch (dim) {
    case 'mass':
      if (base >= 1000) return { quantity: ceilTo(base / 1000, 0.05), unit: 'kg' };
      return { quantity: ceilTo(base, base < 50 ? 5 : 10), unit: 'g' };
    case 'volume':
      if (spoonsOnly) {
        if (base >= 15) return { quantity: ceilTo(base / 15, 0.5), unit: 'cas' };
        return { quantity: ceilTo(base / 5, 0.5), unit: 'cac' };
      }
      if (base >= 1000) return { quantity: ceilTo(base / 1000, 0.05), unit: 'l' };
      return { quantity: ceilTo(base, 10), unit: 'ml' };
    case 'count':
      return { quantity: ceilTo(base, 1), unit: 'piece' };
    case 'botte':
      return { quantity: ceilTo(base, 0.5), unit: 'botte' };
    case 'gousse':
      return { quantity: ceilTo(base, 1), unit: 'gousse' };
    case 'pincee':
      return { quantity: ceilTo(base, 1), unit: 'pincee' };
    case 'qs':
      return { quantity: null, unit: 'qs' };
  }
}

export function formatNumber(n: number): string {
  const r = roundTo(n, 0.01);
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/0+$/, '').replace('.', ',');
}

/** « 1,5 kg », « 3 gousses », « 2 », « selon le goût ». */
export function formatQuantity(quantity: number | null, unit: Unit | null): string {
  if (unit === 'qs' || quantity === null || unit === null) return 'selon le goût';
  const info = UNIT_INFO[unit];
  const n = formatNumber(quantity);
  if (unit === 'piece') return n;
  const label = quantity > 1 && info.plural ? info.plural : info.label;
  return `${n} ${label}`;
}

/** Quantité de recette affichée, mise à l'échelle et arrondie de façon lisible (sans arrondi d'achat). */
export function scaleForDisplay(quantity: number, unit: Unit, factor: number): string {
  if (unit === 'qs') return 'selon le goût';
  const v = quantity * factor;
  let shown: number;
  if (unit === 'g' || unit === 'ml') shown = v >= 100 ? roundTo(v, 10) : roundTo(v, 5) || v;
  else if (unit === 'piece' || unit === 'botte' || unit === 'cas' || unit === 'cac' || unit === 'cl') shown = roundTo(v, 0.25) || v;
  else shown = roundTo(v, 0.05) || v;
  if (unit === 'g' && shown >= 1000) return formatQuantity(roundTo(shown / 1000, 0.05), 'kg');
  if (unit === 'ml' && shown >= 1000) return formatQuantity(roundTo(shown / 1000, 0.05), 'l');
  return formatQuantity(shown, unit);
}
