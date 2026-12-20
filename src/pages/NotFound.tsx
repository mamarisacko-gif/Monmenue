import { Logo, ButtonLink } from '../components/ui';
import { useSeo } from '../lib/seo';

export default function NotFound() {
  useSeo({ title: 'Page introuvable', description: 'Cette adresse ne correspond à aucune page de MonMenu.', noindex: true });
  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-5 text-center">
      <div className="max-w-sm">
        <Logo className="mx-auto" />
        <h1 className="mt-8 text-title font-extrabold text-olive-800">Page introuvable</h1>
        <p className="mt-2 text-ink-500">Ce lien ne mène à aucune page de MonMenu. Il a peut-être été mal copié.</p>
        <div className="mt-6 flex justify-center gap-2">
          <ButtonLink to="/app">Ouvrir mon menu</ButtonLink>
          <ButtonLink to="/" variant="secondary">Page d’accueil</ButtonLink>
        </div>
      </div>
    </div>
  );
}
