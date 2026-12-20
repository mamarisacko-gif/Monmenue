import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, CircleSlash, Loader2, Pencil, RotateCcw, UserPlus } from 'lucide-react';
import { useAuth, useContent } from '../../state/AppProvider';
import { can } from '../../lib/permissions';
import { callFunction, isSupabaseConfigured } from '../../lib/supabase';
import { formatMoney } from '../../lib/money';
import { formatDate, orderRef, productLabel, providerLabel, receiptLabel } from '../../lib/commerce';
import type { AuditEntry, ManualPaymentSettings, Order, OrderEvent, SellerSettings, Subscription } from '../../lib/types';
import type { AdminUser } from '../../state/contentRepo';
import { Badge, Button, Card, Chip, Field, Input, Notice, Select, Sheet, Textarea, Toggle } from '../../components/ui';
import { AdminSection, ReadOnlyNote, useAdminAction } from './kit';

export const ORDER_STATUS: Record<Order['status'], { label: string; tone: 'neutral' | 'olive' | 'terra' | 'warn' }> = {
  pending: { label: 'En attente', tone: 'warn' }, paid: { label: 'Payée', tone: 'olive' }, failed: { label: 'Échouée', tone: 'terra' },
  cancelled: { label: 'Annulée', tone: 'neutral' }, refunded: { label: 'Remboursée', tone: 'neutral' },
};
const REVIEW_LABEL: Record<NonNullable<Order['reviewReason']>, string> = {
  duplicate: 'Paiement en double : à rembourser',
  amount_mismatch: 'Montant reçu différent : à vérifier',
};
const EVENT_LABEL: Record<string, string> = {
  created: 'Commande créée', status: 'Changement de statut', amount_mismatch: 'Montant incohérent reçu', manual_confirmed: 'Paiement manuel validé',
  refund: 'Remboursement enregistré', customer_reference: 'Référence envoyée par le client', download: 'Téléchargement du guide',
};

type Filter = 'todo' | 'all' | 'pending' | 'paid' | 'refunded' | 'failed';
const needsAction = (o: Order) => (o.status === 'pending' && o.provider === 'manual') || (o.status === 'paid' && Boolean(o.reviewReason));

// ─────────────────────────────── Paiements et commandes ───────────────────────────────
export function OrdersAdmin() {
  const { repo, guides, offers } = useContent();
  const { roles } = useAuth();
  const write = can(roles, 'orders', 'write');
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('todo');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Order | null>(null);
  const load = useCallback(() => repo.listOrders().then(setOrders, (e) => setError(e.message)), [repo]);
  useEffect(() => { void load(); }, [load]);

  const todo = (orders ?? []).filter(needsAction).length;
  const shown = (orders ?? []).filter((o) => (filter === 'todo' ? needsAction(o) : filter === 'all' || o.status === filter))
    .filter((o) => !q || [o.userEmail, orderRef(o.id), o.customerReference, o.providerRef].some((v) => v?.toLowerCase().includes(q.toLowerCase())));

  return (
    <AdminSection
      title="Paiements et commandes"
      subtitle="Une commande passe à « Payée » uniquement après vérification serveur auprès du prestataire, ou après validation d’un paiement manuel par un administrateur. Toutes les actions sont journalisées."
    >
      {!write && <ReadOnlyNote />}
      {!isSupabaseConfigured && <Notice className="mb-4">Aucun paiement en démonstration locale : les commandes apparaîtront ici une fois Supabase et un moyen de paiement configurés.</Notice>}
      {write && isSupabaseConfigured && <PaymentSetup />}
      {error && <Notice tone="warn">{error}</Notice>}
      {orders && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {([['todo', `À traiter (${todo})`], ['all', 'Toutes'], ['pending', 'En attente'], ['paid', 'Payées'], ['refunded', 'Remboursées'], ['failed', 'Échouées']] as [Filter, string][]).map(([id, label]) => (
              <Chip key={id} active={filter === id} onClick={() => setFilter(id)}>{label}</Chip>
            ))}
            <Input className="ml-auto max-w-xs" placeholder="E-mail ou référence" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher une commande" />
          </div>
          {shown.length === 0 ? (
            <p className="rounded-panel bg-white p-6 text-ink-500 ring-1 ring-ink/[.06]">{filter === 'todo' ? 'Rien à traiter : aucun paiement manuel en attente, aucun doublon signalé.' : 'Aucune commande dans cette catégorie.'}</p>
          ) : (
            <Card className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-cream-100 text-left text-ink-500">
                  <tr><th className="p-3">Date</th><th className="p-3">Client</th><th className="p-3">Produit</th><th className="p-3">Montant</th><th className="p-3">Moyen</th><th className="p-3">Statut</th><th className="p-3"><span className="sr-only">Détail</span></th></tr>
                </thead>
                <tbody className="divide-y divide-ink/[.06]">
                  {shown.map((o) => (
                    <tr key={o.id}>
                      <td className="whitespace-nowrap p-3">{new Date(o.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}<span className="block text-xs text-ink-300">{orderRef(o.id)}</span></td>
                      <td className="p-3 [overflow-wrap:anywhere]">{o.userEmail || <span className="text-ink-300">compte supprimé</span>}</td>
                      <td className="p-3">{productLabel(o, guides, offers)}</td>
                      <td className="tnum whitespace-nowrap p-3 font-semibold">{formatMoney(o.amount, o.currency)}</td>
                      <td className="p-3">{providerLabel(o.provider)}{o.customerReference && <span className="block text-xs text-ink-500">Réf. client : {o.customerReference}</span>}</td>
                      <td className="p-3">
                        <Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge>
                        {o.reviewReason && o.status === 'paid' && <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-terra-700"><AlertTriangle className="h-3.5 w-3.5" aria-hidden />{REVIEW_LABEL[o.reviewReason]}</span>}
                      </td>
                      <td className="p-3"><Button size="sm" variant="ghost" onClick={() => setOpen(o)}>Détail</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}
      {open && <OrderSheet order={open} write={write} onClose={() => setOpen(null)} onChanged={async () => { const list = await repo.listOrders(); setOrders(list); setOpen(list.find((x) => x.id === open.id) ?? null); }} />}
    </AdminSection>
  );
}

function OrderSheet({ order: o, write, onClose, onChanged }: { order: Order; write: boolean; onClose: () => void; onChanged: () => Promise<void> }) {
  const { repo, guides, offers } = useContent();
  const run = useAdminAction();
  const [events, setEvents] = useState<OrderEvent[] | null>(null);
  const [mode, setMode] = useState<'view' | 'confirm' | 'refund' | 'cancel'>('view');
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState(String(o.amount));
  useEffect(() => { repo.listOrderEvents(o.id).then(setEvents, () => setEvents([])); }, [repo, o.id, o.status]);
  const done = async () => { setMode('view'); setNote(''); await onChanged(); };

  return (
    <Sheet open onClose={onClose} title={`Commande ${orderRef(o.id)}`} wide>
      <div className="space-y-6">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
          <dt className="text-ink-500">Client</dt><dd className="[overflow-wrap:anywhere]">{o.userEmail || 'compte supprimé'}</dd>
          <dt className="text-ink-500">Produit</dt><dd>{productLabel(o, guides, offers)}</dd>
          <dt className="text-ink-500">Montant</dt><dd className="tnum font-semibold">{formatMoney(o.amount, o.currency)}{o.promotionCode && ` (code ${o.promotionCode})`}</dd>
          <dt className="text-ink-500">Moyen</dt><dd>{providerLabel(o.provider)}</dd>
          <dt className="text-ink-500">Statut</dt><dd><Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge></dd>
          {o.providerRef && <><dt className="text-ink-500">Référence prestataire</dt><dd className="[overflow-wrap:anywhere]">{o.providerRef}</dd></>}
          {o.customerReference && <><dt className="text-ink-500">Référence du client</dt><dd className="[overflow-wrap:anywhere]">{o.customerReference}</dd></>}
          {receiptLabel(o) && <><dt className="text-ink-500">Reçu</dt><dd className="tnum">{receiptLabel(o)}</dd></>}
          {o.adminNote && <><dt className="text-ink-500">Note</dt><dd>{o.adminNote}</dd></>}
          {o.status === 'refunded' && <><dt className="text-ink-500">Remboursement</dt><dd>{formatMoney(o.refundedAmount ?? 0, o.currency)} le {formatDate(o.refundedAt!)} : {o.refundReason}</dd></>}
        </dl>
        {o.reviewReason && o.status === 'paid' && <Notice tone="warn" title={REVIEW_LABEL[o.reviewReason]}>{o.reviewReason === 'duplicate' ? 'Ce client avait déjà payé ce guide. Remboursez ce second paiement chez le prestataire, puis enregistrez le remboursement ici.' : 'Le prestataire a confirmé un montant ou une devise différents de la commande : elle n’a pas été activée. Vérifiez la transaction chez le prestataire.'}</Notice>}

        {write && mode === 'view' && (
          <div className="flex flex-wrap gap-2">
            {o.provider === 'manual' && (o.status === 'pending' || o.status === 'cancelled' || o.status === 'failed') && (
              <Button onClick={() => setMode('confirm')}><CheckCircle2 className="h-4 w-4" aria-hidden /> Valider le paiement reçu</Button>
            )}
            {o.status === 'paid' && o.amount > 0 && <Button variant="secondary" onClick={() => setMode('refund')}><RotateCcw className="h-4 w-4" aria-hidden /> Enregistrer un remboursement</Button>}
            {o.status === 'pending' && <Button variant="ghost" onClick={() => setMode('cancel')}><CircleSlash className="h-4 w-4" aria-hidden /> Annuler la commande</Button>}
          </div>
        )}
        {mode === 'confirm' && (
          <Card tone="sand" className="space-y-3 p-4">
            <p className="text-sm">Validez seulement après avoir vu le montant de <strong>{formatMoney(o.amount, o.currency)}</strong> arriver sur le compte de réception, avec la référence {orderRef(o.id)}{o.customerReference ? ` ou ${o.customerReference}` : ''}.</p>
            <Field label="Référence de la transaction vérifiée" htmlFor="ord-note"><Input id="ord-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
            <div className="flex gap-2">
              <Button disabled={note.trim().length < 3} onClick={async () => { if (await run(() => repo.confirmManualOrder(o.id, note).then((r) => { if (r !== 'paid') throw new Error(`Validation impossible (${r}).`); }), 'Paiement validé : l’achat est activé.', false)) await done(); }}>Confirmer la validation</Button>
              <Button variant="ghost" onClick={() => setMode('view')}>Retour</Button>
            </div>
          </Card>
        )}
        {mode === 'refund' && (
          <Card tone="sand" className="space-y-3 p-4">
            <p className="text-sm">Effectuez d’abord le remboursement chez le prestataire (ou par transfert), puis enregistrez-le ici. L’accès acheté sera retiré.</p>
            <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
              <Field label={`Montant (${o.currency})`} htmlFor="ref-amount"><Input id="ref-amount" type="number" inputMode="decimal" min={0} max={o.amount} step={o.currency === 'EUR' ? 0.01 : 5} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
              <Field label="Motif" htmlFor="ref-reason"><Input id="ref-reason" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
            </div>
            <div className="flex gap-2">
              <Button disabled={note.trim().length < 3 || !(Number(amount) > 0) || Number(amount) > o.amount} onClick={async () => { if (await run(() => repo.refundOrder(o.id, Number(amount), note), 'Remboursement enregistré.', false)) await done(); }}>Enregistrer le remboursement</Button>
              <Button variant="ghost" onClick={() => setMode('view')}>Retour</Button>
            </div>
          </Card>
        )}
        {mode === 'cancel' && (
          <Card tone="sand" className="space-y-3 p-4">
            <Field label="Motif de l’annulation" htmlFor="can-reason"><Input id="can-reason" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
            <div className="flex gap-2">
              <Button onClick={async () => { if (await run(() => repo.cancelOrder(o.id, note), 'Commande annulée.', false)) await done(); }}>Annuler la commande</Button>
              <Button variant="ghost" onClick={() => setMode('view')}>Retour</Button>
            </div>
          </Card>
        )}

        <div>
          <h3 className="mb-2 font-bold">Journal de la transaction</h3>
          {events === null ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : (
            <ol className="space-y-2 border-l-2 border-olive-200 pl-4 text-sm">
              {events.map((e) => (
                <li key={e.id}>
                  <span className="font-semibold">{EVENT_LABEL[e.kind] ?? e.kind}</span>{' '}
                  <span className="text-ink-500">{new Date(e.at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'medium' })}, {e.actor ? 'par un utilisateur' : 'par le serveur'}</span>
                  {Object.keys(e.details).length > 0 && <span className="block text-xs text-ink-500 [overflow-wrap:anywhere]">{Object.entries(e.details).map(([k, v]) => `${k} : ${String(v)}`).join(', ')}</span>}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </Sheet>
  );
}

/** État des moyens de paiement, paiement manuel, identité du vendeur. Aucune clé n'est affichée ni saisie ici. */
function PaymentSetup() {
  const { settings, repo } = useContent();
  const run = useAdminAction();
  const [providers, setProviders] = useState<{ id: string; label: string; currencies: string[]; configured: boolean; testMode: boolean }[] | null>(null);
  const [manual, setManual] = useState<ManualPaymentSettings>(settings.manualPayment ?? { enabled: false, instructions: '' });
  const [seller, setSeller] = useState<SellerSettings>(settings.seller ?? { name: '', address: '', registration: '' });
  const [edit, setEdit] = useState<'manual' | 'seller' | null>(null);
  useEffect(() => { callFunction<{ providers?: typeof providers }>('payment-options', {}).then((r) => setProviders(r.data?.providers ?? [])); }, []);

  return (
    <div className="mb-8 grid gap-4 lg:grid-cols-3">
      <Card className="p-5">
        <h3 className="font-bold">Prestataires de paiement</h3>
        {providers === null ? <Loader2 className="mt-3 h-4 w-4 animate-spin" aria-hidden /> : (
          <ul className="mt-3 space-y-2 text-sm">
            {providers.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{p.label} <span className="text-ink-500">({p.currencies.join(', ')})</span></span>
                {p.configured ? <Badge tone={p.testMode ? 'warn' : 'olive'}>{p.testMode ? 'Mode test' : 'Paiements réels'}</Badge> : <Badge>Non configuré</Badge>}
              </li>
            ))}
            {providers.length === 0 && <li className="text-ink-500">État indisponible (fonction payment-options non déployée).</li>}
          </ul>
        )}
        <p className="mt-3 text-xs text-ink-500">Les clés se saisissent dans les secrets des Edge Functions Supabase, jamais dans le site ni dans cet écran.</p>
      </Card>
      <Card className="p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold">Paiement manuel</h3>
          <Button size="sm" variant="ghost" onClick={() => setEdit('manual')} aria-label="Modifier le paiement manuel"><Pencil className="h-4 w-4" aria-hidden /></Button>
        </div>
        <p className="mt-2 text-sm">{settings.manualPayment?.enabled ? <Badge tone="olive">Proposé aux clients</Badge> : <Badge>Désactivé</Badge>}</p>
        <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-ink-500">{settings.manualPayment?.instructions || 'Aucune consigne saisie.'}</p>
      </Card>
      <Card className="p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold">Vendeur sur les reçus</h3>
          <Button size="sm" variant="ghost" onClick={() => setEdit('seller')} aria-label="Modifier le vendeur"><Pencil className="h-4 w-4" aria-hidden /></Button>
        </div>
        <p className="mt-2 text-sm">{settings.seller?.name || <span className="text-ink-500">Non renseigné : les reçus n’affichent que la marque MonMenu.</span>}</p>
      </Card>
      {edit === 'manual' && (
        <Sheet open onClose={() => setEdit(null)} title="Paiement manuel">
          <div className="space-y-4">
            <Notice>Le client envoie lui-même le montant (par exemple Orange Money) avec la référence de sa commande ; un administrateur valide ensuite la commande après avoir vu le paiement arriver.</Notice>
            <div className="flex items-center justify-between gap-3"><span className="font-semibold">Proposer le paiement manuel</span><Toggle label="Proposer le paiement manuel" checked={manual.enabled} onChange={(v) => setManual({ ...manual, enabled: v })} /></div>
            <Field label="Consignes affichées au client" hint="Numéro de réception, nom du bénéficiaire, opérateur. Le montant et la référence sont ajoutés automatiquement." htmlFor="man-ins">
              <Textarea id="man-ins" rows={5} maxLength={600} value={manual.instructions} onChange={(e) => setManual({ ...manual, instructions: e.target.value })} />
            </Field>
            <Button className="w-full" disabled={manual.enabled && !manual.instructions.trim()} onClick={async () => { if (await run(() => repo.setSetting('manual_payment', { enabled: manual.enabled, instructions: manual.instructions.trim() }))) setEdit(null); }}>Enregistrer</Button>
          </div>
        </Sheet>
      )}
      {edit === 'seller' && (
        <Sheet open onClose={() => setEdit(null)} title="Vendeur sur les reçus">
          <div className="space-y-4">
            <Field label="Raison sociale ou nom" htmlFor="sel-name"><Input id="sel-name" maxLength={120} value={seller.name} onChange={(e) => setSeller({ ...seller, name: e.target.value })} /></Field>
            <Field label="Adresse" htmlFor="sel-addr"><Textarea id="sel-addr" rows={3} maxLength={300} value={seller.address} onChange={(e) => setSeller({ ...seller, address: e.target.value })} /></Field>
            <Field label="Immatriculation (RCCM, NIF…)" htmlFor="sel-reg"><Input id="sel-reg" maxLength={120} value={seller.registration} onChange={(e) => setSeller({ ...seller, registration: e.target.value })} /></Field>
            <Button className="w-full" onClick={async () => { if (await run(() => repo.setSetting('seller', { name: seller.name.trim(), address: seller.address.trim(), registration: seller.registration.trim() }))) setEdit(null); }}>Enregistrer</Button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

// ─────────────────────────────── Abonnements et accès testeurs ───────────────────────────────
export function SubscriptionsPanel() {
  const { repo } = useContent();
  const { roles } = useAuth();
  const write = can(roles, 'pricing', 'write');
  const run = useAdminAction();
  const [subs, setSubs] = useState<Subscription[] | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [grant, setGrant] = useState<{ email: string; tier: 'premium' | 'family'; days: number; note: string } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const load = useCallback(() => Promise.all([repo.listSubscriptions().then(setSubs), repo.listUsers().then(setUsers)]).catch(() => setSubs([])), [repo]);
  useEffect(() => { void load(); }, [load]);
  const emailOf = useMemo(() => new Map(users.map((u) => [u.id, u.email])), [users]);
  const now = Date.now();
  const active = (s: Subscription) => s.status === 'active' && new Date(s.currentPeriodEnd).getTime() > now;
  const shown = (subs ?? []).filter((s) => showAll || active(s));
  const target = grant ? users.find((u) => u.email.toLowerCase() === grant.email.trim().toLowerCase()) : undefined;

  if (!isSupabaseConfigured) return null;
  return (
    <div className="mt-10">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-xl font-extrabold">Abonnements en cours</h3>
          <p className="text-sm text-ink-500">Abonnements payés et accès testeurs offerts pendant la version pilote (90 jours au plus).</p>
        </div>
        <div className="flex gap-2">
          <Chip active={showAll} onClick={() => setShowAll(!showAll)}>Afficher les terminés</Chip>
          {write && <Button size="sm" onClick={() => setGrant({ email: '', tier: 'premium', days: 30, note: '' })}><UserPlus className="h-4 w-4" aria-hidden /> Offrir un accès testeur</Button>}
        </div>
      </div>
      {subs === null ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : shown.length === 0 ? (
        <p className="rounded-panel bg-white p-6 text-ink-500 ring-1 ring-ink/[.06]">Aucun abonnement {showAll ? '' : 'en cours'}.</p>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cream-100 text-left text-ink-500"><tr><th className="p-3">Compte</th><th className="p-3">Offre</th><th className="p-3">Origine</th><th className="p-3">Fin</th><th className="p-3">Statut</th><th className="p-3"><span className="sr-only">Action</span></th></tr></thead>
            <tbody className="divide-y divide-ink/[.06]">
              {shown.map((s) => (
                <tr key={s.id}>
                  <td className="p-3 [overflow-wrap:anywhere]">{emailOf.get(s.userId) ?? s.userId.slice(0, 8)}{s.note && <span className="block text-xs text-ink-500">{s.note}</span>}</td>
                  <td className="p-3">{s.tier === 'family' ? 'Famille' : 'Premium'}</td>
                  <td className="p-3">{providerLabel(s.provider)}</td>
                  <td className="whitespace-nowrap p-3">{formatDate(s.currentPeriodEnd)}</td>
                  <td className="p-3"><Badge tone={active(s) ? 'olive' : 'neutral'}>{active(s) ? 'Actif' : s.status === 'cancelled' ? 'Arrêté' : 'Terminé'}</Badge></td>
                  <td className="p-3">{write && active(s) && <Button size="sm" variant="ghost" onClick={() => { if (window.confirm('Arrêter cet accès maintenant ? Aucun remboursement n’est effectué par cette action.')) void run(() => repo.endSubscription(s.id).then(load), 'Accès arrêté.', false); }}>Arrêter</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {grant && (
        <Sheet open onClose={() => setGrant(null)} title="Offrir un accès testeur">
          <div className="space-y-4">
            <Field label="E-mail du compte testeur" hint={grant.email && !target ? 'Aucun compte avec cet e-mail : la personne doit d’abord créer son compte.' : undefined} htmlFor="pil-email">
              <Input id="pil-email" type="email" list="pil-users" value={grant.email} onChange={(e) => setGrant({ ...grant, email: e.target.value })} />
              <datalist id="pil-users">{users.map((u) => <option key={u.id} value={u.email} />)}</datalist>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Offre" htmlFor="pil-tier"><Select id="pil-tier" value={grant.tier} onChange={(e) => setGrant({ ...grant, tier: e.target.value as 'premium' | 'family' })}><option value="premium">Premium</option><option value="family">Famille</option></Select></Field>
              <Field label="Durée (jours)" htmlFor="pil-days"><Input id="pil-days" type="number" inputMode="numeric" min={1} max={90} value={grant.days} onChange={(e) => setGrant({ ...grant, days: Math.max(1, Math.min(90, Math.round(Number(e.target.value) || 1))) })} /></Field>
            </div>
            <Field label="Note (facultative)" htmlFor="pil-note"><Input id="pil-note" maxLength={200} value={grant.note} onChange={(e) => setGrant({ ...grant, note: e.target.value })} /></Field>
            <Button className="w-full" disabled={!target} onClick={async () => { if (target && await run(() => repo.grantPilot(target.id, grant.tier, grant.days, grant.note).then(load), 'Accès testeur offert.', false)) setGrant(null); }}>Offrir l’accès</Button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

// ─────────────────────────────── Journal des actions d'administration ───────────────────────────────
const AUDIT_ACTION: Record<string, string> = {
  insert: 'Création', update: 'Modification', delete: 'Suppression', confirm_manual_payment: 'Paiement manuel validé', refund: 'Remboursement', cancel_order: 'Commande annulée',
};
const AUDIT_TABLE: Record<string, string> = {
  user_roles: 'Rôles', plan_offers: 'Offres et tarifs', guides: 'Guides', promotions: 'Promotions', app_settings: 'Réglages', subscriptions: 'Abonnements', orders: 'Commandes',
};

export function AuditAdmin() {
  const { repo } = useContent();
  const [rows, setRows] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { repo.listAudit().then(setRows, (e) => setError(e.message)); }, [repo]);
  return (
    <AdminSection title="Journal des actions" subtitle="Rôles, tarifs, guides, promotions, réglages, abonnements et opérations de paiement effectués par l’équipe. Ce journal ne peut être ni modifié ni effacé.">
      {!isSupabaseConfigured && <Notice className="mb-4">Le journal est tenu par la base de données Supabase ; il est vide en démonstration locale.</Notice>}
      {error && <Notice tone="warn">{error}</Notice>}
      {rows && rows.length === 0 && isSupabaseConfigured && <p className="text-ink-500">Aucune action enregistrée.</p>}
      {rows && rows.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cream-100 text-left text-ink-500"><tr><th className="p-3">Date</th><th className="p-3">Par</th><th className="p-3">Action</th><th className="p-3">Détail</th></tr></thead>
            <tbody className="divide-y divide-ink/[.06]">
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="whitespace-nowrap p-3">{new Date(r.at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                  <td className="p-3 [overflow-wrap:anywhere]">{r.actorEmail ?? '—'}</td>
                  <td className="p-3">{AUDIT_ACTION[r.action] ?? r.action}<span className="block text-xs text-ink-500">{AUDIT_TABLE[r.targetTable] ?? r.targetTable}{r.targetId ? ` : ${r.targetId.length > 20 ? `${r.targetId.slice(0, 8)}…` : r.targetId}` : ''}</span></td>
                  <td className="max-w-md p-3 text-xs text-ink-500 [overflow-wrap:anywhere]">{summarize(r.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </AdminSection>
  );
}

function summarize(d: Record<string, unknown>): string {
  return Object.entries(d).slice(0, 6).map(([k, v]) => {
    if (v && typeof v === 'object' && 'avant' in (v as object)) {
      const c = v as { avant: unknown; après: unknown };
      return `${k} : ${short(c.avant)} → ${short(c.après)}`;
    }
    return `${k} : ${short(v)}`;
  }).join(' ; ');
}
function short(v: unknown): string {
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s && s.length > 60 ? `${s.slice(0, 57)}…` : s ?? '—';
}
