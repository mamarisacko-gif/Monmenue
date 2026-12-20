import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { Suspense, useEffect, useState } from 'react';
import { Home, CalendarDays, BookOpen, ShoppingBasket, HeartPulse, Store, Refrigerator, Heart, User, Shield, Bell, BadgePercent, CloudOff, CircleUser, MessageCircle, ReceiptText } from 'lucide-react';
import { Button, Logo, Sheet, btn } from './ui';
import { useApp, useAuth } from '../state/AppProvider';
import { isStaff } from '../lib/permissions';
import { isSupabaseConfigured } from '../lib/supabase';
import { useInAppNotifications } from '../pages/Notifications';
import { useSeo } from '../lib/seo';
import { PageErrorBoundary } from './PageErrorBoundary';

const MAIN = [
  { to: '/app', label: 'Aujourd’hui', icon: Home, end: true },
  { to: '/app/menus', label: 'Menus', icon: CalendarDays },
  { to: '/app/recettes', label: 'Recettes', icon: BookOpen },
  { to: '/app/courses', label: 'Courses', icon: ShoppingBasket },
  { to: '/app/sante', label: 'Santé', icon: HeartPulse },
];
/** Onglets du téléphone : les quatre usages quotidiens, puis Profil qui regroupe le reste. */
const TABS = [...MAIN.slice(0, 4), { to: '/app/plus', label: 'Profil', icon: CircleUser, end: false }];
const MORE = [
  { to: '/app/frigo', label: 'Avec ce que j’ai', icon: Refrigerator },
  { to: '/app/favoris', label: 'Favoris', icon: Heart },
  { to: '/app/boutique', label: 'Boutique', icon: Store },
  { to: '/app/offres', label: 'Offres', icon: BadgePercent },
  { to: '/app/compte', label: 'Mon compte', icon: User },
];

/** Rubriques de l'onglet Profil (téléphone) : compte en premier, puis le reste. */
const PROFILE_ITEMS = [
  { to: '/app/compte', label: 'Mon compte et mon foyer', icon: User },
  { to: '/app/achats', label: 'Abonnement et achats', icon: ReceiptText },
  { to: '/app/sante', label: 'Santé et alimentation', icon: HeartPulse },
  ...MORE.filter((m) => m.to !== '/app/compte'),
  { to: '/app/notifications', label: 'Notifications', icon: Bell },
  { to: '/contact', label: 'Nous contacter', icon: MessageCircle },
];
const PROFILE_PATHS = ['/app/plus', ...PROFILE_ITEMS.map((i) => i.to).filter((p) => p.startsWith('/app/'))];

export function AppShell() {
  const { roles, session } = useAuth();
  const { inbox, syncStatus } = useApp();
  const unread = inbox.filter((i) => !i.read).length;
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  // L'onglet Profil reste allumé dans les rubriques qu'il regroupe.
  const inProfile = PROFILE_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  useInAppNotifications();

  return (
    <div className="min-h-dvh bg-cream">
      {!isSupabaseConfigured && (
        <div className="bg-sand px-4 py-2 text-center text-[13px] text-ink-700 print:hidden" style={{ paddingTop: 'calc(0.5rem + env(safe-area-inset-top, 0px))' }}>
          Version de démonstration : vos données restent sur cet appareil.{' '}
          <Link to="/app/compte#configuration" className="font-semibold text-olive-800 underline underline-offset-2">
            En savoir plus
          </Link>
        </div>
      )}
      <div className="flex">
        {/* Barre latérale (ordinateur) : surface olive profonde, la région structurelle de l'app. */}
        <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col bg-olive-800 px-4 py-7 text-cream lg:flex print:hidden">
          <Link to="/" className="mb-9 flex min-h-11 items-center px-3" aria-label="MonMenu, page d’accueil">
            <Logo light />
          </Link>
          <nav className="flex-1 space-y-0.5" aria-label="Navigation principale">
            {MAIN.map((l) => (
              <SideLink key={l.to} {...l} />
            ))}
            <div className="!my-5 h-px bg-cream/10" />
            {MORE.map((l) => (
              <SideLink key={l.to} {...l} />
            ))}
            {isStaff(roles) && <SideLink to="/admin" label="Administration" icon={Shield} />}
          </nav>
          <div className="mt-6 space-y-1 px-3 text-[13px] text-cream/60">
            <p className="truncate" title={session?.email ?? undefined}>{session ? session.email : 'Sans compte, sur cet appareil'}</p>
            {syncStatus === 'error' && <p className="text-terra-300">Synchronisation en attente</p>}
            <Link to="/contact" className="inline-flex min-h-11 items-center font-semibold text-cream/80 hover:text-cream">Nous contacter</Link>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header
            className="material sticky top-0 z-30 flex items-center justify-between px-4 pb-2.5 lg:hidden print:hidden"
            style={{ paddingTop: 'calc(0.625rem + env(safe-area-inset-top, 0px))' }}
          >
            <Link to="/app" aria-label="MonMenu, menu du jour" className="-my-1 flex h-11 items-center">
              <Logo />
            </Link>
            <div className="flex items-center gap-0.5">
              {syncStatus === 'error' && <CloudOff className="mr-1 h-4 w-4 text-terra-700" aria-label="Synchronisation en attente" />}
              <BellLink unread={unread} />
            </div>
          </header>
          <div className="hidden justify-end px-10 pt-6 lg:flex print:hidden">
            <BellLink unread={unread} />
          </div>
          <TransferPrompt />
          <main id="contenu" className="mx-auto max-w-[1180px] px-4 pt-4 sm:px-6 lg:px-10 lg:pb-14 lg:pt-0" style={{ paddingBottom: 'calc(6.5rem + env(safe-area-inset-bottom, 0px))' }}>
            <PageErrorBoundary>
              <Suspense fallback={<div className="min-h-[60vh]" role="status" aria-label="Chargement" />}>
                <Outlet />
              </Suspense>
            </PageErrorBoundary>
          </main>
        </div>
      </div>

      {/* Barre d'onglets (téléphone et tablette) : matériau translucide, contenu visible dessous. */}
      <nav
        className="material fixed inset-x-0 bottom-0 z-40 shadow-[0_-1px_0_rgba(34,38,31,.06)] lg:hidden print:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        aria-label="Navigation principale"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) => `press flex flex-col items-center gap-0.5 pb-2 pt-2.5 text-[11px] font-semibold ${isActive || (to === '/app/plus' && inProfile) ? 'text-olive-800' : 'text-ink-500'}`}
              >
                {({ isActive: exact }) => {
                  const isActive = exact || (to === '/app/plus' && inProfile);
                  return (
                  <>
                    <span className={`grid h-8 w-14 place-items-center rounded-full transition-colors duration-200 ${isActive ? 'bg-olive-100' : ''}`}>
                      <Icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.3 : 1.9} aria-hidden />
                    </span>
                    {label}
                  </>
                  );
                }}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function BellLink({ unread }: { unread: number }) {
  return (
    <Link
      to="/app/notifications"
      className="press relative grid h-11 w-11 place-items-center rounded-full text-ink-700 hover:bg-ink/5"
      aria-label={`Notifications${unread ? ` (${unread} non lue${unread > 1 ? 's' : ''})` : ''}`}
    >
      <Bell className="h-5 w-5" aria-hidden />
      {unread > 0 && <span className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-terra-500 ring-2 ring-cream" />}
    </Link>
  );
}

function SideLink({ to, label, icon: Icon, end }: { to: string; label: string; icon: typeof Home; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `press flex min-h-11 items-center gap-3 rounded-full px-3.5 py-2.5 text-[15px] font-semibold ${
          isActive ? 'bg-cream text-olive-800' : 'text-cream/80 hover:bg-cream/10 hover:text-cream'
        }`
      }
    >
      <Icon className="h-5 w-5" aria-hidden />
      {label}
    </NavLink>
  );
}

export function MoreMenu() {
  useSeo({ title: 'Profil', description: 'Votre profil, vos réglages et les autres rubriques de MonMenu.', noindex: true });
  const { roles, session } = useAuth();
  const items = [...PROFILE_ITEMS, ...(isStaff(roles) ? [{ to: '/admin', label: 'Administration', icon: Shield }] : [])];
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-title mb-2 text-ink">Profil</h1>
      <p className="mb-6 text-sm text-ink-500">{session ? session.email : 'Sans compte : vos menus restent sur cet appareil.'}</p>
      <ul className="overflow-hidden rounded-panel bg-white ring-1 ring-ink/[.06]">
        {items.map(({ to, label, icon: Icon }, i) => (
          <li key={to} className={i ? 'border-t border-ink/[.06]' : ''}>
            <Link to={to} className="press flex items-center gap-3.5 px-4 py-3.5 font-semibold text-ink hover:bg-cream">
              <Icon className="h-5 w-5 text-olive-600" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
      {!session && (
        <Link to="/connexion" className={btn('primary', 'lg', 'mt-6 w-full')}>
          Se connecter ou créer un compte
        </Link>
      )}
    </div>
  );
}

/**
 * À la première connexion d'un compte vide, on PROPOSE de garder les données de cet appareil (jamais d'envoi automatique).
 */
function TransferPrompt() {
  const app = useApp();
  const [later, setLater] = useState(false);
  const open = app.transferOffer && !later;
  const plans = app.savedPlans.length + (app.currentPlan ? 1 : 0);
  return (
    <Sheet open={open} onClose={() => setLater(true)} title="Garder les données de cet appareil ?">
      <p className="text-ink-700">
        Vous avez utilisé MonMenu sans compte sur cet appareil. Voulez-vous enregistrer ces données sur votre compte pour les retrouver partout ?
      </p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-700">
        <li>vos préférences (foyer, cuisines, allergies, budget)</li>
        {plans > 0 && <li>{plans} menu{plans > 1 ? 's' : ''}</li>}
        {app.favorites.length > 0 && <li>{app.favorites.length} favori{app.favorites.length > 1 ? 's' : ''}</li>}
        {app.shoppingList?.items.length ? <li>votre liste de courses</li> : null}
        {app.pantry.length > 0 && <li>le contenu de votre frigo</li>}
      </ul>
      <div className="mt-6 flex flex-col gap-2">
        <Button onClick={app.acceptTransfer}>Garder sur mon compte</Button>
        <Button variant="ghost" onClick={app.declineTransfer}>Non, démarrer avec un compte vide</Button>
      </div>
      <p className="mt-3 text-xs text-ink-500">« Démarrer avec un compte vide » efface les données de cet appareil. Fermer cette fenêtre ne change rien : la question reviendra.</p>
    </Sheet>
  );
}
