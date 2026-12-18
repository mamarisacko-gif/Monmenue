import { Logo, ButtonLink } from '../components/ui';

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-5 text-center">
      <div className="max-w-sm">
        <Logo className="mx-auto" />
        <h1 className="mt-8 text-3xl font-extrabold">Page introuvable</h1>
        <p className="mt-2 text-ink-500">Cette page n’existe pas ou a été déplacée.</p>
        <div className="mt-6 flex justify-center gap-2">
          <ButtonLink to="/app">Ouvrir l’application</ButtonLink>
          <ButtonLink to="/" variant="secondary">Accueil</ButtonLink>
        </div>
      </div>
    </div>
  );
}
