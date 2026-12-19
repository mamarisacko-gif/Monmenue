// POST /functions/v1/create-checkout  { kind: 'guide' | 'subscription', productId, promoCode? }
// Crée une commande « pending » au prix lu en base, puis renvoie l'URL de paiement du prestataire.
import { adminClient, cors, DEFAULT_SITE_URL, json, requireUser } from '../_shared/http.ts';
import { providerFor } from '../_shared/payments.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'Méthode non autorisée' });

  const user = await requireUser(req);
  if (!user) return json(req, 401, { error: 'Connexion requise' });

  let body: { kind?: string; productId?: string; promoCode?: string };
  try { body = await req.json(); } catch { return json(req, 400, { error: 'Requête invalide' }); }
  const { kind, productId } = body;
  if ((kind !== 'guide' && kind !== 'subscription') || typeof productId !== 'string' || productId.length > 60) {
    return json(req, 400, { error: 'Produit invalide' });
  }

  const db = adminClient();
  const { data: profile } = await db.from('profiles').select('country, email').eq('id', user.id).single();
  const { data: country } = await db.from('countries').select('currency, pricing_zone').eq('code', profile?.country ?? '').maybeSingle();
  const currency = country?.currency as 'XOF' | 'XAF' | 'EUR' | null;
  if (!currency) return json(req, 422, { error: 'Le paiement n’est pas encore disponible dans votre pays.' });

  // Prix lu en base — jamais fourni par le client.
  let amount: number | null = null;
  let label = '';
  if (kind === 'guide') {
    const { data: g } = await db.from('guides').select('title, price_fcfa, price_eur, published, storage_path').eq('id', productId).maybeSingle();
    if (!g?.published) return json(req, 404, { error: 'Guide introuvable' });
    // On ne vend pas un guide dont le fichier n'a pas encore été déposé.
    if (!g.storage_path) return json(req, 409, { error: 'Ce guide sera bientôt disponible.', code: 'GUIDE_NOT_READY' });
    amount = currency === 'EUR' ? g.price_eur : g.price_fcfa;
    label = `Guide MonMenu — ${g.title}`;
  } else {
    if (productId !== 'premium' && productId !== 'family') return json(req, 400, { error: 'Offre invalide' });
    const { data: o } = await db.from('plan_offers').select('name, price_fcfa, price_eur, active').eq('id', productId).maybeSingle();
    if (!o?.active) return json(req, 404, { error: 'Offre indisponible' });
    amount = currency === 'EUR' ? o.price_eur : o.price_fcfa;
    label = `Abonnement MonMenu ${o.name} — 30 jours`;
  }
  if (amount === null || amount === undefined) return json(req, 422, { error: 'Tarif non encore défini pour votre région.' });

  let promotion: string | null = null;
  if (body.promoCode) {
    const code = String(body.promoCode).toUpperCase().slice(0, 30);
    const { data: p } = await db.from('promotions').select('code, percent_off, valid_until, active').eq('code', code).maybeSingle();
    const valid = p?.active && (!p.valid_until || new Date(p.valid_until) >= new Date());
    if (!valid) return json(req, 422, { error: 'Code promotionnel invalide ou expiré' });
    amount = currency === 'EUR' ? Math.round(amount * (100 - p!.percent_off)) / 100 : Math.round((amount * (100 - p!.percent_off)) / 500) * 5;
    promotion = p!.code;
  }

  const provider = providerFor(currency);
  if (!provider) {
    return json(req, 503, { error: 'Le paiement en ligne n’est pas encore configuré. Aucun débit n’a été effectué.', code: 'PAYMENT_NOT_CONFIGURED' });
  }

  const { data: order, error } = await db.from('orders').insert({
    user_id: user.id, user_email: profile?.email ?? user.email, kind, product_id: productId, amount, currency,
    promotion_code: promotion, provider: provider.id, status: 'pending',
  }).select('id').single();
  if (error || !order) return json(req, 500, { error: 'Impossible de créer la commande' });

  const site = (Deno.env.get('PUBLIC_SITE_URL') || DEFAULT_SITE_URL).replace(/\/+$/, '');
  const fnBase = `${Deno.env.get('SUPABASE_URL')}/functions/v1`;
  try {
    const checkout = await provider.createCheckout({
      orderId: order.id, amount, currency, description: label, customerEmail: profile?.email ?? null,
      returnUrl: `${site}/#/paiement/retour?commande=${order.id}`,
      notifyUrl: `${fnBase}/payment-webhook?provider=${provider.id}`,
    });
    await db.from('orders').update({ provider_ref: checkout.providerRef }).eq('id', order.id);
    return json(req, 200, { orderId: order.id, redirectUrl: checkout.redirectUrl });
  } catch (e) {
    await db.from('orders').update({ status: 'failed' }).eq('id', order.id);
    console.error(e);
    return json(req, 502, { error: 'Le prestataire de paiement est indisponible. Réessayez plus tard.' });
  }
});
