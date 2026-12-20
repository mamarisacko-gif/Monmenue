// POST /functions/v1/create-checkout  { kind: 'guide' | 'subscription', productId, method?, promoCode? }
// Crée une commande « pending » au prix lu en base, puis renvoie l'URL de paiement du prestataire
// ou, pour le paiement manuel, la référence à indiquer lors du transfert.
import { adminClient, cors, DEFAULT_SITE_URL, json, requireUser } from '../_shared/http.ts';
import { applyPercentOff, manualPaymentAvailable, providersFor } from '../_shared/payments.ts';

const MAX_ORDERS_PER_HOUR = 10;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'Méthode non autorisée' });

  const user = await requireUser(req);
  if (!user) return json(req, 401, { error: 'Connexion requise' });

  let body: { kind?: string; productId?: string; method?: string; promoCode?: string };
  try { body = await req.json(); } catch { return json(req, 400, { error: 'Requête invalide' }); }
  const { kind, productId } = body;
  if ((kind !== 'guide' && kind !== 'subscription') || typeof productId !== 'string' || productId.length > 60) {
    return json(req, 400, { error: 'Produit invalide' });
  }
  const method = typeof body.method === 'string' ? body.method : null;

  const db = adminClient();
  const { data: profile } = await db.from('profiles').select('country, email').eq('id', user.id).single();
  const { data: country } = await db.from('countries').select('currency, pricing_zone').eq('code', profile?.country ?? '').maybeSingle();
  const currency = country?.currency as 'XOF' | 'XAF' | 'EUR' | null;
  if (!currency) return json(req, 422, { error: 'Le paiement n’est pas encore disponible dans votre pays.' });

  // Anti-abus : nombre de commandes créées par heure.
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db.from('orders').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since);
  if ((count ?? 0) >= MAX_ORDERS_PER_HOUR) return json(req, 429, { error: 'Trop de tentatives de paiement. Réessayez dans une heure.' });

  // Prix lu en base — jamais fourni par le client.
  let amount: number | null = null;
  let label = '';
  if (kind === 'guide') {
    const { data: g } = await db.from('guides').select('title, price_fcfa, price_eur, published, storage_path').eq('id', productId).maybeSingle();
    if (!g?.published) return json(req, 404, { error: 'Guide introuvable' });
    // On ne vend pas un guide dont le fichier n'a pas encore été déposé.
    if (!g.storage_path) return json(req, 409, { error: 'Ce guide sera bientôt disponible.', code: 'GUIDE_NOT_READY' });
    // Double paiement : un guide déjà acheté se télécharge, il ne se rachète pas.
    const { data: owned } = await db.from('orders').select('id').eq('user_id', user.id).eq('kind', 'guide')
      .eq('product_id', productId).eq('status', 'paid').limit(1).maybeSingle();
    if (owned) return json(req, 409, { error: 'Vous avez déjà acheté ce guide : il est disponible au téléchargement.', code: 'ALREADY_OWNED' });
    amount = currency === 'EUR' ? g.price_eur : g.price_fcfa;
    label = `Guide MonMenu — ${g.title}`;
  } else {
    if (productId !== 'premium' && productId !== 'family') return json(req, 400, { error: 'Offre invalide' });
    const { data: o } = await db.from('plan_offers').select('name, price_fcfa, price_eur, active').eq('id', productId).maybeSingle();
    if (!o?.active) return json(req, 404, { error: 'Offre indisponible' });
    amount = currency === 'EUR' ? o.price_eur : o.price_fcfa;
    label = `Abonnement MonMenu ${o.name} — 30 jours`;
  }
  // Un prix à zéro n'est jamais une gratuité implicite : seul un code promotionnel peut rendre un achat gratuit.
  if (amount === null || amount === undefined || !(Number(amount) > 0)) return json(req, 422, { error: 'Tarif non encore défini pour votre région.' });
  amount = Number(amount);

  let promotion: string | null = null;
  if (body.promoCode) {
    const code = String(body.promoCode).toUpperCase().slice(0, 30);
    const { data: p } = await db.from('promotions').select('code, percent_off, valid_until, active, max_redemptions').eq('code', code).maybeSingle();
    let valid = Boolean(p?.active && (!p.valid_until || new Date(p.valid_until) >= new Date()));
    if (valid && p!.max_redemptions) {
      const { count: used } = await db.from('orders').select('id', { count: 'exact', head: true }).eq('promotion_code', p!.code).eq('status', 'paid');
      valid = (used ?? 0) < p!.max_redemptions;
    }
    if (!valid) return json(req, 422, { error: 'Code promotionnel invalide ou expiré' });
    amount = applyPercentOff(amount, p!.percent_off, currency);
    promotion = p!.code;
  }

  // Code promotionnel couvrant tout le prix : aucune transaction, commande exécutée par le serveur.
  if (amount === 0) {
    const { data: free, error } = await db.from('orders').insert({
      user_id: user.id, user_email: profile?.email ?? user.email, kind, product_id: productId, amount: 0, currency,
      promotion_code: promotion, provider: 'promotion', status: 'pending',
    }).select('id').single();
    if (error || !free) return json(req, 500, { error: 'Impossible de créer la commande' });
    const { data: outcome, error: fe } = await db.rpc('fulfill_order', { p_order: free.id, p_amount: 0, p_currency: currency, p_provider_ref: promotion });
    if (fe || outcome !== 'paid') return json(req, 500, { error: 'Impossible de valider la commande' });
    return json(req, 200, { orderId: free.id, paid: true });
  }

  // Moyen de paiement : un prestataire configuré pour la devise, ou le paiement manuel s'il est activé.
  if (method === 'manual') {
    const { data: setting } = await db.from('app_settings').select('value').eq('key', 'manual_payment').maybeSingle();
    const manual = setting?.value as { enabled?: boolean; instructions?: string } | undefined;
    if (!manualPaymentAvailable(manual, currency)) return json(req, 422, { error: 'Le paiement manuel n’est pas proposé pour votre pays.' });
    // Une seule commande manuelle en attente par produit : on la réutilise.
    const { data: existing } = await db.from('orders').select('id, amount, currency').eq('user_id', user.id).eq('kind', kind)
      .eq('product_id', productId).eq('provider', 'manual').eq('status', 'pending').order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (existing && Number(existing.amount) === amount && existing.currency === currency) return json(req, 200, { orderId: existing.id, manual: true });
    const { data: order, error } = await db.from('orders').insert({
      user_id: user.id, user_email: profile?.email ?? user.email, kind, product_id: productId, amount, currency,
      promotion_code: promotion, provider: 'manual', status: 'pending',
    }).select('id').single();
    if (error || !order) return json(req, 500, { error: 'Impossible de créer la commande' });
    return json(req, 200, { orderId: order.id, manual: true });
  }

  const available = providersFor(currency);
  const provider = method ? available.find((p) => p.id === method) : available[0];
  if (!provider) {
    return json(req, 503, { error: 'Le paiement en ligne n’est pas encore configuré. Aucun débit n’a été effectué.', code: 'PAYMENT_NOT_CONFIGURED' });
  }

  // Les tentatives précédentes encore ouvertes pour ce produit sont annulées. Si l'une d'elles est
  // malgré tout payée, le serveur l'honore (et signale un éventuel doublon pour remboursement).
  await db.from('orders').update({ status: 'cancelled' }).eq('user_id', user.id).eq('kind', kind)
    .eq('product_id', productId).eq('status', 'pending').neq('provider', 'manual');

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
      returnUrl: `${site}/paiement/retour?commande=${order.id}`,
      notifyUrl: `${fnBase}/payment-webhook?provider=${provider.id}`,
    });
    await db.from('orders').update({ provider_ref: checkout.providerRef }).eq('id', order.id);
    return json(req, 200, { orderId: order.id, redirectUrl: checkout.redirectUrl });
  } catch (e) {
    await db.from('orders').update({ status: 'failed' }).eq('id', order.id);
    console.error(e);
    return json(req, 502, { error: 'Le prestataire de paiement est indisponible. Aucun débit n’a été effectué. Réessayez plus tard.' });
  }
});
