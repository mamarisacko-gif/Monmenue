// POST /functions/v1/payment-webhook?provider=cinetpay|stripe
// Seul point d'entrée qui peut marquer une commande comme payée, après vérification serveur.
import { adminClient } from '../_shared/http.ts';
import { PROVIDERS, type VerifiedPayment } from '../_shared/payments.ts';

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
  const { data: event, error: insertError } = await db.from('payment_events').insert({
    provider: provider.id, event_id: verified.eventId, order_id: isUuid(verified.orderId) ? verified.orderId : null,
    verified: true, payload: verified.raw as Record<string, unknown>,
  }).select('id').single();
  if (insertError) {
    if (insertError.code === '23505') return new Response('Déjà traité', { status: 200 });
    // Erreur de base de données : on répond 500 pour que le prestataire renvoie la notification.
    console.error('payment_events', insertError);
    return new Response('Erreur temporaire', { status: 500 });
  }

  try {
    const outcome = await applyPayment(db, provider.id, verified);
    return new Response(outcome.body, { status: outcome.status });
  } catch (e) {
    // Traitement interrompu : on efface la trace pour que la prochaine notification soit retraitée.
    console.error('Traitement du paiement interrompu', e);
    await db.from('payment_events').delete().eq('id', event.id);
    return new Response('Erreur temporaire', { status: 500 });
  }
});

type Db = ReturnType<typeof adminClient>;

async function applyPayment(db: Db, providerId: string, verified: VerifiedPayment): Promise<{ status: number; body: string }> {
  if (verified.status === 'pending' || !isUuid(verified.orderId)) return { status: 200, body: 'ok' };

  const { data: order, error: readError } = await db.from('orders').select('*').eq('id', verified.orderId).maybeSingle();
  if (readError) throw readError;
  if (!order || order.status === 'paid') return { status: 200, body: 'ok' };

  if (verified.status === 'failed') {
    const { error } = await db.from('orders').update({ status: 'failed' }).eq('id', order.id).eq('status', 'pending');
    if (error) throw error;
    return { status: 200, body: 'ok' };
  }

  // Le montant et la devise confirmés par le prestataire doivent correspondre exactement à la commande.
  if (Number(order.amount) !== Number(verified.amount) || order.currency !== verified.currency) {
    console.error('Montant ou devise incohérents', { order: order.id, amount: verified.amount, currency: verified.currency });
    return { status: 409, body: 'Montant incohérent' };
  }

  // Passage à « paid » atomique : si deux notifications arrivent en même temps, une seule l'emporte.
  const { data: updated, error: updateError } = await db.from('orders')
    .update({ status: 'paid', paid_at: new Date().toISOString(), provider_ref: verified.providerRef })
    .eq('id', order.id).neq('status', 'paid').select('id');
  if (updateError) throw updateError;
  if (!updated || updated.length === 0) return { status: 200, body: 'ok' };

  if (order.kind === 'subscription' && order.user_id) {
    // Abonnement de 30 jours, prolongé à partir de la fin de la période en cours le cas échéant.
    const { data: current } = await db.from('subscriptions').select('current_period_end')
      .eq('user_id', order.user_id).eq('tier', order.product_id).eq('status', 'active')
      .order('current_period_end', { ascending: false }).limit(1).maybeSingle();
    const from = current && new Date(current.current_period_end) > new Date() ? new Date(current.current_period_end) : new Date();
    const end = new Date(from.getTime() + 30 * 24 * 3600 * 1000);
    // L'index unique subscriptions(order_id) empêche tout second abonnement pour la même commande.
    const { error } = await db.from('subscriptions').insert({
      user_id: order.user_id, tier: order.product_id, status: 'active', current_period_end: end.toISOString(),
      order_id: order.id, provider: providerId,
    });
    if (error && error.code !== '23505') {
      // La commande est payée mais l'abonnement n'a pas pu être créé : on la remet en attente pour réessayer.
      await db.from('orders').update({ status: 'pending', paid_at: null }).eq('id', order.id);
      throw error;
    }
  }
  return { status: 200, body: 'ok' };
}

function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}
