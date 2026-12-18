/**
 * Architecture de paiement multi-prestataires.
 *
 * Chaque prestataire implémente PaymentProvider. Règles communes :
 * - le montant est TOUJOURS calculé côté serveur à partir de la base (jamais transmis par le client) ;
 * - une commande ne passe à « paid » qu'après vérification serveur auprès du prestataire
 *   (signature du webhook ET/OU appel de l'API de vérification) ;
 * - le montant et la devise confirmés doivent correspondre à la commande ;
 * - chaque notification est journalisée de façon idempotente (table payment_events).
 *
 * Aucun prestataire n'est actif tant que ses variables d'environnement ne sont pas définies.
 * Les adaptateurs ci-dessous suivent la documentation publique des prestataires et DOIVENT être
 * testés en mode bac à sable (sandbox) avant toute mise en production.
 */

export interface CheckoutInput {
  orderId: string;
  amount: number;
  currency: 'XOF' | 'XAF' | 'EUR';
  description: string;
  customerEmail: string | null;
  returnUrl: string;
  notifyUrl: string;
}

export interface VerifiedPayment {
  orderId: string;
  eventId: string;
  status: 'paid' | 'failed' | 'pending';
  amount: number;
  currency: string;
  providerRef: string | null;
  raw: unknown;
}

export interface PaymentProvider {
  id: string;
  label: string;
  currencies: string[];
  isConfigured(): boolean;
  createCheckout(input: CheckoutInput): Promise<{ redirectUrl: string; providerRef: string | null }>;
  /** Vérifie l'authenticité de la notification et l'état réel du paiement auprès du prestataire. */
  verifyNotification(req: Request, rawBody: string): Promise<VerifiedPayment | null>;
}

const env = (k: string) => Deno.env.get(k) ?? '';

// ───────────────────────────── CinetPay (XOF / XAF, mobile money) ─────────────────────────────
// Documentation : https://docs.cinetpay.com — l'état du paiement est confirmé par l'API « payment/check ».
export const cinetpay: PaymentProvider = {
  id: 'cinetpay',
  label: 'CinetPay (Mobile Money, cartes)',
  currencies: ['XOF', 'XAF'],
  isConfigured: () => Boolean(env('CINETPAY_API_KEY') && env('CINETPAY_SITE_ID')),
  async createCheckout(input) {
    const res = await fetch('https://api-checkout.cinetpay.com/v2/payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apikey: env('CINETPAY_API_KEY'),
        site_id: env('CINETPAY_SITE_ID'),
        transaction_id: input.orderId,
        amount: input.amount,
        currency: input.currency,
        description: input.description.slice(0, 100),
        notify_url: input.notifyUrl,
        return_url: input.returnUrl,
        channels: 'ALL',
      }),
    });
    const data = await res.json();
    if (!res.ok || !data?.data?.payment_url) throw new Error(`CinetPay : ${data?.message ?? res.status}`);
    return { redirectUrl: data.data.payment_url, providerRef: data.data.payment_token ?? null };
  },
  async verifyNotification(_req, rawBody) {
    const params = new URLSearchParams(rawBody);
    const transactionId = params.get('cpm_trans_id') ?? (safeJson(rawBody)?.cpm_trans_id as string | undefined);
    if (!transactionId) return null;
    // On ne fait jamais confiance au contenu de la notification : on interroge l'API de vérification.
    const res = await fetch('https://api-checkout.cinetpay.com/v2/payment/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apikey: env('CINETPAY_API_KEY'), site_id: env('CINETPAY_SITE_ID'), transaction_id: transactionId }),
    });
    const data = await res.json();
    const st = data?.data?.status;
    return {
      orderId: transactionId,
      eventId: `${transactionId}:${st ?? 'unknown'}`,
      status: st === 'ACCEPTED' ? 'paid' : st === 'REFUSED' ? 'failed' : 'pending',
      amount: Number(data?.data?.amount ?? NaN),
      currency: String(data?.data?.currency ?? ''),
      providerRef: data?.data?.operator_id ?? null,
      raw: data,
    };
  },
};

// ───────────────────────────── Stripe (EUR, cartes) ─────────────────────────────
// Documentation : https://docs.stripe.com/payments/checkout — webhook signé (en-tête Stripe-Signature).
const ZERO_DECIMAL = new Set(['XOF', 'XAF']);
export const stripe: PaymentProvider = {
  id: 'stripe',
  label: 'Stripe (cartes bancaires)',
  currencies: ['EUR'],
  isConfigured: () => Boolean(env('STRIPE_SECRET_KEY') && env('STRIPE_WEBHOOK_SECRET')),
  async createCheckout(input) {
    const unit = ZERO_DECIMAL.has(input.currency) ? Math.round(input.amount) : Math.round(input.amount * 100);
    const form = new URLSearchParams({
      mode: 'payment',
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': input.currency.toLowerCase(),
      'line_items[0][price_data][unit_amount]': String(unit),
      'line_items[0][price_data][product_data][name]': input.description,
      success_url: input.returnUrl,
      cancel_url: input.returnUrl,
      client_reference_id: input.orderId,
      'metadata[order_id]': input.orderId,
    });
    if (input.customerEmail) form.set('customer_email', input.customerEmail);
    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('STRIPE_SECRET_KEY')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
    });
    const data = await res.json();
    if (!res.ok || !data?.url) throw new Error(`Stripe : ${data?.error?.message ?? res.status}`);
    return { redirectUrl: data.url, providerRef: data.id };
  },
  async verifyNotification(req, rawBody) {
    const header = req.headers.get('stripe-signature') ?? '';
    const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=') as [string, string]));
    if (!parts.t || !parts.v1) return null;
    if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return null; // protection anti-rejeu
    const expected = await hmacHex(env('STRIPE_WEBHOOK_SECRET'), `${parts.t}.${rawBody}`);
    if (!timingSafeEqual(expected, parts.v1)) return null;
    const event = JSON.parse(rawBody);
    if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') {
      return { orderId: event.data?.object?.metadata?.order_id ?? '', eventId: event.id, status: 'pending', amount: NaN, currency: '', providerRef: null, raw: event };
    }
    const s = event.data.object;
    const cur = String(s.currency ?? '').toUpperCase();
    return {
      orderId: s.metadata?.order_id ?? s.client_reference_id,
      eventId: event.id,
      status: s.payment_status === 'paid' ? 'paid' : 'pending',
      amount: ZERO_DECIMAL.has(cur) ? s.amount_total : s.amount_total / 100,
      currency: cur,
      providerRef: s.payment_intent ?? s.id,
      raw: event,
    };
  },
};

export const PROVIDERS: PaymentProvider[] = [cinetpay, stripe];

/** Choisit le premier prestataire configuré qui accepte la devise. */
export function providerFor(currency: string): PaymentProvider | null {
  const order = (env('PAYMENT_PROVIDERS') || 'cinetpay,stripe').split(',').map((s) => s.trim());
  for (const id of order) {
    const p = PROVIDERS.find((x) => x.id === id);
    if (p && p.isConfigured() && p.currencies.includes(currency)) return p;
  }
  return null;
}

async function hmacHex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function safeJson(s: string): Record<string, unknown> | null {
  try { return JSON.parse(s); } catch { return null; }
}
