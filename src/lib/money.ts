import type { CurrencyCode } from './types';

const NNBSP = '\u202f';

function group(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
}

/**
 * Formate un montant SANS conversion. Le FCFA (XOF ou XAF) n'a pas de décimales ;
 * l'euro est affiché avec deux décimales et une virgule.
 */
export function formatMoney(amount: number, currency: CurrencyCode): string {
  if (currency === 'EUR') {
    const [int, dec] = Math.abs(amount).toFixed(2).split('.');
    return `${amount < 0 ? '-' : ''}${group(Number(int))},${dec}${NNBSP}€`;
  }
  return `${amount < 0 ? '-' : ''}${group(Math.abs(amount))}${NNBSP}FCFA`;
}

export function currencySymbol(currency: CurrencyCode): string {
  return currency === 'EUR' ? '€' : 'FCFA';
}
