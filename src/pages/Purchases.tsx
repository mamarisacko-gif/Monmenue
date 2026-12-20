import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Loader2, Printer, ReceiptText, RefreshCw } from 'lucide-react';
import { useApp, useAuth, useContent, useToast } from '../state/AppProvider';
import { callFunction, supabase } from '../lib/supabase';
import { toOrder } from '../state/contentRepo';
import { formatMoney } from '../lib/money';
import {
  daysLeft, formatDate, ORDER_STATUS_USER, orderRef, productLabel, providerLabel, receiptLabel, RENEWAL_WARNING_DAYS,
} from '../lib/commerce';
import type { Order } from '../lib/types';
import { Badge, Button, ButtonLink, Card, EmptyState, Logo, Notice, PageHeader, Sheet } from '../components/ui';
import { ManualPaymentStep } from '../components/Checkout';
import { useSeo } from '../lib/seo';

function useMyOrders() {
  const { session } = useAuth();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!supabase || !session) { setOrders([]); return; }
    const { data, error: e } = await supabase.from('orders').select('*').eq('user_id', session.userId).order('created_at', { ascending: false });
    if (e) setError('Vos achats n’ont pas pu être chargés. Vérifiez votre connexion.');
    else setOrders((data ?? []).map(toOrder));
  }, [session]);
  useEffect(() => { void load(); }, [load]);
  return { orders, error, reload: load };
}

/** Abonnement en cours, date de fin, renouvellement. */
export function SubscriptionCard() {
  const app = useApp();
  const sub = app.subscription;
  const name = { free: 'Gratuit', premium: 'Premium', family: 'Famille' }[app.tier];
  const left = sub ? daysLeft(sub.until) : null;
  return (
    <Card tone="sand" className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-ink-500">Offre actuelle</p>
          <p className="text-2xl font-extrabold">{name}</p>
          {sub && (
            <p className="mt-1 text-ink-700">
              {sub.pilot ? 'Accès testeur offert' : 'Payé'} jusqu’au <strong>{formatDate(sub.until)}</strong>
              {left !== null && left <= RENEWAL_WARNING_DAYS && <>, soit {left <= 1 ? 'moins d’un jour' : `${left} jours`}</>}
            </p>
          )}
          {!sub && app.previewUnlock && <p className="mt-1 text-ink-700">Version pilote : toutes les fonctions sont ouvertes à tous pendant les tests.</p>}
        </div>
        {sub && !sub.pilot ? (
          <ButtonLink to="/app/offres" variant={left !== null && left <= RENEWAL_WARNING_DAYS ? 'accent' : 'secondary'} size="sm">
            <RefreshCw className="h-4 w-4" aria-hidden /> Ajouter 30 jours
          </ButtonLink>
        ) : (
          <ButtonLink to="/app/offres" size="sm">Voir les offres</ButtonLink>
        )}
      </div>
      {sub && !sub.pilot && (
        <p className="mt-3 text-sm text-ink-500">
          Pas de prélèvement automatique : l’abonnement s’arrête de lui-même à la date indiquée. Pour continuer,
          payez 30 jours de plus ; ils s’ajoutent à la période en cours. Il n’y a rien à résilier.
        </p>
      )}
    </Card>
  );
}

export default function Purchases() {
  useSeo({ title: 'Mes achats', description: 'Abonnement, guides achetés et reçus.', noindex: true });
  const { session, configured } = useAuth();
  const { guides, offers } = useContent();
  const { orders, error, reload } = useMyOrders();
  const [manual, setManual] = useState<Order | null>(null);
  const toast = useToast();
  const [downloading, setDownloading] = useState<string | null>(null);

  const download = async (guideId: string) => {
    setDownloading(guideId);
    const res = await callFunction<{ url: string }>('guide-download', { guideId });
    setDownloading(null);
    if (res.data?.url) window.location.href = res.data.url;
    else toast(res.error ?? 'Le téléchargement n’a pas pu démarrer. Réessayez dans un instant.', 'error');
  };

  if (!configured) {
    return (
      <div>
        <PageHeader title="Mes achats" />
        <Notice>Les achats nécessitent le serveur MonMenu, qui n’est pas connecté dans cette démonstration. Aucun paiement n’est simulé.</Notice>
      </div>
    );
  }
  if (!session) {
    return (
      <EmptyState title="Connectez-vous pour voir vos achats" action={<ButtonLink to="/connexion?retour=/app/achats">Me connecter</ButtonLink>}>
        Vos abonnements, guides et reçus sont rattachés à votre compte.
      </EmptyState>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Mes achats" subtitle="Votre abonnement, vos guides et vos reçus." />
      <SubscriptionCard />
      <h2 className="mb-3 mt-10 text-xl font-extrabold text-olive-800">Historique</h2>
      {error && <Notice tone="warn">{error}</Notice>}
      {orders === null ? (
        <p className="flex items-center gap-2 text-ink-500"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Chargement…</p>
      ) : orders.length === 0 ? (
        <EmptyState icon={<ReceiptText className="h-6 w-6" aria-hidden />} title="Aucun achat pour l’instant"
          action={<ButtonLink to="/app/boutique" variant="secondary">Voir les guides</ButtonLink>}>
          Vos abonnements et guides achetés apparaîtront ici, avec leur reçu.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => {
            const st = ORDER_STATUS_USER[o.status];
            const receipt = receiptLabel(o);
            return (
              <li key={o.id}>
                <Card className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold [overflow-wrap:anywhere]">{productLabel(o, guides, offers)}</p>
                      <p className="text-sm text-ink-500">
                        {formatDate(o.createdAt)}, {providerLabel(o.provider).toLowerCase()}, référence {orderRef(o.id)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="tnum font-extrabold">{formatMoney(o.amount, o.currency)}</p>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                  </div>
                  {o.status === 'pending' && o.provider === 'manual' && (
                    <p className="mt-3 text-sm text-ink-700">
                      {o.customerReference
                        ? <>Référence envoyée ({o.customerReference}). Notre équipe vérifie la réception du paiement.</>
                        : 'Envoyez le paiement puis indiquez la référence de la transaction.'}
                    </p>
                  )}
                  {o.status === 'refunded' && o.refundedAmount !== null && (
                    <p className="mt-3 text-sm text-ink-700">Remboursement de {formatMoney(o.refundedAmount!, o.currency)} enregistré le {formatDate(o.refundedAt!)}.</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {o.status === 'paid' && receipt && (
                      <ButtonLink to={`/app/achats/${o.id}`} variant="secondary" size="sm"><ReceiptText className="h-4 w-4" aria-hidden /> Reçu {receipt}</ButtonLink>
                    )}
                    {o.status === 'paid' && o.kind === 'guide' && (
                      <Button size="sm" onClick={() => download(o.productId)} disabled={downloading === o.productId}>
                        {downloading === o.productId ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />} Télécharger le PDF
                      </Button>
                    )}
                    {o.status === 'pending' && o.provider === 'manual' && !o.customerReference && (
                      <Button size="sm" onClick={() => setManual(o)}>Voir les consignes de paiement</Button>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-sm text-ink-500">
        Une question sur un paiement ? <Link to="/contact" className="font-semibold text-olive-700 underline">Écrivez-nous</Link> en indiquant la référence de la commande.
      </p>
      {manual && (
        <Sheet open onClose={() => setManual(null)} title="Paiement manuel">
          <ManualPaymentStep orderId={manual.id} priceLabel={formatMoney(manual.amount, manual.currency)} onDone={() => { setManual(null); void reload(); }} />
        </Sheet>
      )}
    </div>
  );
}

/** Reçu imprimable d'une commande payée. Les données sont relues sur le serveur. */
export function Receipt() {
  const { id } = useParams();
  const { session } = useAuth();
  const { guides, offers, settings } = useContent();
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  useSeo({ title: 'Reçu', description: 'Reçu de paiement MonMenu.', noindex: true });
  useEffect(() => {
    if (!supabase || !session || !id) { setOrder(null); return; }
    supabase.from('orders').select('*').eq('id', id).maybeSingle().then(({ data }) => setOrder(data ? toOrder(data) : null));
  }, [id, session]);

  if (order === undefined) return <p className="flex items-center gap-2 text-ink-500"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Chargement du reçu…</p>;
  if (!order || order.status !== 'paid' && order.status !== 'refunded' || !order.receiptNumber) {
    return <EmptyState title="Reçu indisponible" action={<ButtonLink to="/app/achats" variant="secondary">Mes achats</ButtonLink>}>Un reçu est émis uniquement pour une commande dont le paiement a été confirmé.</EmptyState>;
  }
  const seller = settings.seller;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <Link to="/app/achats" className="press -ml-2 inline-flex h-11 items-center gap-1 rounded-full px-2 text-sm font-semibold text-ink-500 hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden /> Mes achats</Link>
        <Button variant="secondary" size="sm" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden /> Imprimer ou enregistrer en PDF</Button>
      </div>
      <Card className="p-6 sm:p-10 print:shadow-none print:ring-0">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Logo />
            {seller?.name && <p className="mt-3 font-semibold">{seller.name}</p>}
            {seller?.address && <p className="whitespace-pre-line text-sm text-ink-500">{seller.address}</p>}
            {seller?.registration && <p className="text-sm text-ink-500">{seller.registration}</p>}
          </div>
          <div className="text-right">
            <p className="text-2xl font-extrabold">Reçu</p>
            <p className="tnum font-semibold">{receiptLabel(order)}</p>
            <p className="text-sm text-ink-500">{formatDate(order.paidAt ?? order.createdAt, true)}</p>
          </div>
        </div>
        <dl className="mt-8 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="text-ink-500">Client</dt><dd className="[overflow-wrap:anywhere]">{order.userEmail}</dd>
          <dt className="text-ink-500">Commande</dt><dd className="tnum">{orderRef(order.id)}</dd>
          <dt className="text-ink-500">Moyen de paiement</dt><dd>{providerLabel(order.provider)}</dd>
          {order.providerRef && <><dt className="text-ink-500">Référence du paiement</dt><dd className="[overflow-wrap:anywhere]">{order.providerRef}</dd></>}
        </dl>
        <table className="mt-8 w-full text-sm">
          <thead><tr className="border-b border-ink/10 text-left text-ink-500"><th className="py-2 font-semibold">Désignation</th><th className="py-2 text-right font-semibold">Montant</th></tr></thead>
          <tbody>
            <tr className="border-b border-ink/10">
              <td className="py-3">{productLabel(order, guides, offers)}{order.promotionCode && <span className="block text-ink-500">Code promotionnel {order.promotionCode}</span>}</td>
              <td className="tnum py-3 text-right">{formatMoney(order.amount, order.currency)}</td>
            </tr>
          </tbody>
          <tfoot><tr><td className="pt-3 font-bold">Total payé</td><td className="tnum pt-3 text-right text-lg font-extrabold">{formatMoney(order.amount, order.currency)}</td></tr></tfoot>
        </table>
        {order.status === 'refunded' && (
          <Notice className="mt-6" title="Commande remboursée">Remboursement de {formatMoney(order.refundedAmount ?? order.amount, order.currency)} enregistré le {formatDate(order.refundedAt!)}.</Notice>
        )}
        {!seller?.name && <p className="mt-8 text-xs text-ink-300 print:hidden">Les coordonnées légales du vendeur seront ajoutées sur les reçus dès qu’elles seront renseignées par l’administration.</p>}
      </Card>
    </div>
  );
}

/** Rappel d'expiration, affiché sur l'accueil de l'application 5 jours avant la fin. */
export function RenewalReminder() {
  const app = useApp();
  const sub = app.subscription;
  if (!sub || sub.pilot) return null;
  const left = daysLeft(sub.until);
  if (left > RENEWAL_WARNING_DAYS) return null;
  return (
    <Notice className="mb-6" title={left <= 1 ? 'Votre abonnement se termine aujourd’hui' : `Votre abonnement se termine dans ${left} jours`}>
      Sans renouvellement, vous repasserez à l’offre gratuite le {formatDate(sub.until)}. Vos menus et listes sont conservés.{' '}
      <Link to="/app/offres" className="font-semibold underline">Ajouter 30 jours</Link>
    </Notice>
  );
}

