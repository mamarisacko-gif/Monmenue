import { useEffect, useMemo, useState } from 'react';
import { RenewalReminder } from './Purchases';
import { Link } from 'react-router-dom';
import { CalendarDays, ShoppingBasket, Refrigerator, ChevronRight, Heart } from 'lucide-react';
import { useApp, useAuth, useContent } from '../state/AppProvider';
import { useGeneratorBase, usePlanActions } from '../state/hooks';
import { generatePlan } from '../lib/generator';
import { formatDay, todayISO, newSeed } from '../lib/util';
import { MealCard } from '../components/MealCard';
import { RecipeCard } from '../components/RecipeCard';
import { RecipePicker } from '../components/RecipePicker';
import { ButtonLink, EmptyState } from '../components/ui';
import type { MealSlot } from '../lib/types';
import { useSeo } from '../lib/seo';

export default function Dashboard() {
  useSeo({ title: 'Aujourd’hui', description: 'Vos repas du jour et les prochaines étapes de votre semaine.', noindex: true });
  const app = useApp();
  const { session, configured } = useAuth();
  const { recipeMap, ready } = useContent();
  const base = useGeneratorBase();
  const today = todayISO();
  const currentIdx = app.currentPlan?.days.findIndex((d) => d.date === today) ?? -1;
  const source: 'currentPlan' | 'dailyPlan' = currentIdx >= 0 ? 'currentPlan' : 'dailyPlan';
  const dayIndex = currentIdx >= 0 ? currentIdx : 0;
  const actions = usePlanActions(source);
  const [picking, setPicking] = useState<MealSlot | null>(null);

  // Menu du jour : généré automatiquement s'il n'existe pas encore pour aujourd'hui.
  useEffect(() => {
    if (!ready || currentIdx >= 0) return;
    if (app.dailyPlan?.days[0]?.date === today && app.dailyPlan.householdSize === app.prefs.householdSize) return;
    const res = generatePlan({ ...base, days: 1, startDate: today, seed: newSeed(), slots: app.prefs.mealSlots.length ? app.prefs.mealSlots : undefined });
    app.update({ dailyPlan: res.plan });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, currentIdx, today, app.prefs.householdSize]);

  const day = actions.plan?.days[dayIndex];
  const favorites = useMemo(() => app.favorites.map((id) => recipeMap.get(id)).filter(Boolean).slice(0, 8), [app.favorites, recipeMap]);
  const remaining = app.shoppingList?.items.filter((i) => !i.checked).length ?? 0;
  // Un seul moment orchestré (skill choreograph) : l'apparition du menu du jour, une fois par session.
  const [choreo] = useState(() => {
    try {
      if (sessionStorage.getItem('monmenu.dashIntro')) return false;
      sessionStorage.setItem('monmenu.dashIntro', '1');
    } catch {
      /* stockage indisponible : on joue l'entrée */
    }
    return true;
  });
  const people = app.prefs.householdSize;
  const recipeOf = (slot: MealSlot) => (day?.meals[slot].recipeId ? recipeMap.get(day.meals[slot].recipeId!) : undefined);

  return (
    <div className="space-y-10">
      <header>
        <RenewalReminder />
        <h1 className="text-title text-ink">
          <span className="capitalize">{formatDay(today, { weekday: 'long' })}</span> {formatDay(today, { day: 'numeric', month: 'long' })}
        </h1>
        <p className="mt-2 text-[15px] text-ink-500">
          Le menu du jour pour {people} personne{people > 1 ? 's' : ''}
          {source === 'currentPlan' ? `, tiré de « ${app.currentPlan?.name} ».` : '.'}
        </p>
      </header>

      <section aria-labelledby="menu-du-jour">
        <h2 id="menu-du-jour" className="sr-only">Menu du jour</h2>
        {day ? (
          <div className={`grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:grid-rows-2 ${choreo ? 'stage' : ''}`}>
            {/* Lead : le déjeuner. Support : matin et soir, plus courts et plus tard (délais non uniformes). */}
            <div style={{ ['--d' as string]: '0ms', ['--rise' as string]: '18px' }} className="lg:row-span-2">
              <MealCard
                variant="hero"
                priority
                slot="lunch"
                item={day.meals.lunch}
                recipe={recipeOf('lunch')}
                onReplace={() => actions.replace(dayIndex, 'lunch')}
                onToggleLock={source === 'currentPlan' ? () => actions.lock(dayIndex, 'lunch') : undefined}
                onPick={() => setPicking('lunch')}
              />
            </div>
            {(['breakfast', 'dinner'] as MealSlot[]).map((slot, i) => (
              <div key={slot} className="lg:min-h-0" style={{ ['--d' as string]: i ? '150ms' : '90ms', ['--rise' as string]: '10px' }}>
                <MealCard
                  variant="row"
                  stretch
                  slot={slot}
                  item={day.meals[slot]}
                  recipe={recipeOf(slot)}
                  onReplace={() => actions.replace(dayIndex, slot)}
                  onToggleLock={source === 'currentPlan' ? () => actions.lock(dayIndex, slot) : undefined}
                  onPick={() => setPicking(slot)}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:grid-rows-2" aria-hidden>
            <div className="aspect-[4/3] rounded-photo bg-sand sm:aspect-[16/9] lg:row-span-2" />
            <div className="h-[84px] rounded-panel bg-sand lg:h-auto" />
            <div className="h-[84px] rounded-panel bg-sand lg:h-auto" />
          </div>
        )}
      </section>

      <section aria-label="Raccourcis" className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
        <QuickLink to="/app/menus" icon={CalendarDays} title="La semaine" text={app.currentPlan ? app.currentPlan.name : 'Préparer 7 jours de repas'} />
        <QuickLink
          to="/app/courses"
          icon={ShoppingBasket}
          title="Courses"
          text={app.shoppingList ? (remaining ? `${remaining} article${remaining > 1 ? 's' : ''} à acheter` : 'Tout est acheté') : 'Liste faite à partir du menu'}
        />
        <QuickLink to="/app/frigo" icon={Refrigerator} title="Avec ce que j’ai" text="Cuisiner avec vos ingrédients" />
      </section>

      {!session && (
        <section className="rounded-panel bg-olive-800 p-6 text-cream sm:flex sm:items-center sm:gap-6 sm:p-7">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">Retrouver vos menus sur tous vos appareils</h2>
            <p className="mt-1 max-w-prose text-sm text-cream/80">
              {configured
                ? 'Avec un compte gratuit, vos préférences, favoris et menus sont sauvegardés.'
                : 'Les comptes seront disponibles dès la mise en ligne du serveur. En attendant, tout reste sur cet appareil.'}
            </p>
          </div>
          {configured && (
            <ButtonLink to="/inscription" variant="accent" className="mt-4 sm:mt-0">
              Créer mon compte
            </ButtonLink>
          )}
        </section>
      )}

      <section aria-labelledby="favoris">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 id="favoris" className="text-xl font-extrabold tracking-tight">Vos favoris</h2>
          {favorites.length > 0 && <Link to="/app/favoris" className="text-sm font-semibold text-olive-700 underline-offset-4 hover:underline">Tout voir</Link>}
        </div>
        {favorites.length ? (
          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-0 lg:grid-cols-4">
            {favorites.map((r) => (
              <div key={r!.id} className="w-[62vw] max-w-[260px] shrink-0 snap-start sm:w-auto sm:max-w-none">
                <RecipeCard recipe={r!} compact />
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={<Heart className="h-5 w-5" />} title="Aucun favori pour l’instant" action={<ButtonLink to="/app/recettes" variant="secondary" size="sm" className="bg-cream">Parcourir les recettes</ButtonLink>}>
            Touchez le cœur d’une recette pour la retrouver ici.
          </EmptyState>
        )}
      </section>

      {picking && (
        <RecipePicker
          open
          slot={picking}
          onClose={() => setPicking(null)}
          onPick={(id) => {
            actions.pick(dayIndex, picking, id);
            setPicking(null);
          }}
        />
      )}
    </div>
  );
}

function QuickLink({ to, icon: Icon, title, text }: { to: string; icon: typeof CalendarDays; title: string; text: string }) {
  return (
    <Link to={to} className="press group flex items-center gap-4 rounded-panel bg-sand p-4 hover:bg-sand-300 sm:p-5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-cream text-olive-700"><Icon className="h-5 w-5" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-ink">{title}</span>
        <span className="block truncate text-sm text-ink-500">{text}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-300" aria-hidden />
    </Link>
  );
}
