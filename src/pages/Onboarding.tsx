import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, Logo } from '../components/ui';
import { PreferencesFields } from '../components/PreferencesForm';
import { useApp, useContent } from '../state/AppProvider';
import { generatePlan } from '../lib/generator';
import { newSeed, todayISO } from '../lib/util';
import type { HouseholdPreferences } from '../lib/types';
import { useSeo } from '../lib/seo';

const STEPS = [
  { title: 'Où vivez-vous ?', subtitle: 'Pour afficher la bonne devise et les offres de votre région.', sections: ['location'] as const },
  { title: 'Votre foyer', subtitle: 'Combien de personnes mangent à la maison ?', sections: ['household'] as const },
  { title: 'Vos cuisines', subtitle: 'Les plats que vous aimez cuisiner et partager.', sections: ['cuisines'] as const },
  { title: 'Votre organisation', subtitle: 'Le temps que vous avez pour cuisiner, et votre budget si vous le souhaitez.', sections: ['time', 'budget'] as const },
  { title: 'Vos préférences', subtitle: 'Régimes et ingrédients à éviter. Vous pourrez tout modifier plus tard.', sections: ['diets', 'avoid'] as const },
];

export default function Onboarding() {
  useSeo({ title: 'Composer mon menu', description: 'Quelques questions sur votre foyer, vos goûts et votre budget pour préparer votre première semaine de repas.', noindex: true });
  const app = useApp();
  const { published } = useContent();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<HouseholdPreferences>(app.prefs);
  const s = STEPS[step];
  const last = step === STEPS.length - 1;

  const finish = () => {
    const prefs = { ...draft, onboarded: true };
    app.setPrefs(prefs);
    const res = generatePlan({
      recipes: published, prefs, days: 1, startDate: todayISO(), seed: newSeed(),
      allowedRecipeIds: app.has('full_catalog') ? null : app.accessibleIds, prices: app.prices, currency: app.currency,
    });
    app.update({ dailyPlan: res.plan });
    nav('/app');
  };

  return (
    <div className="min-h-dvh bg-cream">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 pb-3 pt-[calc(1rem+env(safe-area-inset-top,0px))]">
        <Link to="/" aria-label="MonMenu, accueil" className="inline-flex min-h-11 items-center"><Logo /></Link>
        <button type="button" onClick={finish} className="press -mr-3 h-11 rounded-full px-3 text-sm font-semibold text-ink-500 hover:text-ink">Passer et voir mon menu</button>
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-[calc(4rem+env(safe-area-inset-bottom,0px))]">
        <div className="mb-8 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label={`Étape ${step + 1} sur ${STEPS.length}`}>
          {STEPS.map((_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i <= step ? 'bg-olive-500' : 'bg-sand-300'}`} />
          ))}
        </div>
        <p className="tnum text-sm font-semibold text-terra-700">Étape {step + 1} sur {STEPS.length}</p>
        <h1 className="mt-1 text-title font-extrabold text-olive-800">{s.title}</h1>
        <p className="mt-2 text-lg text-ink-700">{s.subtitle}</p>
        <div key={step} className="stage mt-8">
          <div style={{ ['--rise' as string]: '10px' }} className="rounded-photo bg-white p-5 sm:p-7">
          <PreferencesFields value={draft} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} sections={[...s.sections]} />
          </div>
        </div>
        <div className="mt-8 flex items-center justify-between">
          <Button variant="ghost" onClick={() => (step ? setStep(step - 1) : nav('/'))}>
            <ArrowLeft className="h-4 w-4" aria-hidden /> Retour
          </Button>
          <Button size="lg" variant={last ? 'accent' : 'primary'} onClick={() => (last ? finish() : setStep(step + 1))}>
            {last ? 'Voir mon menu du jour' : 'Continuer'}
          </Button>
        </div>
        <p className="mt-10 text-sm text-ink-500">
          Vous avez déjà un compte ? <Link to="/connexion" className="font-semibold text-olive-700 underline underline-offset-2">Me connecter</Link>
        </p>
      </main>
    </div>
  );
}
