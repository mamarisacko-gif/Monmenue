// POST /functions/v1/payment-webhook?provider=cinetpay|stripe
// Seul point d'entrée qui peut marquer une commande comme payée, après vérification serveur.
import { adminClient } from '../_shared/http.ts';
import { PROVIDERS } from '../_shared/payments.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Méthode non autorisée', { status: 405 });
  const providerId = new URL(req.url).searchParams.get('provider');
  const provider = PROVIDERS.find((p) => p.id === providerId);
  if (!provider || !provider.isConfigured()) return new Response('Prestataire inconnu', { status: 400 });

  const rawBody = await req.text();
  const verified = await provider.verifyNotification(req, rawBody).catch((e) => { console.error(e); return null; });
  if (!verified) return new Response('Notification non authentifiée', { status: 401 });

  const db = adminClient();
  // Idempotence : une même notification n'est traitée qu'une fois.
  const { error: dup } = await db.from('payment_events').insert({
    provider: provider.id, event_id: verified.eventId, order_id: isUuid(verified.orderId) ? verified.orderId : null,
    verified: true, payload: verified.raw as Record<string, unknown>,
  });
  if (dup) return new Response('Déjà traité', { status: 200 });
  if (verified.status === 'pending' || !isUuid(verified.orderId)) return new Response('ok', { status: 200 });

  const { data: order } = await db.from('orders').select('*').eq('id', verified.orderId).maybeSingle();
  if (!order || order.status === 'paid') return new Response('ok', { status: 200 });

  if (verified.status === 'failed') {
    await db.from('orders').update({ status: 'failed' }).eq('id', order.id);
    return new Response('ok', { status: 200 });
  }

  // Le montant et la devise confirmés par le prestataire doivent correspondre exactement à la commande.
  if (Number(order.amount) !== Number(verified.amount) || order.currency !== verified.currency) {
    console.error('Montant ou devise incohérents', { order: order.id, verified });
    return new Response('Montant incohérent', { status: 409 });
  }

  await db.from('orders').update({ status: 'paid', paid_at: new Date().toISOString(), provider_ref: verified.providerRef }).eq('id', order.id);

  if (order.kind === 'subscription' && order.user_id) {
    // Abonnement de 30 jours, prolongé à partir de la fin de la période en cours le cas échéant.
    const { data: current } = await db.from('subscriptions').select('current_period_end')
      .eq('user_id', order.user_id).eq('tier', order.product_id).eq('status', 'active')
      .order('current_period_end', { ascending: false }).limit(1).maybeSingle();
    const from = current && new Date(current.current_period_end) > new Date() ? new Date(current.current_period_end) : new Date();
    const end = new Date(from.getTime() + 30 * 24 * 3600 * 1000);
    await db.from('subscriptions').insert({
      user_id: order.user_id, tier: order.product_id, status: 'active', current_period_end: end.toISOString(),
      order_id: order.id, provider: provider.id,
    });
  }
  return new Response('ok', { status: 200 });
});

function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}
