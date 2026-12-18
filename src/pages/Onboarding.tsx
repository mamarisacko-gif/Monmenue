import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button, Logo } from '../components/ui';
import { PreferencesFields } from '../components/PreferencesForm';
import { useApp, useContent } from '../state/AppProvider';
import { generatePlan } from '../lib/generator';
import { newSeed, todayISO } from '../lib/util';
import type { HouseholdPreferences } from '../lib/types';

const STEPS = [
  { title: 'Où vivez-vous ?', subtitle: 'Pour afficher la bonne devise et les offres de votre région.', sections: ['location'] as const },
  { title: 'Votre foyer', subtitle: 'Combien de personnes mangent à la maison ?', sections: ['household'] as const },
  { title: 'Vos cuisines', subtitle: 'Les plats que vous aimez cuisiner et partager.', sections: ['cuisines'] as const },
  { title: 'Votre organisation', subtitle: 'Temps disponible et budget (facultatif).', sections: ['time', 'budget'] as const },
  { title: 'Vos préférences', subtitle: 'Régimes et ingrédients à éviter. Vous pourrez tout modifier plus tard.', sections: ['diets', 'avoid'] as const },
];

export default function Onboarding() {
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
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 py-5">
        <Link to="/"><Logo /></Link>
        <button type="button" onClick={finish} className="text-sm font-semibold text-ink-500 hover:text-ink">Passer</button>
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-16">
        <div className="mb-8 flex gap-1.5" aria-label={`Étape ${step + 1} sur ${STEPS.length}`}>
          {STEPS.map((_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full transition ${i <= step ? 'bg-olive-500' : 'bg-ink/10'}`} />
          ))}
        </div>
        <p className="text-sm font-semibold text-terra-600">Étape {step + 1} sur {STEPS.length}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{s.title}</h1>
        <p className="mt-2 text-ink-500">{s.subtitle}</p>
        <div key={step} className="mt-8 animate-rise rounded-3xl bg-white p-5 shadow-card sm:p-7">
          <PreferencesFields value={draft} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} sections={[...s.sections]} />
        </div>
        <div className="mt-8 flex items-center justify-between">
          <Button variant="ghost" onClick={() => (step ? setStep(step - 1) : nav('/'))}>
            <ArrowLeft className="h-4 w-4" /> Retour
          </Button>
          <Button variant={last ? 'accent' : 'primary'} onClick={() => (last ? finish() : setStep(step + 1))}>
            {last ? 'Voir mon menu du jour' : 'Continuer'} <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
        <p className="mt-10 text-center text-sm text-ink-500">
          Vous avez déjà un compte ? <Link to="/connexion" className="font-semibold text-olive-600">Se connecter</Link>
        </p>
      </main>
    </div>
  );
}
