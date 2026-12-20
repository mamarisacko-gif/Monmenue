import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Download, LogOut, Trash2, Bell, Lock, Wallet, Settings2, ShieldCheck, Search, X, Plug } from 'lucide-react';
import { useApp, useAuth, useToast } from '../state/AppProvider';
import { PreferencesFields } from '../components/PreferencesForm';
import { Badge, Button, ButtonLink, Card, Field, Input, Notice, PageHeader, Select, Sheet, Toggle } from '../components/ui';
import { INGREDIENTS, INGREDIENT_MAP } from '../data/ingredients';
import { formatMoney, currencySymbol } from '../lib/money';
import { normalize } from '../lib/util';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { logConsent } from '../state/sync';
import type { NotificationChannel, NotificationTopic } from '../lib/types';
import type { PriceUnit } from '../lib/prices';
import { useSeo } from '../lib/seo';

const CHANNELS: { id: NotificationChannel; label: string; status: 'ready' | 'partial' | 'soon'; note: string }[] = [
  { id: 'in_app', label: 'Dans l’application', status: 'ready', note: 'Messages affichés dans l’onglet Notifications.' },
  { id: 'push', label: 'Notifications push', status: 'soon', note: 'Intégration prévue : nécessite un serveur d’envoi (clés VAPID). Non connectée.' },
  { id: 'email', label: 'E-mail', status: 'soon', note: 'Intégration prévue : nécessite un service d’envoi d’e-mails. Non connectée.' },
  { id: 'whatsapp', label: 'WhatsApp', status: 'soon', note: 'Intégration prévue via l’API WhatsApp Business. Non connectée.' },
];
const TOPICS: { id: NotificationTopic; label: string }[] = [
  { id: 'daily_menu', label: 'Proposition du menu du jour' },
  { id: 'weekly_plan', label: 'Rappel de préparation du menu hebdomadaire' },
  { id: 'shopping', label: 'Rappel de la liste de courses' },
  { id: 'new_recipe', label: 'Nouvelle recette' },
  { id: 'education', label: 'Conseil éducatif' },
];
const PRICE_UNITS: { id: PriceUnit; label: string }[] = [
  { id: 'kg', label: 'le kg' }, { id: 'l', label: 'le litre' }, { id: 'piece', label: 'la pièce' }, { id: 'botte', label: 'la botte' }, { id: 'gousse', label: 'la gousse' },
];

export default function Account() {
  useSeo({ title: 'Mon compte', description: 'Réglages du foyer, préférences, abonnement et données de votre compte MonMenu.', noindex: true });
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 50);
  }, [hash]);
  return (
    <div className="mx-auto max-w-3xl space-y-12">
      <PageHeader title="Compte et réglages" />
      <AccountSection />
      <Section id="preferences" icon={Settings2} title="Préférences du foyer" subtitle="Elles s’appliquent aux prochains menus composés.">
        <PrefsEditor />
      </Section>
      <Section id="prix" icon={Wallet} title="Mes prix" subtitle="Indiquez les prix que vous payez au marché pour estimer le coût de vos menus et de vos courses. MonMenu ne fournit aucun prix.">
        <PricesEditor />
      </Section>
      <Section id="notifications" icon={Bell} title="Notifications" subtitle="Facultatives. Aucun message n’est envoyé sans votre consentement.">
        <NotificationsEditor />
      </Section>
      <Section id="confidentialite" icon={ShieldCheck} title="Données personnelles" subtitle="Exportez ou supprimez vos données à tout moment.">
        <PrivacyPanel />
      </Section>
      <Section id="configuration" icon={Plug} title="État des services" subtitle="Ce qui fonctionne déjà, et ce qui attend encore la connexion d’un service externe.">
        <IntegrationsStatus />
      </Section>
    </div>
  );
}

function Section({ id, icon: Icon, title, subtitle, children }: { id: string; icon: typeof Bell; title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <div className="mb-1 flex items-center gap-2">
        <Icon className="h-5 w-5 text-olive-600" aria-hidden />
        <h2 className="text-xl font-extrabold text-olive-800">{title}</h2>
      </div>
      {subtitle && <p className="mb-4 max-w-prose text-sm text-ink-500">{subtitle}</p>}
      <Card className="p-5 sm:p-6">{children}</Card>
    </section>
  );
}

function AccountSection() {
  const { session, configured, signOut } = useAuth();
  const { tier, previewUnlock, subscription } = useApp();
  const tierName = { free: 'Gratuit', premium: 'Premium', family: 'Famille' }[tier];
  return (
    <Card tone="sand" className="flex flex-wrap items-center gap-4 p-5 sm:p-6">
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-olive-800 text-xl font-extrabold text-cream" aria-hidden>
        {(session?.email?.[0] ?? 'M').toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{session?.email ?? 'Sans compte, sur cet appareil'}</p>
        <p className="text-sm text-ink-500">
          Offre : <strong>{tierName}</strong>
          {subscription && `, jusqu’au ${new Date(subscription.until).toLocaleDateString('fr-FR', { dateStyle: 'long' })}`}
          {previewUnlock && !subscription && ', toutes les fonctions ouvertes (version pilote)'}
        </p>
      </div>
      {session ? (
        <Button variant="secondary" size="sm" onClick={() => signOut()}><LogOut className="h-4 w-4" aria-hidden /> Me déconnecter</Button>
      ) : configured ? (
        <div className="flex gap-2">
          <ButtonLink to="/connexion" variant="secondary" size="sm">Me connecter</ButtonLink>
          <ButtonLink to="/inscription" size="sm">Créer mon compte</ButtonLink>
        </div>
      ) : (
        <p className="w-full text-sm text-ink-500">Les comptes ouvriront dès que le serveur sera connecté. En attendant, tout est enregistré sur cet appareil.</p>
      )}
      {session ? <ButtonLink to="/app/achats" variant="ghost" size="sm">Abonnement et achats</ButtonLink> : <ButtonLink to="/app/offres" variant="ghost" size="sm">Voir les offres</ButtonLink>}
    </Card>
  );
}

function PrefsEditor() {
  const app = useApp();
  return <PreferencesFields value={app.prefs} onChange={(p) => app.setPrefs(p)} sections={['location', 'household', 'meals', 'cuisines', 'time', 'skill', 'equipment', 'budget', 'allergies', 'diets', 'avoid']} />;
}

function PricesEditor() {
  const app = useApp();
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [per, setPer] = useState<PriceUnit>('kg');
  const matches = useMemo(() => {
    const n = normalize(q);
    return n ? INGREDIENTS.filter((i) => i.id !== 'eau' && normalize(i.name).includes(n)).slice(0, 6) : [];
  }, [q]);
  if (!app.currency) return <Notice>La saisie de prix est disponible en FCFA et en euros. Choisissez un pays de la zone FCFA ou euro dans vos préférences.</Notice>;
  const entries = Object.entries(app.prices).filter(([, p]) => p.currency === app.currency);
  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-[1fr_120px_130px_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden />
          <Input value={selected ? INGREDIENT_MAP[selected]?.name ?? '' : q} onChange={(e) => { setSelected(null); setQ(e.target.value); }} placeholder="Ingrédient" className="pl-10" aria-label="Ingrédient" />
          {!selected && matches.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-panel bg-white shadow-float">
              {matches.map((m) => (
                <li key={m.id}><button type="button" className="min-h-11 w-full px-4 py-2 text-left hover:bg-sand" onClick={() => { setSelected(m.id); setQ(''); }}>{m.name}</button></li>
              ))}
            </ul>
          )}
        </div>
        <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={`Prix (${currencySymbol(app.currency)})`} aria-label="Prix" />
        <Select value={per} onChange={(e) => setPer(e.target.value as PriceUnit)} aria-label="Unité">
          {PRICE_UNITS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </Select>
        <Button
          disabled={!selected || !amount || !(Number(amount.replace(',', '.')) >= 0)}
          onClick={() => { app.setPrice(selected!, { per, amount: Number(amount.replace(',', '.')) }); setSelected(null); setAmount(''); }}
        >
          Ajouter
        </Button>
      </div>
      {entries.length ? (
        <ul className="divide-y divide-ink/[.06]">
          {entries.map(([id, p]) => (
            <li key={id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>{INGREDIENT_MAP[id]?.name ?? id}</span>
              <span className="flex items-center gap-2 font-semibold">
                {formatMoney(p.amount, p.currency)} / {PRICE_UNITS.find((u) => u.id === p.per)?.label.replace(/^(le|la) /, '')}
                <button type="button" onClick={() => app.setPrice(id, null)} className="rounded-full p-1.5 text-ink-500 hover:bg-terra-50" aria-label={`Supprimer le prix de ${INGREDIENT_MAP[id]?.name}`}><X className="h-4 w-4" /></button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-500">Aucun prix enregistré.</p>
      )}
    </div>
  );
}

function NotificationsEditor() {
  const app = useApp();
  const { session } = useAuth();
  const n = app.notifications;
  const consent = Boolean(n.consentGivenAt);
  const setConsent = (v: boolean) => {
    app.update({
      notifications: v
        ? { ...n, consentGivenAt: new Date().toISOString(), channels: { ...n.channels, in_app: true } }
        : { consentGivenAt: null, channels: { in_app: false, push: false, email: false, whatsapp: false }, topics: n.topics },
    });
    if (supabase && session) void logConsent(session.userId, 'notifications', v);
  };
  return (
    <div className="space-y-5">
      <label className="flex items-start gap-3 rounded-2xl bg-cream p-4">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5 accent-olive-500" />
        <span className="text-sm">
          <strong>J’accepte de recevoir des notifications de MonMenu</strong> selon les canaux et sujets choisis ci-dessous. Je peux retirer ce consentement à tout moment.
          {n.consentGivenAt && <span className="block text-xs text-ink-500">Consentement donné le {new Date(n.consentGivenAt).toLocaleString('fr-FR')}</span>}
        </span>
      </label>
      <div>
        <p className="mb-2 text-sm font-bold">Canaux</p>
        <ul className="divide-y divide-ink/[.06]">
          {CHANNELS.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="flex items-center gap-2 font-medium">{c.label} {c.status === 'soon' && <Badge tone="warn">Non connecté</Badge>}</p>
                <p className="text-xs text-ink-500">{c.note}</p>
              </div>
              <Toggle
                label={c.label}
                checked={n.channels[c.id]}
                disabled={!consent || c.status === 'soon'}
                onChange={(v) => app.update({ notifications: { ...n, channels: { ...n.channels, [c.id]: v } } })}
              />
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-2 text-sm font-bold">Sujets</p>
        <ul className="divide-y divide-ink/[.06]">
          {TOPICS.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-4 py-3">
              <span className="text-[15px]">{t.label}</span>
              <Toggle label={t.label} checked={n.topics[t.id]} disabled={!consent} onChange={(v) => app.update({ notifications: { ...n, topics: { ...n.topics, [t.id]: v } } })} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PrivacyPanel() {
  const app = useApp();
  const { session, signOut } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  const exportData = async () => {
    let data: unknown;
    if (supabase && session) {
      const { data: remote, error } = await supabase.rpc('export_my_data');
      if (error) return toast(error.message, 'error');
      data = { serveur: remote, appareil: localData(app) };
    } else data = { appareil: localData(app) };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `monmenu-mes-donnees-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const remove = async () => {
    setBusy(true);
    try {
      if (supabase && session) {
        const { error } = await supabase.rpc('delete_my_account');
        if (error) throw new Error(error.message);
        await signOut();
      }
      app.resetLocal();
      localStorage.removeItem('monmenu.demoRoles');
      toast(session ? 'Votre compte et vos données ont été supprimés.' : 'Les données de cet appareil ont été effacées.', 'success');
      nav('/');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 text-sm">
      <p className="text-ink-500">
        MonMenu ne collecte aucune donnée médicale. Données traitées : préférences du foyer, favoris, menus, listes de courses, prix saisis et
        consentements. <Link to="/legal/confidentialite" className="font-semibold text-olive-700 underline underline-offset-2">Politique de confidentialité</Link>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={exportData}><Download className="h-4 w-4" /> Exporter mes données (JSON)</Button>
        <Button variant="danger" className="h-auto min-h-12 max-w-full whitespace-normal py-2 text-center" onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4 shrink-0" aria-hidden /> {session ? 'Supprimer mon compte' : 'Effacer les données de cet appareil'}</Button>
      </div>
      <Sheet open={confirm} onClose={() => setConfirm(false)} title={session ? 'Supprimer définitivement mon compte' : 'Effacer les données locales'}>
        <p className="text-sm text-ink-700">
          {session
            ? 'Votre profil, vos préférences, favoris, menus, listes et consentements seront supprimés définitivement. Les commandes sont conservées de façon anonymisée pour les obligations comptables.'
            : 'Préférences, favoris, menus et liste de courses enregistrés sur cet appareil seront effacés.'}
        </p>
        <Field label="Tapez SUPPRIMER pour confirmer" htmlFor="confirm-del">
          <Input id="confirm-del" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </Field>
        <Button variant="danger" className="mt-4 w-full" disabled={typed !== 'SUPPRIMER' || busy} onClick={remove}>
          <Lock className="h-4 w-4" /> Confirmer la suppression
        </Button>
      </Sheet>
    </div>
  );
}

function localData(app: ReturnType<typeof useApp>) {
  const { prefs, favorites, currentPlan, savedPlans, shoppingList, prices, notifications, pantry, notes, consents } = app;
  return { prefs, favorites, currentPlan, savedPlans, shoppingList, prices, notifications, pantry, notes, consents };
}

function IntegrationsStatus() {
  const rows: [string, boolean, string][] = [
    ['Base de données et comptes (Supabase)', isSupabaseConfigured, isSupabaseConfigured ? 'Connecté' : 'À configurer : VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY'],
    ['Paiement en ligne (CinetPay, Stripe…)', false, 'À configurer côté serveur (Edge Functions et clés du prestataire)'],
    ['Notifications push', false, 'Non connecté — serveur d’envoi à mettre en place'],
    ['E-mails', false, 'Non connecté — service d’envoi à choisir'],
    ['WhatsApp Business', false, 'Non connecté — compte WhatsApp Business requis'],
  ];
  return (
    <ul className="divide-y divide-ink/[.06] text-sm">
      {rows.map(([label, ok, note]) => (
        <li key={label} className="flex items-start justify-between gap-4 py-3">
          <span>
            <span className="block font-medium">{label}</span>
            <span className="text-xs text-ink-500">{note}</span>
          </span>
          <Badge tone={ok ? 'olive' : 'warn'}>{ok ? 'Actif' : 'Non connecté'}</Badge>
        </li>
      ))}
    </ul>
  );
}
