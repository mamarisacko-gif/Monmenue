import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, BarChart3, BookOpen, Carrot, Globe2, FileText, BadgePercent, Receipt, HeartPulse, Tag, Bell, Users, ShieldAlert, Plus, Trash2, Pencil, Inbox,
} from 'lucide-react';
import { useAuth, useContent } from '../../state/AppProvider';
import { can, ROLE_LABEL, type AdminResource } from '../../lib/permissions';
import { Badge, Button, Card, Field, Input, Logo, Notice, Select, Sheet, Textarea, Toggle } from '../../components/ui';
import { isSupabaseConfigured } from '../../lib/supabase';
import { formatMoney } from '../../lib/money';
import { uid } from '../../lib/util';
import { CUISINES, COUNTRIES, CATEGORY_LABEL, SHELF_LABEL } from '../../data/reference';
import type { Order, PlanOffer, Promotion, Role } from '../../lib/types';
import type { AdminUser, NotificationTemplate } from '../../state/contentRepo';
import { AdminSection, ReadOnlyNote, useAdminAction } from './kit';
import { RecipesAdmin, IngredientsAdmin, GuidesAdmin } from './CatalogAdmin';
import { HealthAdmin } from './HealthAdmin';
import { ContactAdmin } from './ContactAdmin';
import { useSeo } from '../../lib/seo';

const TABS: { id: AdminResource; label: string; icon: typeof BarChart3 }[] = [
  { id: 'stats', label: 'Statistiques', icon: BarChart3 },
  { id: 'recipes', label: 'Recettes', icon: BookOpen },
  { id: 'ingredients', label: 'Ingrédients', icon: Carrot },
  { id: 'cuisines', label: 'Pays et catégories', icon: Globe2 },
  { id: 'guides', label: 'Guides PDF', icon: FileText },
  { id: 'pricing', label: 'Abonnements', icon: BadgePercent },
  { id: 'orders', label: 'Paiements', icon: Receipt },
  { id: 'health', label: 'Contenus santé', icon: HeartPulse },
  { id: 'promotions', label: 'Promotions', icon: Tag },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'messages', label: 'Contact et messages', icon: Inbox },
  { id: 'users', label: 'Utilisateurs', icon: Users },
];

export default function Admin() {
  useSeo({ title: 'Administration', description: 'Espace d’administration MonMenu.', noindex: true });
  const { roles, configured, session, ready } = useAuth();
  const [params, setParams] = useSearchParams();
  const allowed = TABS.filter((t) => can(roles, t.id));
  const tab = allowed.find((t) => t.id === params.get('onglet')) ?? allowed[0];

  if (configured && !ready) return <div className="grid min-h-dvh place-items-center text-ink-500">Chargement…</div>;
  if (!allowed.length) return <AccessGate signedIn={Boolean(session)} />;

  return (
    <div className="min-h-dvh bg-cream">
      {!configured && <DemoRoleBar />}
      <header className="sticky top-0 z-30 border-b border-ink/[.06] bg-cream/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/" aria-label="MonMenu, accueil" className="inline-flex min-h-11 items-center"><Logo /></Link>
            <Badge tone="olive">Administration</Badge>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-ink-500 sm:inline">{roles.filter((r) => r !== 'user').map((r) => ROLE_LABEL[r]).join(', ')}</span>
            <Link to="/app" className="inline-flex items-center gap-1 font-semibold text-ink-700"><ArrowLeft className="h-4 w-4" /> Application</Link>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6" aria-label="Rubriques d’administration">
          {allowed.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setParams({ onglet: t.id })}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold transition ${tab.id === t.id ? 'bg-olive-500 text-white' : 'text-ink-700 hover:bg-ink/5'}`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {tab.id === 'stats' && <StatsAdmin />}
        {tab.id === 'recipes' && <RecipesAdmin />}
        {tab.id === 'ingredients' && <IngredientsAdmin />}
        {tab.id === 'cuisines' && <CuisinesAdmin />}
        {tab.id === 'guides' && <GuidesAdmin />}
        {tab.id === 'pricing' && <PricingAdmin />}
        {tab.id === 'orders' && <OrdersAdmin />}
        {tab.id === 'health' && <HealthAdmin />}
        {tab.id === 'promotions' && <PromotionsAdmin />}
        {tab.id === 'notifications' && <TemplatesAdmin />}
        {tab.id === 'messages' && <ContactAdmin />}
        {tab.id === 'users' && <UsersAdmin />}
      </main>
    </div>
  );
}

const DEMO_ROLES: { label: string; roles: Role[] }[] = [
  { label: 'Administrateur', roles: ['admin'] },
  { label: 'Éditeur culinaire', roles: ['culinary_editor'] },
  { label: 'Relecteur santé', roles: ['health_reviewer'] },
];

function DemoRoleBar() {
  const { roles, setDemoRoles } = useAuth();
  return (
    <div className="bg-terra-600 px-4 py-2 text-sm text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2">
        <span className="inline-flex items-center gap-2 font-semibold"><ShieldAlert className="h-4 w-4" /> Démonstration locale non sécurisée</span>
        <span className="text-white/85">Rôle simulé :</span>
        {DEMO_ROLES.map((d) => (
          <button key={d.label} type="button" onClick={() => setDemoRoles(d.roles)} className={`rounded-full px-3 py-1 text-xs font-semibold ${roles.join() === d.roles.join() ? 'bg-white text-terra-700' : 'bg-white/15 hover:bg-white/25'}`}>
            {d.label}
          </button>
        ))}
        <button type="button" onClick={() => setDemoRoles([])} className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold hover:bg-white/25">Quitter</button>
      </div>
    </div>
  );
}

function AccessGate({ signedIn }: { signedIn: boolean }) {
  const { configured, setDemoRoles } = useAuth();
  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-4">
      <Card className="max-w-lg p-8">
        <Logo />
        <h1 className="mt-6 text-2xl font-extrabold">Administration</h1>
        {configured ? (
          <>
            <p className="mt-2 text-ink-500">Accès réservé aux comptes disposant d’un rôle (administrateur, éditeur culinaire ou relecteur santé). Les droits sont vérifiés par le serveur.</p>
            <div className="mt-6 flex gap-2">
              {!signedIn && <Link to="/connexion?retour=/admin" className="inline-flex h-11 items-center rounded-full bg-olive-500 px-5 font-semibold text-white">Se connecter</Link>}
              <Link to="/app" className="inline-flex h-11 items-center rounded-full px-5 font-semibold text-ink-700 ring-1 ring-ink/10">Retour à l’application</Link>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-ink-500">
              Le serveur n’étant pas configuré, l’administration peut être explorée en <strong>démonstration locale</strong> : les modifications restent dans ce navigateur.
              Cette démonstration n’offre <strong>aucune sécurité</strong> ; en production, l’accès est contrôlé par Supabase (rôles et règles RLS).
            </p>
            <div className="mt-6 grid gap-2 sm:grid-cols-3">
              {DEMO_ROLES.map((d) => <Button key={d.label} variant="secondary" onClick={() => setDemoRoles(d.roles)}>{d.label}</Button>)}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

// ─────────────────────────────── Statistiques ───────────────────────────────
const STAT_LABEL: Record<string, string> = {
  users: 'Comptes', onboarded: 'Foyers configurés', recipes_published: 'Recettes publiées', recipes_demo: 'Recettes de démonstration',
  meal_plans: 'Menus enregistrés', favorites: 'Favoris', health_published: 'Contenus santé publiés', health_pending: 'Contenus santé en circuit',
  orders_paid: 'Commandes payées', active_subscriptions: 'Abonnements actifs',
};

function StatsAdmin() {
  const { repo, recipes, ingredients, guides } = useContent();
  const [stats, setStats] = useState<Record<string, number | null> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { repo.stats().then(setStats, (e) => setError(e.message)); }, [repo]);
  return (
    <AdminSection title="Statistiques" subtitle="Chiffres réels issus de la base de données. Aucun chiffre n’est estimé.">
      {error && <Notice tone="warn">{error}</Notice>}
      {!isSupabaseConfigured && <Notice className="mb-4">En démonstration locale, seules les statistiques de contenu sont disponibles. Les statistiques d’utilisation et de vente nécessitent Supabase.</Notice>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats && Object.entries(stats).map(([k, v]) => (
          <Card key={k} className="p-5">
            <p className="text-sm text-ink-500">{STAT_LABEL[k] ?? k}</p>
            <p className="mt-1 text-3xl font-extrabold">{v === null ? <span className="text-ink-300">—</span> : v.toLocaleString('fr-FR')}</p>
          </Card>
        ))}
        <Card className="p-5"><p className="text-sm text-ink-500">Ingrédients référencés</p><p className="mt-1 text-3xl font-extrabold">{ingredients.length}</p></Card>
        <Card className="p-5"><p className="text-sm text-ink-500">Guides</p><p className="mt-1 text-3xl font-extrabold">{guides.length}</p></Card>
        <Card className="p-5"><p className="text-sm text-ink-500">Recettes gratuites</p><p className="mt-1 text-3xl font-extrabold">{recipes.filter((r) => r.free).length}</p></Card>
      </div>
    </AdminSection>
  );
}

// ─────────────────────────────── Pays et catégories ───────────────────────────────
function CuisinesAdmin() {
  return (
    <AdminSection title="Pays et catégories" subtitle="Référentiels utilisés par le catalogue, le générateur et la tarification.">
      <Notice className="mb-5">
        Ces référentiels sont définis dans le code (src/data/reference.ts) et dans les tables <code>countries</code> et <code>cuisines</code>.
        Toute évolution (nouvelle cuisine, nouveau pays) nécessite une mise à jour coordonnée de l’application et de la base : elle n’est donc pas modifiable depuis cet écran.
      </Notice>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="mb-3 font-bold">Cuisines ({CUISINES.length})</h3>
          <ul className="space-y-2 text-sm">{CUISINES.map((c) => <li key={c.id}><strong>{c.label}</strong><span className="block text-ink-500">{c.countries}</span></li>)}</ul>
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-bold">Pays ({COUNTRIES.length})</h3>
          <ul className="space-y-1 text-sm">
            {COUNTRIES.map((c) => (
              <li key={c.code} className="flex justify-between gap-2"><span>{c.name}</span><span className="text-ink-500">{c.currency ?? 'devise non gérée'}</span></li>
            ))}
          </ul>
        </Card>
        <Card className="space-y-5 p-5">
          <div>
            <h3 className="mb-3 font-bold">Catégories de recettes</h3>
            <div className="flex flex-wrap gap-1.5">{Object.values(CATEGORY_LABEL).map((l) => <Badge key={l}>{l}</Badge>)}</div>
          </div>
          <div>
            <h3 className="mb-3 font-bold">Rayons de la liste de courses</h3>
            <div className="flex flex-wrap gap-1.5">{Object.values(SHELF_LABEL).map((l) => <Badge key={l}>{l}</Badge>)}</div>
          </div>
        </Card>
      </div>
    </AdminSection>
  );
}

// ─────────────────────────────── Abonnements ───────────────────────────────
function PricingAdmin() {
  const { offers, settings, repo } = useContent();
  const { roles } = useAuth();
  const write = can(roles, 'pricing', 'write');
  const run = useAdminAction();
  const [edit, setEdit] = useState<PlanOffer | null>(null);
  return (
    <AdminSection title="Abonnements et tarifs" subtitle="Les prix sont relus par le serveur au moment du paiement : modifier un prix ici modifie le montant réellement facturé.">
      {!write && <ReadOnlyNote />}
      <Card className="mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="max-w-xl">
          <p className="font-bold">Aperçu : toutes les fonctionnalités débloquées</p>
          <p className="text-sm text-ink-500">Utile pendant la phase de test. À désactiver avant l’ouverture commerciale pour appliquer les limites de l’offre gratuite.</p>
        </div>
        <Toggle label="Aperçu toutes fonctionnalités" checked={settings.previewUnlockAll} disabled={!write} onChange={(v) => run(() => repo.setSetting('preview_unlock_all', v))} />
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        {offers.map((o) => (
          <Card key={o.id} className="p-5">
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-extrabold">{o.name}</h3>
              {write && <Button size="sm" variant="ghost" onClick={() => setEdit(o)} aria-label={`Modifier ${o.name}`}><Pencil className="h-4 w-4" /></Button>}
            </div>
            <p className="text-sm text-ink-500">{o.tagline}</p>
            <p className="mt-3 font-bold">{o.priceFcfa ? `${formatMoney(o.priceFcfa, 'XOF')} / mois` : 'Gratuit'}</p>
            <p className="text-sm text-ink-500">Europe : {o.priceEur === null ? 'non défini' : `${formatMoney(o.priceEur, 'EUR')} / mois`}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{o.features.map((f) => <li key={f}>{f}</li>)}</ul>
          </Card>
        ))}
      </div>
      {edit && (
        <Sheet open onClose={() => setEdit(null)} title={`Offre ${edit.name}`}>
          <div className="space-y-4">
            <Field label="Nom" htmlFor="of-name"><Input id="of-name" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Accroche" htmlFor="of-tag"><Input id="of-tag" value={edit.tagline} onChange={(e) => setEdit({ ...edit, tagline: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Prix FCFA / mois" htmlFor="of-fcfa"><Input id="of-fcfa" type="number" min={0} step={50} value={edit.priceFcfa} onChange={(e) => setEdit({ ...edit, priceFcfa: Math.max(0, Math.round(Number(e.target.value))) })} /></Field>
              <Field label="Prix EUR / mois" hint="Vide = non commercialisé en Europe" htmlFor="of-eur">
                <Input id="of-eur" type="number" min={0} step={0.01} value={edit.priceEur ?? ''} onChange={(e) => setEdit({ ...edit, priceEur: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })} />
              </Field>
            </div>
            <Field label="Avantages (un par ligne)" htmlFor="of-feat"><Textarea id="of-feat" rows={5} value={edit.features.join('\n')} onChange={(e) => setEdit({ ...edit, features: e.target.value.split('\n') })} /></Field>
            <Button className="w-full" onClick={async () => { if (await run(() => repo.saveOffer({ ...edit, features: edit.features.map((f) => f.trim()).filter(Boolean) }))) setEdit(null); }}>Enregistrer</Button>
          </div>
        </Sheet>
      )}
    </AdminSection>
  );
}

// ─────────────────────────────── Paiements ───────────────────────────────
const ORDER_STATUS: Record<Order['status'], { label: string; tone: 'neutral' | 'olive' | 'terra' | 'warn' }> = {
  pending: { label: 'En attente', tone: 'warn' }, paid: { label: 'Payée', tone: 'olive' }, failed: { label: 'Échouée', tone: 'terra' },
  cancelled: { label: 'Annulée', tone: 'neutral' }, refunded: { label: 'Remboursée', tone: 'neutral' },
};

function OrdersAdmin() {
  const { repo, guides, offers } = useContent();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { repo.listOrders().then(setOrders, (e) => setError(e.message)); }, [repo]);
  const product = (o: Order) => (o.kind === 'guide' ? guides.find((g) => g.id === o.productId)?.title : `Abonnement ${offers.find((f) => f.id === o.productId)?.name ?? o.productId}`) ?? o.productId;
  return (
    <AdminSection title="Commandes et paiements" subtitle="Statuts mis à jour uniquement par le serveur, après vérification auprès du prestataire de paiement. Aucune commande ne peut être marquée payée depuis cet écran.">
      {!isSupabaseConfigured && <Notice className="mb-4">Aucun paiement en démonstration locale : les commandes apparaîtront ici une fois Supabase et un prestataire de paiement configurés.</Notice>}
      {error && <Notice tone="warn">{error}</Notice>}
      {orders && orders.length === 0 && isSupabaseConfigured && <p className="text-ink-500">Aucune commande pour le moment.</p>}
      {orders && orders.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cream-100 text-left text-ink-500">
              <tr><th className="p-3">Date</th><th className="p-3">Client</th><th className="p-3">Produit</th><th className="p-3">Montant</th><th className="p-3">Prestataire</th><th className="p-3">Statut</th></tr>
            </thead>
            <tbody className="divide-y divide-ink/[.06]">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="whitespace-nowrap p-3">{new Date(o.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                  <td className="p-3">{o.userEmail || <span className="text-ink-300">compte supprimé</span>}</td>
                  <td className="p-3">{product(o)}</td>
                  <td className="whitespace-nowrap p-3 font-semibold">{formatMoney(o.amount, o.currency)}</td>
                  <td className="p-3">{o.provider ?? '—'}{o.providerRef && <span className="block text-xs text-ink-300">{o.providerRef}</span>}</td>
                  <td className="p-3"><Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </AdminSection>
  );
}

// ─────────────────────────────── Promotions ───────────────────────────────
function PromotionsAdmin() {
  const { repo } = useContent();
  const run = useAdminAction();
  const [list, setList] = useState<Promotion[]>([]);
  const [edit, setEdit] = useState<Promotion | null>(null);
  const load = useCallback(() => repo.listPromotions().then(setList), [repo]);
  useEffect(() => { void load(); }, [load]);
  const valid = edit && /^[A-Z0-9_-]{3,30}$/.test(edit.code) && edit.percentOff > 0 && edit.percentOff <= 100;
  return (
    <AdminSection
      title="Promotions"
      subtitle="Codes de réduction appliqués par le serveur au moment du paiement (abonnements et guides)."
      actions={<Button onClick={() => setEdit({ id: uid('new'), code: '', description: '', percentOff: 10, validUntil: null, active: true })}><Plus className="h-4 w-4" /> Nouveau code</Button>}
    >
      {list.length === 0 ? <p className="text-ink-500">Aucun code de réduction.</p> : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((p) => (
            <Card key={p.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-mono font-bold">{p.code} <Badge tone={p.active ? 'olive' : 'neutral'}>{p.active ? 'Actif' : 'Inactif'}</Badge></p>
                <p className="text-sm text-ink-500">−{p.percentOff} %, {p.validUntil ? `jusqu’au ${new Date(p.validUntil).toLocaleDateString('fr-FR')}` : 'sans date de fin'}</p>
                {p.description && <p className="text-sm">{p.description}</p>}
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setEdit(p)} aria-label={`Modifier ${p.code}`}><Pencil className="h-4 w-4" /></Button>
                <Button size="sm" variant="ghost" onClick={() => run(() => repo.deletePromotion(p.id).then(load), 'Code supprimé.', false)} aria-label={`Supprimer ${p.code}`}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {edit && (
        <Sheet open onClose={() => setEdit(null)} title="Code de réduction">
          <div className="space-y-4">
            <Field label="Code" hint="Majuscules, chiffres, - ou _ (3 à 30 caractères)" htmlFor="pr-code"><Input id="pr-code" value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase().replace(/\s/g, '') })} /></Field>
            <Field label="Description" htmlFor="pr-desc"><Input id="pr-desc" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Réduction (%)" htmlFor="pr-pct"><Input id="pr-pct" type="number" min={1} max={100} value={edit.percentOff} onChange={(e) => setEdit({ ...edit, percentOff: Math.round(Number(e.target.value)) })} /></Field>
              <Field label="Valable jusqu’au" htmlFor="pr-date"><Input id="pr-date" type="date" value={edit.validUntil?.slice(0, 10) ?? ''} onChange={(e) => setEdit({ ...edit, validUntil: e.target.value || null })} /></Field>
            </div>
            <div className="flex items-center justify-between"><span className="font-medium">Actif</span><Toggle label="Actif" checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} /></div>
            <Button className="w-full" disabled={!valid} onClick={async () => { if (await run(() => repo.savePromotion(edit).then(load), 'Code enregistré.', false)) setEdit(null); }}>Enregistrer</Button>
          </div>
        </Sheet>
      )}
    </AdminSection>
  );
}

// ─────────────────────────────── Notifications ───────────────────────────────
const TOPIC_LABEL: Record<NotificationTemplate['topic'], string> = {
  daily_menu: 'Menu du jour', weekly_plan: 'Rappel planning', shopping: 'Rappel courses', new_recipe: 'Nouvelle recette', education: 'Conseil éducatif',
};
const CHANNEL_LABEL: Record<NotificationTemplate['channel'], string> = { in_app: 'Application', push: 'Push', email: 'E-mail', whatsapp: 'WhatsApp' };

function TemplatesAdmin() {
  const { repo } = useContent();
  const run = useAdminAction();
  const [list, setList] = useState<NotificationTemplate[]>([]);
  const [edit, setEdit] = useState<NotificationTemplate | null>(null);
  const load = useCallback(() => repo.listTemplates().then(setList), [repo]);
  useEffect(() => { void load(); }, [load]);
  return (
    <AdminSection
      title="Modèles de notifications"
      subtitle="Textes préparés pour chaque sujet et canal. Les envois ne concernent que les utilisateurs ayant donné leur consentement."
      actions={<Button onClick={() => setEdit({ id: uid('new'), topic: 'daily_menu', channel: 'in_app', title: '', body: '', active: true })}><Plus className="h-4 w-4" /> Nouveau modèle</Button>}
    >
      <Notice tone="warn" className="mb-5" title="Canaux externes non connectés">
        Push, e-mail et WhatsApp ne sont pas encore reliés à un service d’envoi : aucun message n’est expédié sur ces canaux. Les modèles sont prêts pour l’intégration future.
      </Notice>
      {list.length === 0 ? <p className="text-ink-500">Aucun modèle.</p> : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((t) => (
            <Card key={t.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="mb-1 flex flex-wrap gap-1.5"><Badge>{TOPIC_LABEL[t.topic]}</Badge><Badge tone={t.channel === 'in_app' ? 'olive' : 'warn'}>{CHANNEL_LABEL[t.channel]}</Badge>{!t.active && <Badge>Inactif</Badge>}</div>
                  <p className="font-bold">{t.title}</p>
                  <p className="text-sm text-ink-500">{t.body}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setEdit(t)} aria-label={`Modifier ${t.title}`}><Pencil className="h-4 w-4" /></Button>
                  <Button size="sm" variant="ghost" onClick={() => run(() => repo.deleteTemplate(t.id).then(load), 'Modèle supprimé.', false)} aria-label={`Supprimer ${t.title}`}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      {edit && (
        <Sheet open onClose={() => setEdit(null)} title="Modèle de notification">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Sujet" htmlFor="tp-topic">
                <Select id="tp-topic" value={edit.topic} onChange={(e) => setEdit({ ...edit, topic: e.target.value as NotificationTemplate['topic'] })}>
                  {Object.entries(TOPIC_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </Select>
              </Field>
              <Field label="Canal" htmlFor="tp-ch">
                <Select id="tp-ch" value={edit.channel} onChange={(e) => setEdit({ ...edit, channel: e.target.value as NotificationTemplate['channel'] })}>
                  {Object.entries(CHANNEL_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Titre" htmlFor="tp-title"><Input id="tp-title" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            <Field label="Message" htmlFor="tp-body"><Textarea id="tp-body" rows={4} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} /></Field>
            <div className="flex items-center justify-between"><span className="font-medium">Actif</span><Toggle label="Actif" checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} /></div>
            <Button className="w-full" disabled={!edit.title.trim() || !edit.body.trim()} onClick={async () => { if (await run(() => repo.saveTemplate(edit).then(load), 'Modèle enregistré.', false)) setEdit(null); }}>Enregistrer</Button>
          </div>
        </Sheet>
      )}
    </AdminSection>
  );
}

// ─────────────────────────────── Utilisateurs ───────────────────────────────
const STAFF_ROLES: Exclude<Role, 'user'>[] = ['admin', 'culinary_editor', 'health_reviewer'];

function UsersAdmin() {
  const { repo } = useContent();
  const { session } = useAuth();
  const run = useAdminAction();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => repo.listUsers().then(setUsers, (e) => setError(e.message)), [repo]);
  useEffect(() => { void load(); }, [load]);
  const shown = (users ?? []).filter((u) => !q || u.email.toLowerCase().includes(q.toLowerCase()));
  return (
    <AdminSection title="Utilisateurs et rôles" subtitle="Attribution des rôles d’administration. Les droits sont appliqués par la base de données (RLS).">
      {!isSupabaseConfigured && <Notice className="mb-4">La liste des comptes et la gestion des rôles nécessitent Supabase. En démonstration, utilisez le sélecteur de rôle en haut de page.</Notice>}
      {error && <Notice tone="warn">{error}</Notice>}
      {users && users.length > 0 && (
        <>
          <Input className="mb-4 max-w-sm" placeholder="Rechercher un e-mail" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un utilisateur" />
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-cream-100 text-left text-ink-500">
                <tr><th className="p-3">Compte</th><th className="p-3">Pays</th><th className="p-3">Offre</th>{STAFF_ROLES.map((r) => <th key={r} className="p-3">{ROLE_LABEL[r]}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-ink/[.06]">
                {shown.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3">{u.email}<span className="block text-xs text-ink-300">inscrit le {new Date(u.createdAt).toLocaleDateString('fr-FR')}</span></td>
                    <td className="p-3">{u.country}</td>
                    <td className="p-3">{u.tier}</td>
                    {STAFF_ROLES.map((r) => (
                      <td key={r} className="p-3">
                        <Toggle
                          label={`${ROLE_LABEL[r]} pour ${u.email}`}
                          checked={u.roles.includes(r)}
                          disabled={r === 'admin' && u.id === session?.userId}
                          onChange={(v) => run(() => repo.setRole(u.id, r, v).then(load), 'Rôle mis à jour.', false)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </AdminSection>
  );
}
