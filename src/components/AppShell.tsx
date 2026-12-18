import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { Suspense, useEffect } from 'react';
import { Home, CalendarDays, BookOpen, ShoppingBasket, HeartPulse, Store, Refrigerator, Heart, User, Shield, Bell, BadgePercent, CloudOff } from 'lucide-react';
import { Logo } from './ui';
import { useApp, useAuth } from '../state/AppProvider';
import { isStaff } from '../lib/permissions';
import { isSupabaseConfigured } from '../lib/supabase';
import { useInAppNotifications } from '../pages/Notifications';

const MAIN = [
  { to: '/app', label: 'Accueil', icon: Home, end: true },
  { to: '/app/menus', label: 'Menus', icon: CalendarDays },
  { to: '/app/recettes', label: 'Recettes', icon: BookOpen },
  { to: '/app/courses', label: 'Courses', icon: ShoppingBasket },
  { to: '/app/sante', label: 'Santé', icon: HeartPulse },
];
const MORE = [
  { to: '/app/frigo', label: 'Avec ce que j’ai', icon: Refrigerator },
  { to: '/app/favoris', label: 'Favoris', icon: Heart },
  { to: '/app/boutique', label: 'Boutique', icon: Store },
  { to: '/app/offres', label: 'Offres', icon: BadgePercent },
  { to: '/app/compte', label: 'Mon compte', icon: User },
];

export function AppShell() {
  const { roles, session } = useAuth();
  const { inbox, syncStatus } = useApp();
  const unread = inbox.filter((i) => !i.read).length;
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useInAppNotifications();

  return (
    <div className="min-h-dvh bg-cream">
      {!isSupabaseConfigured && (
        <div className="bg-ink px-4 py-1.5 text-center text-xs text-cream/90 print:hidden">
          Version de démonstration : vos données restent sur cet appareil.{' '}
          <Link to="/app/compte#configuration" className="font-semibold underline underline-offset-2">
            En savoir plus
          </Link>
        </div>
      )}
      <div className="mx-auto flex max-w-[1400px]">
        {/* Barre latérale (tablette paysage et ordinateur) */}
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-ink/[.06] px-4 py-6 lg:flex print:hidden">
          <Link to="/" className="mb-8 px-3">
            <Logo />
          </Link>
          <nav className="flex-1 space-y-1" aria-label="Navigation principale">
            {MAIN.map((l) => (
              <SideLink key={l.to} {...l} />
            ))}
            <div className="my-4 border-t border-ink/[.06]" />
            {MORE.map((l) => (
              <SideLink key={l.to} {...l} />
            ))}
            {isStaff(roles) && <SideLink to="/admin" label="Administration" icon={Shield} />}
          </nav>
          <p className="px-3 text-xs text-ink-300">
            {session ? session.email : 'Mode invité'}
            {syncStatus === 'error' && ' · synchronisation en attente'}
          </p>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-ink/[.05] bg-cream/85 px-4 py-3 backdrop-blur-md lg:hidden print:hidden">
            <Link to="/app" aria-label="Accueil MonMenu">
              <Logo />
            </Link>
            <div className="flex items-center gap-1">
              {syncStatus === 'error' && <CloudOff className="mr-1 h-4 w-4 text-terra-600" aria-label="Synchronisation en attente" />}
              <Link to="/app/notifications" className="relative rounded-full p-2.5 text-ink-700 hover:bg-ink/5" aria-label={`Notifications${unread ? ` (${unread} non lues)` : ''}`}>
                <Bell className="h-5 w-5" />
                {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-terra-500 ring-2 ring-cream" />}
              </Link>
              <Link to="/app/plus" className="rounded-full p-2.5 text-ink-700 hover:bg-ink/5" aria-label="Plus de rubriques">
                <User className="h-5 w-5" />
              </Link>
            </div>
          </header>
          <div className="hidden justify-end px-8 pt-5 lg:flex print:hidden">
            <Link to="/app/notifications" className="relative rounded-full p-2.5 text-ink-700 hover:bg-ink/5" aria-label={`Notifications${unread ? ` (${unread} non lues)` : ''}`}>
              <Bell className="h-5 w-5" />
              {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-terra-500 ring-2 ring-cream" />}
            </Link>
          </div>
          <main id="contenu" className="px-4 pb-32 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-2">
            <Suspense fallback={<div className="grid min-h-[50vh] place-items-center" role="status"><span className="h-8 w-8 animate-spin rounded-full border-[3px] border-olive-200 border-t-olive-500" /><span className="sr-only">Chargement…</span></div>}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>

      {/* Navigation inférieure mobile : 5 onglets */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/[.06] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden print:hidden"
        aria-label="Navigation principale"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {MAIN.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition ${isActive ? 'text-olive-600' : 'text-ink-500'}`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={`grid h-8 w-12 place-items-center rounded-full transition ${isActive ? 'bg-olive-100' : ''}`}>
                      <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 2} />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function SideLink({ to, label, icon: Icon, end }: { to: string; label: string; icon: typeof Home; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[15px] font-semibold transition ${
          isActive ? 'bg-olive-500 text-white' : 'text-ink-700 hover:bg-ink/5'
        }`
      }
    >
      <Icon className="h-5 w-5" />
      {label}
    </NavLink>
  );
}

export function MoreMenu() {
  const { roles, session } = useAuth();
  return (
    <div className="mx-auto max-w-lg space-y-2">
      <h1 className="mb-4 text-2xl font-extrabold">Plus</h1>
      {[...MORE, ...(isStaff(roles) ? [{ to: '/admin', label: 'Administration', icon: Shield }] : [])].map(({ to, label, icon: Icon }) => (
        <Link key={to} to={to} className="flex items-center gap-3 rounded-2xl bg-white p-4 font-semibold shadow-card">
          <span className="rounded-xl bg-olive-50 p-2 text-olive-600">
            <Icon className="h-5 w-5" />
          </span>
          {label}
        </Link>
      ))}
      {!session && (
        <Link to="/connexion" className="mt-4 block rounded-2xl bg-olive-500 p-4 text-center font-semibold text-white">
          Se connecter ou créer un compte
        </Link>
      )}
    </div>
  );
}
