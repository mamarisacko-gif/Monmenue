import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProviders, useApp } from './state/AppProvider';
import { AppShell, MoreMenu } from './components/AppShell';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import { PageErrorBoundary } from './components/PageErrorBoundary';

const Onboarding = lazy(() => import('./pages/Onboarding'));
const loadMenus = () => import('./pages/Menus');
const Menus = lazy(loadMenus);
const loadRecipes = () => import('./pages/Recipes');
const Recipes = lazy(loadRecipes);
const loadRecipeDetail = () => import('./pages/RecipeDetail');
const RecipeDetail = lazy(loadRecipeDetail);
const Pantry = lazy(() => import('./pages/Pantry'));
const loadShopping = () => import('./pages/Shopping');
const Shopping = lazy(loadShopping);

/**
 * Hors connexion, une page dont le code n'a jamais été téléchargé ne peut pas s'ouvrir. Quand le service worker
 * est actif, on télécharge donc en arrière-plan le code des rubriques du quotidien (environ 15 Ko compressés).
 */
export function prefetchDailyPages() {
  void Promise.all([loadMenus(), loadRecipes(), loadRecipeDetail(), loadShopping()]).catch(() => undefined);
}
const Health = lazy(() => import('./pages/Health'));
const HealthArticlePage = lazy(() => import('./pages/Health').then((m) => ({ default: m.HealthArticlePage })));
const Shop = lazy(() => import('./pages/Shop'));
const GuideDetail = lazy(() => import('./pages/Shop').then((m) => ({ default: m.GuideDetail })));
const PaymentReturn = lazy(() => import('./pages/Shop').then((m) => ({ default: m.PaymentReturn })));
const Offers = lazy(() => import('./pages/Offers'));
const Purchases = lazy(() => import('./pages/Purchases'));
const Receipt = lazy(() => import('./pages/Purchases').then((m) => ({ default: m.Receipt })));
const Account = lazy(() => import('./pages/Account'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Login = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Login })));
const Signup = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Signup })));
const PasswordReset = lazy(() => import('./pages/Auth').then((m) => ({ default: m.PasswordReset })));
const Legal = lazy(() => import('./pages/Legal'));
const Contact = lazy(() => import('./pages/Contact'));
const PrintMenu = lazy(() => import('./pages/PrintMenu'));
const Admin = lazy(() => import('./pages/admin/Admin'));
const NotFound = lazy(() => import('./pages/NotFound'));

function Loading() {
  return (
    <div className="grid min-h-[50vh] place-items-center" role="status" aria-live="polite">
      <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-olive-200 border-t-olive-500" />
      <span className="sr-only">Chargement…</span>
    </div>
  );
}

/** L'application est utilisable sans onboarding, mais on le propose à la première visite. */
function NeedsOnboarding({ children }: { children: ReactNode }) {
  const { prefs } = useApp();
  return prefs.onboarded ? <>{children}</> : <Navigate to="/demarrer" replace />;
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
      <AppProviders>
        <PageErrorBoundary>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/demarrer" element={<Onboarding />} />
            <Route path="/connexion" element={<Login />} />
            <Route path="/inscription" element={<Signup />} />
            <Route path="/mot-de-passe" element={<PasswordReset />} />
            <Route path="/legal/:page" element={<Legal />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/imprimer/menu" element={<PrintMenu />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/paiement/retour" element={<AppShell />}>
              <Route index element={<PaymentReturn />} />
            </Route>
            <Route path="/app" element={<AppShell />}>
              <Route index element={<NeedsOnboarding><Dashboard /></NeedsOnboarding>} />
              <Route path="menus" element={<Menus />} />
              <Route path="recettes" element={<Recipes />} />
              <Route path="recettes/:id" element={<RecipeDetail />} />
              <Route path="favoris" element={<Recipes favoritesOnly />} />
              <Route path="frigo" element={<Pantry />} />
              <Route path="courses" element={<Shopping />} />
              <Route path="sante" element={<Health />} />
              <Route path="sante/:id" element={<HealthArticlePage />} />
              <Route path="boutique" element={<Shop />} />
              <Route path="boutique/:id" element={<GuideDetail />} />
              <Route path="offres" element={<Offers />} />
              <Route path="achats" element={<Purchases />} />
              <Route path="achats/:id" element={<Receipt />} />
              <Route path="compte" element={<Account />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="plus" element={<MoreMenu />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        </PageErrorBoundary>
      </AppProviders>
    </BrowserRouter>
  );
}
