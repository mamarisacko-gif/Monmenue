import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ShoppingBasket, Refrigerator, ChevronRight, Heart, Sparkles, UserPlus } from 'lucide-react';
import { useApp, useAuth, useContent } from '../state/AppProvider';
import { useGeneratorBase, usePlanActions } from '../state/hooks';
import { generatePlan } from '../lib/generator';
import { formatDay, todayISO, newSeed } from '../lib/util';
import { SLOTS } from '../data/reference';
import { MealCard } from '../components/MealCard';
import { RecipeCard } from '../components/RecipeCard';
import { RecipePicker } from '../components/RecipePicker';
import { ButtonLink, Card } from '../components/ui';
import type { MealSlot } from '../lib/types';

export default function Dashboard() {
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
    const res = generatePlan({ ...base, days: 1, startDate: today, seed: newSeed() });
    app.update({ dailyPlan: res.plan });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, currentIdx, today, app.prefs.householdSize]);

  const day = actions.plan?.days[dayIndex];
  const favorites = useMemo(() => app.favorites.map((id) => recipeMap.get(id)).filter(Boolean).slice(0, 8), [app.favorites, recipeMap]);
  const remaining = app.shoppingList?.items.filter((i) => !i.checked).length ?? 0;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <section>
        <p className="text-sm font-semibold capitalize text-ink-500">{formatDay(today)}</p>
        <h1 className="mt-0.5 text-3xl font-extrabold tracking-tight">{greeting} !</h1>
        <p className="mt-1 text-ink-500">
          Voici votre menu du jour pour {app.prefs.householdSize} personne{app.prefs.householdSize > 1 ? 's' : ''}
          {source === 'currentPlan' ? ', issu de votre menu de la semaine.' : '.'}
        </p>
      </section>

      <section aria-labelledby="menu-du-jour">
        <h2 id="menu-du-jour" className="sr-only">Menu du jour</h2>
        {day ? (
          <div className="grid gap-4 md:grid-cols-3">
            {SLOTS.map((slot) => (
              <MealCard
                key={slot}
                slot={slot}
                item={day.meals[slot]}
                recipe={day.meals[slot].recipeId ? recipeMap.get(day.meals[slot].recipeId!) : undefined}
                onReplace={() => actions.replace(dayIndex, slot)}
                onToggleLock={source === 'currentPlan' ? () => actions.lock(dayIndex, slot) : undefined}
                onPick={() => setPicking(slot)}
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {SLOTS.map((s) => <div key={s} className="aspect-[4/3] animate-pulse rounded-3xl bg-white" />)}
          </div>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <QuickLink to="/app/menus" icon={CalendarDays} title="Menu de la semaine" text={app.currentPlan ? app.currentPlan.name : 'Planifiez 7 jours en un geste'} />
        <QuickLink to="/app/courses" icon={ShoppingBasket} title="Liste de courses" text={app.shoppingList ? `${remaining} article${remaining > 1 ? 's' : ''} à acheter` : 'Générée depuis votre menu'} />
        <QuickLink to="/app/frigo" icon={Refrigerator} title="Avec ce que j’ai" text="Trouvez quoi cuisiner avec vos ingrédients" />
      </section>

      {!session && (
        <Card className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-olive-500 to-olive-600 p-6 text-white">
          <UserPlus className="h-8 w-8 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold">Gardez vos menus sur tous vos appareils</p>
            <p className="text-sm text-white/85">
              {configured ? 'Créez un compte gratuit : vos préférences, favoris et menus seront sauvegardés.' : 'La création de compte sera disponible dès la mise en ligne du serveur. En attendant, tout est enregistré sur cet appareil.'}
            </p>
          </div>
          {configured && <ButtonLink to="/inscription" variant="accent">Créer mon compte</ButtonLink>}
        </Card>
      )}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-extrabold"><Heart className="h-5 w-5 text-terra-500" /> Mes favoris</h2>
          <Link to="/app/favoris" className="text-sm font-semibold text-olive-600">Tout voir</Link>
        </div>
        {favorites.length ? (
          <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-4">
            {favorites.map((r) => (
              <div key={r!.id} className="w-56 shrink-0 snap-start sm:w-auto">
                <RecipeCard recipe={r!} compact />
              </div>
            ))}
          </div>
        ) : (
          <Card className="flex items-center gap-4 p-5">
            <Sparkles className="h-6 w-6 shrink-0 text-terra-500" />
            <p className="flex-1 text-sm text-ink-500">Touchez le cœur d’une recette pour la retrouver ici.</p>
            <ButtonLink to="/app/recettes" variant="secondary" size="sm">Explorer</ButtonLink>
          </Card>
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
    <Link to={to} className="group flex items-center gap-4 rounded-3xl bg-white p-5 shadow-card ring-1 ring-ink/[.04] transition hover:-translate-y-0.5 hover:shadow-lift">
      <span className="rounded-2xl bg-olive-50 p-3 text-olive-600"><Icon className="h-6 w-6" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        <span className="block truncate text-sm text-ink-500">{text}</span>
      </span>
      <ChevronRight className="h-5 w-5 text-ink-300 transition group-hover:translate-x-0.5" />
    </Link>
  );
}
