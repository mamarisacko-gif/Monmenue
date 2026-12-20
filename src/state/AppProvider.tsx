import { currentSiteUrl } from '../lib/site';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  CurrencyCode, Feature, HouseholdPreferences, MealPlan, NotificationPreferences, PantryItem, PlanTier, Recipe, RecipeNote, Role, ShoppingList,
} from '../lib/types';
import { normalizeCategory } from '../lib/shopping';
import type { PriceBook, PriceEntry } from '../lib/prices';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { hasFeature } from '../lib/entitlements';
import { COUNTRY_MAP } from '../data/reference';
import { setIngredients } from '../data/ingredients';
import { bundledSnapshot, localRepo, supabaseRepo, type Actor, type ContentRepo, type ContentSnapshot } from './contentRepo';
import * as sync from './sync';
import { uid } from '../lib/util';

// ═════════════════════════════════ Toasts ═════════════════════════════════
interface Toast { id: string; message: string; tone: 'info' | 'success' | 'error' }
const ToastCtx = createContext<(message: string, tone?: Toast['tone']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

// ═════════════════════════════════ Auth ═════════════════════════════════
export interface SessionInfo { userId: string; email: string; roles: Role[] }
interface AuthValue {
  configured: boolean;
  session: SessionInfo | null;
  ready: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string, meta: { country: string; language: string; marketing: boolean }): Promise<{ needsConfirmation: boolean }>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  /** Renvoie le lien de confirmation d'inscription (compte non vérifié). */
  resendConfirmation(email: string): Promise<void>;
  /** Vrai après ouverture d'un lien de réinitialisation : l'utilisateur doit choisir un nouveau mot de passe. */
  recovery: boolean;
  updatePassword(password: string): Promise<void>;
  /** Mode démonstration local uniquement : rôle simulé pour explorer l'administration. */
  demoRoles: Role[];
  setDemoRoles(r: Role[]): void;
  roles: Role[];
  actor: Actor;
}
const AuthCtx = createContext<AuthValue | null>(null);
export const useAuth = () => useContext(AuthCtx)!;

function frenchAuthError(message: string): string {
  if (/invalid login/i.test(message)) return 'Adresse e-mail ou mot de passe incorrect.';
  if (/already registered/i.test(message)) return 'Un compte existe déjà avec cette adresse.';
  if (/password should be/i.test(message)) return 'Le mot de passe doit contenir au moins 8 caractères.';
  if (/email not confirmed/i.test(message)) return 'Confirmez d’abord votre adresse e-mail (lien reçu par e-mail).';
  if (/rate limit/i.test(message)) return 'Trop de tentatives. Patientez quelques minutes.';
  return message;
}

function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [ready, setReady] = useState(!isSupabaseConfigured);
  const [recovery, setRecovery] = useState(false);
  const [demoRoles, setDemoRolesState] = useState<Role[]>(() => {
    try { return JSON.parse(localStorage.getItem('monmenu.demoRoles') ?? '[]'); } catch { return []; }
  });

  useEffect(() => {
    if (!supabase) return;
    const load = async (user: { id: string; email?: string } | null) => {
      if (!user) { setSession(null); setReady(true); return; }
      const { data } = await supabase!.from('user_roles').select('role').eq('user_id', user.id);
      setSession({ userId: user.id, email: user.email ?? '', roles: (data ?? []).map((r: { role: Role }) => r.role) });
      setReady(true);
    };
    supabase.auth.getSession().then(({ data }) => load(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecovery(true);
        if (!window.location.pathname.endsWith('/mot-de-passe')) window.location.assign(currentSiteUrl('mot-de-passe'));
      }
      void load(s?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const value: AuthValue = {
    configured: isSupabaseConfigured,
    session,
    ready,
    async signIn(email, password) {
      if (!supabase) throw new Error('Serveur non configuré.');
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(frenchAuthError(error.message));
    },
    async signUp(email, password, meta) {
      if (!supabase) throw new Error('Serveur non configuré.');
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: {
          emailRedirectTo: currentSiteUrl('app'),
          data: { country: meta.country, language: meta.language, terms_accepted: true, privacy_accepted: true, marketing_consent: meta.marketing },
        },
      });
      if (error) throw new Error(frenchAuthError(error.message));
      return { needsConfirmation: !data.session };
    },
    async signOut() { await supabase?.auth.signOut(); },
    async resetPassword(email) {
      if (!supabase) throw new Error('Serveur non configuré.');
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: currentSiteUrl('mot-de-passe') });
      if (error) throw new Error(frenchAuthError(error.message));
    },
    async resendConfirmation(email) {
      if (!supabase) throw new Error('Serveur non configuré.');
      const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: currentSiteUrl('app') } });
      if (error) throw new Error(frenchAuthError(error.message));
    },
    recovery,
    async updatePassword(password) {
      if (!supabase) throw new Error('Serveur non configuré.');
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(frenchAuthError(error.message));
      setRecovery(false);
    },
    demoRoles,
    setDemoRoles(r) { setDemoRolesState(r); localStorage.setItem('monmenu.demoRoles', JSON.stringify(r)); },
    roles: isSupabaseConfigured ? session?.roles ?? [] : demoRoles,
    actor: isSupabaseConfigured
      ? { id: session?.userId ?? 'anon', name: session?.email ?? '', roles: session?.roles ?? [] }
      : { id: demoRoles.includes('health_reviewer') && !demoRoles.includes('admin') ? 'demo-reviewer' : 'founder', name: demoRoles.includes('health_reviewer') && !demoRoles.includes('admin') ? 'Relecteur santé (démo)' : 'Administrateur (démo)', roles: demoRoles },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

// ═════════════════════════════════ Contenu ═════════════════════════════════
interface ContentValue extends ContentSnapshot {
  ready: boolean;
  error: string | null;
  repo: ContentRepo;
  reload(): Promise<void>;
  recipeMap: Map<string, Recipe>;
  published: Recipe[];
}
const ContentCtx = createContext<ContentValue | null>(null);
export const useContent = () => useContext(ContentCtx)!;

const CACHE_KEY = 'monmenu.contentCache.v1';

function ContentProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const repo = useMemo(() => (isSupabaseConfigured ? supabaseRepo() : localRepo), []);
  const [snap, setSnap] = useState<ContentSnapshot | null>(() => {
    if (!isSupabaseConfigured) return null;
    try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') ?? bundledSnapshot(); } catch { return bundledSnapshot(); }
  });
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const s = await repo.load();
      setIngredients(s.ingredients);
      setSnap(s);
      setError(null);
      if (repo.mode === 'supabase') localStorage.setItem(CACHE_KEY, JSON.stringify(s));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [repo]);

  // Recharge à la connexion / déconnexion : la RLS change ce qui est visible.
  useEffect(() => { void reload(); }, [reload, session?.userId]);
  useEffect(() => { if (snap) setIngredients(snap.ingredients); }, [snap]);

  const value = useMemo<ContentValue>(() => {
    const s = snap ?? { recipes: [], ingredients: [], guides: [], health: [], offers: [], settings: { previewUnlockAll: false } };
    return {
      ...s,
      ready: Boolean(snap),
      error,
      repo,
      reload,
      recipeMap: new Map(s.recipes.map((r) => [r.id, r])),
      published: s.recipes.filter((r) => r.published),
    };
  }, [snap, error, repo, reload]);
  return <ContentCtx.Provider value={value}>{children}</ContentCtx.Provider>;
}

// ═════════════════════════════════ État utilisateur ═════════════════════════════════
export interface InboxItem { id: string; title: string; body: string; createdAt: string; read: boolean; link?: string }

export interface UserState {
  prefs: HouseholdPreferences;
  favorites: string[];
  currentPlan: MealPlan | null;
  dailyPlan: MealPlan | null;
  savedPlans: MealPlan[];
  shoppingList: ShoppingList | null;
  prices: PriceBook;
  notifications: NotificationPreferences;
  pantry: PantryItem[];
  /** Notes et appréciations personnelles par recette (jamais publiées). */
  notes: Record<string, RecipeNote>;
  inbox: InboxItem[];
  consents: { termsAt: string | null; privacyAt: string | null };
}

export const DEFAULT_PREFS: HouseholdPreferences = {
  country: 'ML', language: 'fr', householdSize: 4, cuisines: [], weeklyBudget: null, maxMinutes: 90, avoidIngredients: [], diets: [], onboarded: false,
  adults: null, children: null, mealSlots: ['breakfast', 'lunch', 'dinner'], planDays: 7, skill: null, equipment: null, allergies: [], currency: null,
};
export const DEFAULT_NOTIFS: NotificationPreferences = {
  consentGivenAt: null,
  channels: { in_app: false, push: false, email: false, whatsapp: false },
  topics: { daily_menu: false, weekly_plan: false, shopping: false, new_recipe: false, education: false },
};
const EMPTY: UserState = {
  prefs: DEFAULT_PREFS, favorites: [], currentPlan: null, dailyPlan: null, savedPlans: [], shoppingList: null, prices: {},
  notifications: DEFAULT_NOTIFS, pantry: [], notes: {}, inbox: [], consents: { termsAt: null, privacyAt: null },
};
const STATE_KEY = 'monmenu.state.v1';

type Slice = 'prefs' | 'favorites' | 'currentPlan' | 'savedPlans' | 'shoppingList' | 'prices' | 'notifications' | 'pantry' | 'notes';
const SLICES: Slice[] = ['prefs', 'favorites', 'currentPlan', 'savedPlans', 'shoppingList', 'prices', 'notifications', 'pantry', 'notes'];

interface AppValue extends UserState {
  update(patch: Partial<UserState> | ((s: UserState) => Partial<UserState>)): void;
  setPrefs(p: Partial<HouseholdPreferences>): void;
  toggleFavorite(id: string): void;
  setPrice(ingredientId: string, entry: Omit<PriceEntry, 'updatedAt' | 'currency'> | null): void;
  savePlan(plan: MealPlan): void;
  deletePlan(id: string): void;
  pushInbox(item: Omit<InboxItem, 'id' | 'createdAt' | 'read'>): void;
  setNote(recipeId: string, patch: Partial<Omit<RecipeNote, 'updatedAt'>>): void;
  resetLocal(): void;
  /** Nouveau compte créé après un usage sans compte : proposer de transférer les données locales. */
  transferOffer: boolean;
  acceptTransfer(): void;
  declineTransfer(): void;
  currency: CurrencyCode | null;
  zone: 'fcfa' | 'europe' | 'other';
  tier: PlanTier;
  /** Abonnement en cours : date de fin et origine (payé ou accès testeur offert). */
  subscription: { tier: Exclude<PlanTier, 'free'>; until: string; pilot: boolean } | null;
  /** Relit l'abonnement sur le serveur (après un paiement confirmé). */
  refreshTier(): Promise<void>;
  previewUnlock: boolean;
  has(f: Feature): boolean;
  accessibleIds: Set<string>;
  syncStatus: 'local' | 'synced' | 'pending' | 'error';
}
const AppCtx = createContext<AppValue | null>(null);
export const useApp = () => useContext(AppCtx)!;

function loadState(): UserState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return EMPTY;
    const s = JSON.parse(raw);
    return {
      ...EMPTY, ...s,
      prefs: { ...DEFAULT_PREFS, ...s.prefs },
      notifications: { ...DEFAULT_NOTIFS, ...s.notifications },
      pantry: normalizePantry(s.pantry),
      notes: s.notes && typeof s.notes === 'object' ? s.notes : {},
      shoppingList: s.shoppingList
        ? { ...s.shoppingList, items: (s.shoppingList.items ?? []).map((i: ShoppingList['items'][number]) => ({ ...i, category: normalizeCategory(i) })) }
        : null,
    };
  } catch {
    return EMPTY;
  }
}

/** Le frigo était une simple liste d'identifiants avant la phase 2. */
function normalizePantry(raw: unknown): PantryItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => (typeof x === 'string' ? { ingredientId: x } : x))
    .filter((x): x is PantryItem => Boolean(x && typeof x === 'object' && typeof (x as PantryItem).ingredientId === 'string'));
}

/** Des données locales méritent-elles d'être transférées vers un nouveau compte ? */
function hasLocalData(s: UserState): boolean {
  return s.prefs.onboarded || s.favorites.length > 0 || Boolean(s.currentPlan) || s.savedPlans.length > 0
    || Boolean(s.shoppingList?.items.length) || s.pantry.length > 0 || Object.keys(s.notes).length > 0;
}

function UserProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const content = useContent();
  const toast = useToast();
  const [state, setState] = useState<UserState>(loadState);
  const [tier, setTier] = useState<PlanTier>('free');
  const [subscription, setSubscription] = useState<AppValue['subscription']>(null);
  const [syncStatus, setSyncStatus] = useState<AppValue['syncStatus']>(isSupabaseConfigured ? 'synced' : 'local');
  const [transferOffer, setTransferOffer] = useState(false);
  const dirty = useRef(new Set<Slice>());
  const pulled = useRef<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => { localStorage.setItem(STATE_KEY, JSON.stringify(state)); }, [state]);

  // Offre en cours : la meilleure offre active, jusqu'à la fin la plus lointaine de ses périodes.
  const loadTier = useCallback(async (userId: string) => {
    if (!supabase) return;
    const { data: subs } = await supabase.from('subscriptions').select('tier, current_period_end, provider')
      .eq('user_id', userId).eq('status', 'active').gt('current_period_end', new Date().toISOString());
    const best = subs?.some((x) => x.tier === 'family') ? 'family' : subs?.length ? 'premium' : null;
    setTier(best ?? 'free');
    if (!best) { setSubscription(null); return; }
    const rows = subs!.filter((x) => x.tier === best);
    const until = rows.map((x) => x.current_period_end as string).sort().at(-1)!;
    setSubscription({ tier: best, until, pilot: rows.every((x) => x.provider === 'pilot') });
  }, []);
  useEffect(() => { if (!session) { setTier('free'); setSubscription(null); } }, [session]);

  const markDirty = (patch: Partial<UserState>) => {
    (Object.keys(patch) as (keyof UserState)[]).forEach((k) => {
      if ((SLICES as string[]).includes(k)) dirty.current.add(k as Slice);
    });
  };

  const update: AppValue['update'] = useCallback((patch) => {
    setState((s) => {
      const p = typeof patch === 'function' ? patch(s) : patch;
      markDirty(p);
      return { ...s, ...p };
    });
  }, []);

  // ── Synchronisation serveur (mode connecté) ──
  useEffect(() => {
    if (!supabase || !session) { pulled.current = null; return; }
    if (pulled.current === session.userId) return;
    pulled.current = session.userId;
    (async () => {
      try {
        const remote = await sync.pullRemote(session.userId);
        await loadTier(session.userId);
        const local = stateRef.current;
        if (remote.prefs?.onboarded || !hasLocalData(local)) {
          // Le serveur fait foi : on remplace les données locales.
          setState((s) => ({
            ...s,
            prefs: remote.prefs ?? s.prefs,
            favorites: remote.favorites,
            currentPlan: remote.currentPlan,
            savedPlans: remote.savedPlans,
            shoppingList: remote.shoppingList,
            notifications: remote.notifications ?? s.notifications,
            prices: remote.prices,
            pantry: remote.pantry,
            notes: remote.notes,
          }));
        } else {
          // Nouveau compte créé après un usage sans compte : on propose le transfert, sans l'imposer.
          setTransferOffer(true);
        }
        setSyncStatus('synced');
      } catch (e) {
        console.error(e);
        setSyncStatus('error');
      }
    })();
  }, [session, toast]);

  useEffect(() => {
    if (!supabase || !session) return;
    const timer = window.setInterval(async () => {
      if (!dirty.current.size || !navigator.onLine) return;
      const slices = [...dirty.current];
      dirty.current.clear();
      setSyncStatus('pending');
      const s = stateRef.current;
      const uidv = session.userId;
      try {
        for (const slice of slices) {
          if (slice === 'prefs') await sync.pushPrefs(uidv, s.prefs);
          if (slice === 'favorites') await sync.pushFavorites(uidv, s.favorites);
          if (slice === 'notifications') await sync.pushNotifications(uidv, s.notifications);
          if (slice === 'prices') await sync.pushPrices(uidv, s.prices);
          if (slice === 'pantry') await sync.pushPantry(uidv, s.pantry);
          if (slice === 'notes') await sync.pushNotes(uidv, s.notes);
          if (slice === 'currentPlan' && s.currentPlan) {
            const p = await sync.pushPlan(uidv, s.currentPlan, true);
            if (p.id !== s.currentPlan.id) setState((st) => ({ ...st, currentPlan: { ...st.currentPlan!, id: p.id } }));
          }
          if (slice === 'savedPlans') for (const p of s.savedPlans) if (p.id !== s.currentPlan?.id) await sync.pushPlan(uidv, p, false);
          if (slice === 'shoppingList' && s.shoppingList) {
            const l = await sync.pushShoppingList(uidv, s.shoppingList);
            if (l.id !== s.shoppingList.id) setState((st) => ({ ...st, shoppingList: { ...st.shoppingList!, id: l.id } }));
          }
        }
        setSyncStatus('synced');
      } catch (e) {
        console.error(e);
        slices.forEach((x) => dirty.current.add(x));
        setSyncStatus('error');
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [session]);

  const country = COUNTRY_MAP[state.prefs.country];
  const previewUnlock = content.settings.previewUnlockAll;
  const has = useCallback((f: Feature) => hasFeature(tier, f, previewUnlock), [tier, previewUnlock]);
  const accessibleIds = useMemo(
    () => new Set(content.published.filter((r) => r.free || has('full_catalog')).map((r) => r.id)),
    [content.published, has],
  );

  const value: AppValue = {
    ...state,
    update,
    setPrefs: (p) => update((s) => ({ prefs: { ...s.prefs, ...p } })),
    toggleFavorite: (id) => update((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [...s.favorites, id] })),
    setPrice: (ingredientId, entry) =>
      update((s) => {
        const prices = { ...s.prices };
        const cur = s.prefs.currency ?? country?.currency;
        if (!entry || !cur) delete prices[ingredientId];
        else prices[ingredientId] = { ...entry, currency: cur, updatedAt: new Date().toISOString() };
        return { prices };
      }),
    savePlan: (plan) =>
      update((s) => {
        const p = { ...plan, saved: true };
        return {
          savedPlans: [p, ...s.savedPlans.filter((x) => x.id !== p.id)],
          ...(s.currentPlan?.id === p.id ? { currentPlan: p } : {}),
        };
      }),
    deletePlan: (id) => {
      update((s) => ({ savedPlans: s.savedPlans.filter((p) => p.id !== id) }));
      if (supabase && session && id !== stateRef.current.currentPlan?.id) void sync.deleteRemotePlan(id).catch(console.error);
    },
    setNote: (recipeId, patch) =>
      update((s) => {
        const prev = s.notes[recipeId] ?? { rating: null, note: '', updatedAt: '' };
        const next = { ...prev, ...patch, updatedAt: new Date().toISOString() };
        const notes = { ...s.notes };
        if (next.rating === null && !next.note.trim()) delete notes[recipeId];
        else notes[recipeId] = next;
        return { notes };
      }),
    transferOffer,
    acceptTransfer: () => {
      SLICES.forEach((k) => dirty.current.add(k));
      setTransferOffer(false);
      toast('Vos préférences, menus et listes sont maintenant enregistrés sur votre compte.', 'success');
    },
    declineTransfer: () => {
      setTransferOffer(false);
      setState((s) => ({ ...EMPTY, inbox: s.inbox, consents: s.consents }));
      toast('Votre compte démarre vide. Les données de cet appareil ont été effacées.');
    },
    pushInbox: (item) => update((s) => ({ inbox: [{ ...item, id: uid(), createdAt: new Date().toISOString(), read: false }, ...s.inbox].slice(0, 50) })),
    resetLocal: () => { localStorage.removeItem(STATE_KEY); setState(EMPTY); },
    currency: state.prefs.currency ?? country?.currency ?? null,
    zone: country?.zone ?? 'other',
    tier,
    subscription,
    refreshTier: async () => { if (session) await loadTier(session.userId); },
    previewUnlock,
    has,
    accessibleIds,
    syncStatus,
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, tone: Toast['tone'] = 'info') => {
    const id = uid();
    setToasts((t) => [...t.slice(-1), { id, message, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      <AuthProvider>
        <ContentProvider>
          <UserProvider>{children}</UserProvider>
        </ContentProvider>
      </AuthProvider>
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom,0px))] z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6 print:hidden" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`toast pointer-events-auto max-w-md rounded-full px-5 py-3 text-sm font-medium shadow-float ${
              t.tone === 'error' ? 'bg-terra-700 text-white' : t.tone === 'success' ? 'bg-olive-800 text-cream' : 'bg-ink text-cream'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
