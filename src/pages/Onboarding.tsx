import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, Logo } from '../components/ui';
import { PreferencesFields, type PrefSection } from '../components/PreferencesForm';
import { DEFAULT_PREFS, useApp, useContent } from '../state/AppProvider';
import { generatePlan } from '../lib/generator';
import { newSeed, todayISO } from '../lib/util';
import type { HouseholdPreferences } from '../lib/types';
import { useSeo } from '../lib/seo';

interface Step {
  title: string;
  /** Pourquoi la question est posée : affiché sous le titre. */
  why: string;
  sections: PrefSection[];
  /** Champs remis à leur valeur par défaut quand on passe la question. */
  fields: (keyof HouseholdPreferences)[];
}

const STEPS: Step[] = [
  {
    title: 'Où vivez-vous ?',
    why: 'Pour afficher vos montants dans la bonne devise et les offres de votre région. Aucune conversion n’est faite.',
    sections: ['location'],
    fields: ['country', 'language', 'currency'],
  },
  {
    title: 'Votre foyer et vos repas',
    why: 'Pour calculer les quantités des recettes et des courses, et ne prévoir que les repas que vous cuisinez vraiment.',
    sections: ['household', 'meals'],
    fields: ['householdSize', 'adults', 'children', 'mealSlots', 'planDays'],
  },
  {
    title: 'Vos cuisines',
    why: 'Pour vous proposer d’abord les plats que vous aimez. Sans choix, toutes les cuisines sont mélangées.',
    sections: ['cuisines'],
    fields: ['cuisines'],
  },
  {
    title: 'En cuisine',
    why: 'Pour éviter les recettes trop longues, trop élaborées ou qui demandent un matériel que vous n’avez pas.',
    sections: ['time', 'skill', 'equipment', 'budget'],
    fields: ['maxMinutes', 'skill', 'equipment', 'weeklyBudget'],
  },
  {
    title: 'Allergies et préférences',
    why: 'Pour écarter les ingrédients que votre foyer ne mange pas. Tout reste modifiable dans votre compte.',
    sections: ['allergies', 'diets', 'avoid'],
    fields: ['allergies', 'diets', 'avoidIngredients'],
  },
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

  const finish = (prefsIn: HouseholdPreferences = draft) => {
    const prefs = { ...prefsIn, onboarded: true };
    app.setPrefs(prefs);
    const res = generatePlan({
      recipes: published, prefs, days: 1, startDate: todayISO(), seed: newSeed(), slots: prefs.mealSlots,
      allowedRecipeIds: app.has('full_catalog') ? null : app.accessibleIds, prices: app.prices, currency: app.currency,
    });
    app.update({ dailyPlan: res.plan });
    nav('/app');
  };

  const next = (prefs: HouseholdPreferences) => {
    if (last) finish(prefs);
    else {
      setStep(step + 1);
      window.scrollTo({ top: 0 });
    }
  };

  /** Passer la question : on remet les réponses de cette étape à leur valeur par défaut. */
  const skip = () => {
    const reset = Object.fromEntries(s.fields.map((f) => [f, f === 'country' ? draft.country : DEFAULT_PREFS[f]]));
    const prefs = { ...draft, ...reset } as HouseholdPreferences;
    setDraft(prefs);
    next(prefs);
  };

  return (
    <div className="min-h-dvh bg-cream">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 pb-3 pt-[calc(1rem+env(safe-area-inset-top,0px))]">
        <Link to="/" aria-label="MonMenu, accueil" className="inline-flex min-h-11 items-center"><Logo /></Link>
        <button type="button" onClick={() => finish()} className="press -mr-3 h-11 rounded-full px-3 text-sm font-semibold text-ink-500 hover:text-ink">Voir mon menu tout de suite</button>
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-[calc(4rem+env(safe-area-inset-bottom,0px))]">
        <div className="mb-8 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label={`Étape ${step + 1} sur ${STEPS.length}`}>
          {STEPS.map((_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i <= step ? 'bg-olive-500' : 'bg-sand-300'}`} />
          ))}
        </div>
        <p className="tnum text-sm font-semibold text-terra-700">Étape {step + 1} sur {STEPS.length}</p>
        <h1 className="mt-1 text-title font-extrabold text-olive-800">{s.title}</h1>
        <p className="mt-2 text-lg text-ink-700"><span className="font-semibold">Pourquoi cette question ?</span> {s.why}</p>
        <div key={step} className="stage mt-8">
          <div style={{ ['--rise' as string]: '10px' }} className="rounded-photo bg-white p-5 sm:p-7">
            <PreferencesFields value={draft} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} sections={s.sections} />
          </div>
        </div>
        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <Button variant="ghost" onClick={() => (step ? setStep(step - 1) : nav('/'))}>
              <ArrowLeft className="h-4 w-4" aria-hidden /> Retour
            </Button>
            <Button variant="ghost" onClick={skip}>Passer cette question</Button>
          </div>
          <Button size="lg" className="w-full sm:w-auto" variant={last ? 'accent' : 'primary'} onClick={() => next(draft)}>
            {last ? 'Voir mon menu du jour' : 'Continuer'}
          </Button>
        </div>
        <p className="mt-10 text-sm text-ink-500">
          Pas besoin de compte pour essayer : vos réponses restent sur cet appareil.{' '}
          Vous avez déjà un compte ? <Link to="/connexion" className="font-semibold text-olive-700 underline underline-offset-2">Me connecter</Link>
        </p>
      </main>
    </div>
  );
}
