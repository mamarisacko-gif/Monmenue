// POST /functions/v1/guide-download  { guideId }
// Délivre une URL signée de courte durée UNIQUEMENT si une commande payée (confirmée par le serveur)
// existe pour ce guide, ou si le guide est exclusif à l'offre Famille et que l'abonnement est actif.
import { adminClient, cors, json, requireUser } from '../_shared/http.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'Méthode non autorisée' });
  const user = await requireUser(req);
  if (!user) return json(req, 401, { error: 'Connexion requise' });

  const { guideId } = await req.json().catch(() => ({}));
  if (typeof guideId !== 'string' || guideId.length > 60) return json(req, 400, { error: 'Guide invalide' });

  const db = adminClient();
  const { data: guide } = await db.from('guides').select('storage_path, exclusive_family').eq('id', guideId).maybeSingle();
  if (!guide) return json(req, 404, { error: 'Guide introuvable' });

  // Seule une commande au statut « payée » ouvre le téléchargement (une commande remboursée ne l'ouvre plus).
  const { data: paid } = await db.from('orders').select('id').eq('user_id', user.id).eq('kind', 'guide')
    .eq('product_id', guideId).eq('status', 'paid').order('paid_at', { ascending: true }).limit(1).maybeSingle();
  let allowed = Boolean(paid);
  if (!allowed && guide.exclusive_family) {
    const { data: tier } = await db.rpc('current_tier', { uid: user.id });
    allowed = tier === 'family';
  }
  if (!allowed) return json(req, 403, { error: 'Aucun paiement confirmé pour ce guide.' });
  if (!guide.storage_path) return json(req, 409, { error: 'Le fichier de ce guide n’a pas encore été déposé.' });

  const { data, error } = await db.storage.from('guides').createSignedUrl(guide.storage_path, 120, { download: true });
  if (error || !data) return json(req, 500, { error: 'Lien de téléchargement indisponible' });
  if (paid) {
    await db.from('order_events').insert({ order_id: paid.id, actor: user.id, kind: 'download', details: {} });
  }
  return json(req, 200, { url: data.signedUrl, expiresIn: 120 });
});
