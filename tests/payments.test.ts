// Tests unitaires des adaptateurs de paiement (code des Edge Functions) : signatures, rejeu,
// vérification auprès du prestataire, choix du prestataire, arrondis des promotions.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyPercentOff, cinetpay, hmacHex, manualPaymentAvailable, providersFor, stripe, verifyStripeSignature,
} from '../supabase/functions/_shared/payments';

const ENV: Record<string, string> = {};
beforeEach(() => {
  for (const k of Object.keys(ENV)) delete ENV[k];
  (globalThis as unknown as { Deno: unknown }).Deno = { env: { get: (k: string) => ENV[k] } };
});
afterEach(() => { vi.unstubAllGlobals(); });

const SECRET = 'whsec_test_unit';
async function stripeHeader(body: string, t = Math.floor(Date.now() / 1000), secret = SECRET) {
  return `t=${t},v1=${await hmacHex(secret, `${t}.${body}`)}`;
}

describe('signature Stripe', () => {
  it('accepte une signature valide', async () => {
    const body = '{"id":"evt_1"}';
    expect(await verifyStripeSignature(await stripeHeader(body), body, SECRET)).toBe(true);
  });
  it('refuse un corps modifié', async () => {
    const body = '{"id":"evt_1"}';
    expect(await verifyStripeSignature(await stripeHeader(body), '{"id":"evt_2"}', SECRET)).toBe(false);
  });
  it('refuse une notification rejouée après 5 minutes', async () => {
    const body = '{}';
    const old = Math.floor(Date.now() / 1000) - 600;
    expect(await verifyStripeSignature(await stripeHeader(body, old), body, SECRET)).toBe(false);
  });
  it('refuse un mauvais secret, un en-tête vide ou un secret absent', async () => {
    const body = '{}';
    expect(await verifyStripeSignature(await stripeHeader(body, undefined, 'autre'), body, SECRET)).toBe(false);
    expect(await verifyStripeSignature('', body, SECRET)).toBe(false);
    expect(await verifyStripeSignature(await stripeHeader(body), body, '')).toBe(false);
  });
  it('accepte l’une des signatures pendant un changement de secret', async () => {
    const body = '{}';
    const t = Math.floor(Date.now() / 1000);
    const good = await hmacHex(SECRET, `${t}.${body}`);
    expect(await verifyStripeSignature(`t=${t},v1=${'0'.repeat(64)},v1=${good}`, body, SECRET)).toBe(true);
  });
});

describe('notification Stripe', () => {
  beforeEach(() => { ENV.STRIPE_SECRET_KEY = 'sk_test_x'; ENV.STRIPE_WEBHOOK_SECRET = SECRET; });
  const req = (header: string) => new Request('https://x/payment-webhook?provider=stripe', { method: 'POST', headers: { 'stripe-signature': header } });

  it('paiement réussi : montant converti des centimes, devise en majuscules', async () => {
    const body = JSON.stringify({ id: 'evt_ok', type: 'checkout.session.completed', data: { object: {
      metadata: { order_id: 'o-1' }, payment_status: 'paid', amount_total: 499, currency: 'eur', payment_intent: 'pi_1' } } });
    const v = await stripe.verifyNotification(req(await stripeHeader(body)), body);
    expect(v).toMatchObject({ orderId: 'o-1', status: 'paid', amount: 4.99, currency: 'EUR', providerRef: 'pi_1', eventId: 'evt_ok' });
  });
  it('session expirée ou paiement refusé : échec', async () => {
    const body = JSON.stringify({ id: 'evt_ko', type: 'checkout.session.async_payment_failed', data: { object: { metadata: { order_id: 'o-2' } } } });
    expect((await stripe.verifyNotification(req(await stripeHeader(body)), body))?.status).toBe('failed');
  });
  it('signature invalide : notification ignorée', async () => {
    const body = JSON.stringify({ id: 'evt_x', type: 'checkout.session.completed', data: { object: {} } });
    expect(await stripe.verifyNotification(req('t=1,v1=abc'), body)).toBeNull();
  });
  it('mode test tant que la clé n’est pas une clé live', () => {
    expect(stripe.mode()).toBe('test');
    ENV.STRIPE_SECRET_KEY = 'sk_live_x';
    expect(stripe.mode()).toBe('live');
  });
});

describe('notification CinetPay', () => {
  beforeEach(() => { ENV.CINETPAY_API_KEY = 'k'; ENV.CINETPAY_SITE_ID = 's'; });
  const req = () => new Request('https://x/payment-webhook?provider=cinetpay', { method: 'POST' });

  it('le statut et le montant viennent de l’API de vérification, jamais de la notification', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: { status: 'ACCEPTED', amount: '2500', currency: 'XOF', operator_id: 'OM1' } })));
    vi.stubGlobal('fetch', fetchMock);
    const v = await cinetpay.verifyNotification(req(), 'cpm_trans_id=abc&cpm_amount=1&cpm_result=00');
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(v).toMatchObject({ orderId: 'abc', status: 'paid', amount: 2500, currency: 'XOF', providerRef: 'OM1' });
  });
  it('paiement refusé', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: { status: 'REFUSED', amount: '2500', currency: 'XOF' } }))));
    expect((await cinetpay.verifyNotification(req(), 'cpm_trans_id=abc'))?.status).toBe('failed');
  });
  it('notification sans identifiant de transaction : ignorée sans appel réseau', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await cinetpay.verifyNotification(req(), 'foo=bar')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('choix du prestataire', () => {
  it('aucun prestataire sans configuration : aucun paiement simulé', () => {
    expect(providersFor('XOF')).toEqual([]);
    expect(providersFor('EUR')).toEqual([]);
  });
  it('CinetPay pour le FCFA, Stripe pour l’euro', () => {
    Object.assign(ENV, { CINETPAY_API_KEY: 'k', CINETPAY_SITE_ID: 's', STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: SECRET });
    expect(providersFor('XOF').map((p) => p.id)).toEqual(['cinetpay']);
    expect(providersFor('XAF').map((p) => p.id)).toEqual(['cinetpay']);
    expect(providersFor('EUR').map((p) => p.id)).toEqual(['stripe']);
  });
});

describe('code promotionnel', () => {
  it('FCFA arrondi au multiple de 5, euro au centime', () => {
    expect(applyPercentOff(2500, 10, 'XOF')).toBe(2250);
    expect(applyPercentOff(1500, 33, 'XOF')).toBe(1005);
    expect(applyPercentOff(4.99, 20, 'EUR')).toBe(3.99);
    expect(applyPercentOff(1500, 100, 'XOF')).toBe(0);
  });
});

describe('paiement manuel', () => {
  const on = { enabled: true, instructions: 'Orange Money ou Wave' };
  it('est proposé en franc CFA UEMOA quand il est activé avec des consignes', () => {
    expect(manualPaymentAvailable(on, 'XOF')).toBe(true);
  });
  it('n’est pas proposé en euros, en XAF ou sans pays', () => {
    expect(manualPaymentAvailable(on, 'EUR')).toBe(false);
    expect(manualPaymentAvailable(on, 'XAF')).toBe(false);
    expect(manualPaymentAvailable(on, null)).toBe(false);
  });
  it('n’est pas proposé s’il est désactivé ou sans consignes', () => {
    expect(manualPaymentAvailable({ ...on, enabled: false }, 'XOF')).toBe(false);
    expect(manualPaymentAvailable({ enabled: true, instructions: '  ' }, 'XOF')).toBe(false);
    expect(manualPaymentAvailable(undefined, 'XOF')).toBe(false);
  });
});
