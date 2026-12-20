// POST /functions/v1/payment-webhook?provider=cinetpay|stripe
// Seul point d'entrée des prestataires. La commande ne passe à « payée » que par la fonction SQL
// fulfill_order (atomique), après vérification de la notification auprès du prestataire.
import { adminClient } from '../_shared/http.ts';
import { PROVIDERS } from '../_shared/payments.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Méthode non autorisée', { status: 405 });
  const providerId = new URL(req.url).searchParams.get('provider');
  const provider = PROVIDERS.find((p) => p.id === providerId);
  if (!provider || !provider.isConfigured()) return new Response('Prestataire inconnu', { status: 400 });

  const rawBody = await req.text();
  if (rawBody.length > 200_000) return new Response('Notification trop volumineuse', { status: 413 });
  const verified = await provider.verifyNotification(req, rawBody).catch((e) => { console.error(e); return null; });
  if (!verified) {
    console.warn('Notification de paiement rejetée (signature ou vérification)', { provider: provider.id });
    return new Response('Notification non authentifiée', { status: 401 });
  }

  const db = adminClient();
  const orderId = isUuid(verified.orderId) ? verified.orderId : null;
  // Idempotence : une même notification n'est traitée qu'une fois.
  const { data: event, error: insertError } = await db.from('payment_events').insert({
    provider: provider.id, event_id: verified.eventId, order_id: orderId,
    verified: true, payload: verified.raw as Record<string, unknown>,
  }).select('id').single();
  if (insertError) {
    if (insertError.code === '23505') return new Response('Déjà traité', { status: 200 });
    // Erreur de base de données : 500 pour que le prestataire renvoie la notification.
    console.error('payment_events', insertError);
    return new Response('Erreur temporaire', { status: 500 });
  }
  if (!orderId || verified.status === 'pending') return new Response('ok', { status: 200 });

  try {
    if (verified.status === 'failed') {
      const { error } = await db.rpc('fail_order', { p_order: orderId });
      if (error) throw error;
      return new Response('ok', { status: 200 });
    }
    const { data: outcome, error } = await db.rpc('fulfill_order', {
      p_order: orderId, p_amount: verified.amount, p_currency: verified.currency, p_provider_ref: verified.providerRef,
    });
    if (error) throw error;
    if (outcome === 'mismatch') {
      console.error('Montant ou devise incohérents', { order: orderId });
      return new Response('Montant incohérent', { status: 409 });
    }
    return new Response('ok', { status: 200 });
  } catch (e) {
    // Traitement interrompu (rien n'a été validé : fulfill_order est atomique) : on efface la trace
    // pour que la notification suivante soit retraitée.
    console.error('Traitement du paiement interrompu', e);
    await db.from('payment_events').delete().eq('id', event.id);
    return new Response('Erreur temporaire', { status: 500 });
  }
});

function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}
