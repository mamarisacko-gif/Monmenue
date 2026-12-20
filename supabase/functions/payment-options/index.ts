// POST /functions/v1/payment-options
// Moyens de paiement réellement disponibles pour la devise du compte. Aucune clé n'est renvoyée :
// seulement l'identifiant du moyen, son libellé et s'il fonctionne en mode test.
import { adminClient, cors, json, requireUser } from '../_shared/http.ts';
import { PROVIDERS, manualPaymentAvailable, providersFor } from '../_shared/payments.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'Méthode non autorisée' });
  const user = await requireUser(req);
  if (!user) return json(req, 401, { error: 'Connexion requise' });

  const db = adminClient();
  const { data: profile } = await db.from('profiles').select('country').eq('id', user.id).single();
  const { data: country } = await db.from('countries').select('currency').eq('code', profile?.country ?? '').maybeSingle();
  const currency = (country?.currency as string | null) ?? null;
  const { data: setting } = await db.from('app_settings').select('value').eq('key', 'manual_payment').maybeSingle();
  const manual = setting?.value as { enabled?: boolean; instructions?: string } | undefined;

  const methods = currency
    ? providersFor(currency).map((p) => ({ id: p.id, label: p.label, testMode: p.mode() === 'test' }))
    : [];
  if (manualPaymentAvailable(manual, currency)) {
    methods.push({ id: 'manual', label: 'Paiement manuel (validé par notre équipe)', testMode: false });
  }

  // État de configuration des prestataires : visible par l'administration seulement.
  const { data: isAdmin } = await db.from('user_roles').select('role').eq('user_id', user.id).in('role', ['admin', 'super_admin']).limit(1);
  const providers = isAdmin?.length
    ? PROVIDERS.map((p) => ({ id: p.id, label: p.label, currencies: p.currencies, configured: p.isConfigured(), testMode: p.mode() === 'test' }))
    : undefined;

  return json(req, 200, { currency, methods, providers });
});
