import type { Guide, Order, OrderStatus, PlanOffer } from './types';

/** Référence courte d'une commande, à recopier dans un transfert mobile money ou un message. */
export function orderRef(id: string): string {
  return `MM-${id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

/** Numéro de reçu lisible : R-2026-00012. */
export function receiptLabel(o: Pick<Order, 'receiptNumber' | 'paidAt' | 'createdAt'>): string | null {
  if (!o.receiptNumber) return null;
  const year = new Date(o.paidAt ?? o.createdAt).getFullYear();
  return `R-${year}-${String(o.receiptNumber).padStart(5, '0')}`;
}

export const ORDER_STATUS_USER: Record<OrderStatus, { label: string; tone: 'neutral' | 'olive' | 'terra' | 'warn'; help: string }> = {
  pending: { label: 'En attente', tone: 'warn', help: 'Le paiement n’a pas encore été confirmé par le prestataire ou par notre équipe.' },
  paid: { label: 'Payée', tone: 'olive', help: 'Paiement confirmé par notre serveur.' },
  failed: { label: 'Échouée', tone: 'terra', help: 'Le paiement a été refusé ou interrompu. Aucun montant n’a été validé.' },
  cancelled: { label: 'Annulée', tone: 'neutral', help: 'Commande abandonnée avant paiement.' },
  refunded: { label: 'Remboursée', tone: 'neutral', help: 'Le remboursement a été enregistré.' },
};

export const PROVIDER_LABEL: Record<string, string> = {
  cinetpay: 'Mobile Money ou carte (CinetPay)',
  stripe: 'Carte bancaire (Stripe)',
  manual: 'Paiement manuel',
  promotion: 'Code promotionnel',
  pilot: 'Accès testeur offert',
};

export function providerLabel(p: string | null | undefined): string {
  return p ? PROVIDER_LABEL[p] ?? p : '—';
}

export function productLabel(o: Pick<Order, 'kind' | 'productId'>, guides: Guide[], offers: PlanOffer[]): string {
  if (o.kind === 'guide') return guides.find((g) => g.id === o.productId)?.title ?? `Guide ${o.productId}`;
  const name = offers.find((f) => f.id === o.productId)?.name ?? o.productId;
  return `Abonnement ${name}, 30 jours`;
}

/** Jours restants (arrondis au supérieur) avant une date ; négatif si dépassée. */
export function daysLeft(iso: string, now = Date.now()): number {
  return Math.ceil((new Date(iso).getTime() - now) / 86_400_000);
}

export function formatDate(iso: string, withTime = false): string {
  return new Date(iso).toLocaleString('fr-FR', withTime ? { dateStyle: 'long', timeStyle: 'short' } : { dateStyle: 'long' });
}

/** Rappel d'expiration affiché dans l'application : 5 jours avant la fin. */
export const RENEWAL_WARNING_DAYS = 5;
