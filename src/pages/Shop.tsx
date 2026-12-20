import { currentSiteUrl } from '../lib/site';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Download, FileText, Check, ShieldCheck, Loader2, Lock, BadgeCheck } from 'lucide-react';
import { useApp, useAuth, useContent, useToast } from '../state/AppProvider';
import { callFunction, isSupabaseConfigured, supabase } from '../lib/supabase';
import { formatMoney } from '../lib/money';
import { Badge, Button, Card, DemoBadge, EmptyState, Input, Notice, PageHeader, btn } from '../components/ui';
import type { Guide, OrderStatus } from '../lib/types';
import { useSeo } from '../lib/seo';

export function GuideCover({ guide, className = '' }: { guide: Guide; className?: string }) {
  const dark = guide.cover.from !== '#FAF7EF' && guide.cover.from !== '#E3EADD';
  return (
    <div className={`relative flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-panel p-5 ${className}`} style={{ background: `linear-gradient(150deg, ${guide.cover.from}, ${guide.cover.to})` }}>
      <svg className="absolute -right-10 -top-10 h-44 w-44 opacity-25" viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r="48" fill="none" stroke={guide.cover.accent} strokeWidth="6" />
        <circle cx="50" cy="50" r="30" fill={guide.cover.accent} />
      </svg>
      <span className={`text-xs font-semibold ${dark ? 'text-white/75' : 'text-ink-500'}`}>Guide MonMenu</span>
      <div>
        <p className={`text-xl font-extrabold leading-tight ${dark ? 'text-white' : 'text-ink'}`}>{guide.title}</p>
        <span className="mt-3 block h-1 w-10 rounded-full" style={{ background: guide.cover.accent }} />
      </div>
    </div>
  );
}

function priceLabel(g: Guide, zone: string) {
  if (zone === 'europe') return g.priceEur === null ? 'Tarif Europe bientôt disponible' : formatMoney(g.priceEur, 'EUR');
  return formatMoney(g.priceFcfa, 'XOF');
}

export default function Shop() {
  useSeo({ title: 'Guides pratiques', description: 'Guides à télécharger pour organiser les repas de la famille : batch cooking, petits budgets, conservation.' });
  const { guides } = useContent();
  const { zone } = useApp();
  const list = guides.filter((g) => g.published);
  return (
    <div>
      <PageHeader title="Guides" subtitle="Des guides PDF pour organiser vos repas sur un mois entier. Le téléchargement s’ouvre après un paiement confirmé." />
      {!list.length && <EmptyState title="Aucun guide publié pour l’instant">Les guides sont en préparation. Ils apparaîtront ici dès leur publication.</EmptyState>}
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4">
        {list.map((g) => (
          <Link key={g.id} to={`/app/boutique/${g.id}`} className="group block rounded-panel">
            <GuideCover guide={g} className="press transition-transform duration-300 ease-out group-hover:-translate-y-1" />
            <p className="mt-3 font-bold leading-snug [overflow-wrap:anywhere]">{g.title}</p>
            <p className="tnum text-sm font-semibold text-terra-700">{priceLabel(g, zone)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function GuideDetail() {
  const { id } = useParams();
  const { guides } = useContent();
  const { zone, currency, tier } = useApp();
  const { session } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const g = guides.find((x) => x.id === id);
  const [busy, setBusy] = useState(false);
  const [promo, setPromo] = useState('');
  const [paid, setPaid] = useState(false);
  useSeo(g ? { title: g.title, description: g.subtitle || g.description } : { title: 'Guide introuvable', description: 'Ce lien ne correspond à aucun guide publié.', noindex: true });

  useEffect(() => {
    if (!supabase || !session || !g) return;
    supabase.from('orders').select('id').eq('kind', 'guide').eq('product_id', g.id).eq('status', 'paid').limit(1)
      .then(({ data }) => setPaid(Boolean(data?.length)));
  }, [session, g]);

  if (!g) return <EmptyState title="Guide introuvable" action={<Link to="/app/boutique" className={btn('primary')}>Voir les guides</Link>}>Ce lien ne correspond à aucun guide publié.</EmptyState>;
  const included = g.exclusiveFamily && tier === 'family';
  const price = zone === 'europe' ? g.priceEur : currency ? g.priceFcfa : null;

  const buy = async () => {
    if (!isSupabaseConfigured) return;
    if (!session) return nav(`/connexion?retour=/app/boutique/${g.id}`);
    setBusy(true);
    const res = await callFunction<{ redirectUrl: string }>('create-checkout', { kind: 'guide', productId: g.id, promoCode: promo || undefined });
    setBusy(false);
    if (res.data?.redirectUrl) window.location.href = res.data.redirectUrl;
    else toast(res.error ?? 'Le paiement n’a pas pu démarrer. Réessayez dans un instant.', 'error');
  };

  const download = async () => {
    setBusy(true);
    const res = await callFunction<{ url: string }>('guide-download', { guideId: g.id });
    setBusy(false);
    if (res.data?.url) window.location.href = res.data.url;
    else toast(res.error ?? 'Le téléchargement n’a pas pu démarrer. Réessayez dans un instant.', 'error');
  };

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/app/boutique" className="press -ml-2 mb-3 inline-flex h-11 items-center gap-1 rounded-full px-2 text-sm font-semibold text-ink-500 hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden /> Guides</Link>
      <div className="grid gap-8 md:grid-cols-[280px_1fr]">
        <GuideCover guide={g} className="mx-auto w-full max-w-[280px]" />
        <div>
          <Badge tone="olive"><FileText className="h-3 w-3" /> Guide PDF</Badge>
          <h1 className="mt-3 text-title font-extrabold text-olive-800">{g.title}</h1>
          <p className="mt-2 text-lg text-ink-700">{g.subtitle}</p>
          <p className="mt-4 leading-relaxed text-ink-700">{g.description}</p>
          <ul className="mt-4 space-y-2">
            {g.highlights.map((h) => <li key={h} className="flex gap-2"><Check className="mt-0.5 h-5 w-5 shrink-0 text-olive-500" aria-hidden />{h}</li>)}
          </ul>

          <Card tone="sand" className="mt-6 p-5">
            <p className="tnum text-3xl font-extrabold">{price === null ? 'Prix à venir' : formatMoney(price, zone === 'europe' ? 'EUR' : 'XOF')}</p>
            {price === null && <p className="text-sm text-ink-500">{zone === 'europe' ? 'Le tarif pour l’Europe sera bientôt disponible.' : 'L’achat n’est pas encore disponible dans votre pays.'}</p>}
            {paid || included ? (
              <Button size="lg" className="mt-4 w-full" onClick={download} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Télécharger le PDF
              </Button>
            ) : !isSupabaseConfigured ? (
              <Notice tone="warn" className="mt-4" title="Paiement non configuré">
                Le paiement en ligne nécessite la configuration du serveur et d’un prestataire de paiement. Aucun achat n’est simulé : le guide
                ne pourra être téléchargé qu’après un paiement réel confirmé par le serveur.
              </Notice>
            ) : !g.storagePath ? (
              <Notice className="mt-4" title="Bientôt disponible">Ce guide est en cours de finalisation. Il sera proposé à l’achat dès que le fichier sera prêt.</Notice>
            ) : (
              <>
                <Input value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} placeholder="Code promotionnel (facultatif)" className="mt-4" aria-label="Code promotionnel" />
                <Button size="lg" variant="accent" className="mt-3 w-full" onClick={buy} disabled={busy || price === null}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} {session ? 'Acheter ce guide' : 'Me connecter pour acheter'}
                </Button>
              </>
            )}
            <p className="mt-3 flex items-start gap-2 text-xs text-ink-500">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Paiement traité par un prestataire sécurisé. Le téléchargement n’est autorisé qu’après confirmation du paiement par notre serveur.
            </p>
          </Card>
        </div>
      </div>

      <section className="mt-10">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="text-2xl font-extrabold text-olive-800">Extrait gratuit</h2>
          {g.extract.isDemo && <DemoBadge label="Extrait de démonstration" />}
        </div>
        <Card tone="sand" className="p-6">
          <p className="font-bold">{g.extract.title}</p>
          <p className="mt-3 max-w-prose whitespace-pre-line leading-relaxed text-ink-700">{g.extract.body}</p>
        </Card>
      </section>
    </div>
  );
}

const STATUS_TEXT: Record<OrderStatus, string> = {
  pending: 'Paiement en attente de confirmation par le prestataire.',
  paid: 'Paiement confirmé. Merci !',
  failed: 'Le paiement a échoué ou a été refusé. Aucun montant n’a été validé.',
  cancelled: 'Paiement annulé.',
  refunded: 'Paiement remboursé.',
};

/** Page de retour du prestataire : affiche l'état RÉEL de la commande lu en base (jamais d'après l'URL). */
export function PaymentReturn() {
  useSeo({ title: 'Retour de paiement', description: 'Vérification de votre paiement.', noindex: true });
  const [params] = useSearchParams();
  const id = params.get('commande');
  const [status, setStatus] = useState<OrderStatus | 'unknown' | null>(null);
  const [kind, setKind] = useState<{ kind: string; product: string } | null>(null);
  useEffect(() => {
    if (!supabase || !id) { setStatus('unknown'); return; }
    let tries = 0;
    let timer: number;
    const poll = async () => {
      const { data } = await supabase!.from('orders').select('status, kind, product_id').eq('id', id).maybeSingle();
      if (!data) { setStatus('unknown'); return; }
      setStatus(data.status);
      setKind({ kind: data.kind, product: data.product_id });
      if (data.status === 'pending' && tries++ < 20) timer = window.setTimeout(poll, 3000);
    };
    void poll();
    return () => window.clearTimeout(timer);
  }, [id]);
  return (
    <div className="mx-auto max-w-lg py-10 text-center">
      {status === null || status === 'pending' ? <Loader2 className="mx-auto h-10 w-10 animate-spin text-olive-500" /> : status === 'paid' ? <BadgeCheck className="mx-auto h-12 w-12 text-olive-500" /> : <Lock className="mx-auto h-10 w-10 text-terra-500" />}
      <h1 className="mt-4 text-2xl font-extrabold">Suivi de votre paiement</h1>
      <p className="mt-2 text-ink-500">{status === 'unknown' ? 'Nous ne trouvons pas cette commande. Si un montant a été débité, gardez le reçu du prestataire et contactez-nous.' : status ? STATUS_TEXT[status] : 'Vérification auprès du serveur…'}</p>
      {status === 'paid' && kind?.kind === 'guide' && <Link to={`/app/boutique/${kind.product}`} className={`mt-6 ${btn('primary', 'lg')}`}>Télécharger mon guide</Link>}
      {status === 'paid' && kind?.kind === 'subscription' && (
        <button type="button" onClick={() => { window.location.assign(currentSiteUrl('app')); }} className={`mt-6 ${btn('primary', 'lg')}`}>
          Ouvrir MonMenu
        </button>
      )}
    </div>
  );
}
