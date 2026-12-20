import { Component, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { WifiOff } from 'lucide-react';

interface State { failed: boolean }

/**
 * Filet de sécurité : si une page ne peut pas se charger (hors connexion, nouvelle version publiée entre-temps,
 * erreur inattendue), on affiche une explication et une sortie au lieu d'une page blanche.
 */
class Boundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };
  static getDerivedStateFromError(): State { return { failed: true }; }
  componentDidCatch(error: unknown) { console.warn('Page indisponible :', error); }
  render() {
    if (!this.state.failed) return this.props.children;
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return (
      <div className="mx-auto grid min-h-[50vh] max-w-md place-items-center px-5 py-12 text-center" role="alert">
        <div>
          <WifiOff className="mx-auto h-8 w-8 text-olive-600" aria-hidden />
          <h1 className="mt-4 text-2xl font-extrabold text-olive-800">{offline ? 'Pas de connexion' : 'Cette page n’a pas pu s’ouvrir'}</h1>
          <p className="mt-2 leading-relaxed text-ink-700">
            {offline
              ? 'Cette page n’a pas encore été ouverte sur cet appareil, elle n’est donc pas disponible hors connexion. Vos menus et les recettes déjà consultées restent accessibles.'
              : 'Une nouvelle version de MonMenu a peut-être été publiée. Rechargez la page pour continuer.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => window.location.reload()} className="press inline-flex h-12 items-center rounded-full bg-olive-500 px-5 font-semibold text-white">Réessayer</button>
            <a href={`${import.meta.env.BASE_URL}app`} className="press inline-flex h-12 items-center rounded-full bg-sand px-5 font-semibold text-ink">Menu du jour</a>
          </div>
        </div>
      </div>
    );
  }
}

/** Réinitialisé à chaque changement d'adresse : une page en échec ne bloque pas les autres. */
export function PageErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Boundary key={pathname}>{children}</Boundary>;
}
