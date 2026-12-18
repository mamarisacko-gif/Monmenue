import { useMemo } from 'react';
import { aggregateIngredients, mergeRegenerated } from '../lib/shopping';
import { useApp, useContent, useToast } from './AppProvider';
import { replaceMeal, setMeal, toggleLock, type GenerateInput } from '../lib/generator';
import type { MealPlan, MealSlot } from '../lib/types';
import { newSeed } from '../lib/util';

/** Paramètres communs au générateur : catalogue publié, préférences, offre et prix saisis. */
export function useGeneratorBase(): Omit<GenerateInput, 'days' | 'startDate'> {
  const app = useApp();
  const { published } = useContent();
  const full = app.has('full_catalog');
  return useMemo(
    () => ({
      recipes: published,
      prefs: app.prefs,
      seed: newSeed(),
      allowedRecipeIds: full ? null : app.accessibleIds,
      prices: app.prices,
      currency: app.currency,
    }),
    [published, app.prefs, app.accessibleIds, app.prices, app.currency, full],
  );
}

/** Actions sur un menu stocké (menu en cours ou menu du jour). */
export function usePlanActions(which: 'currentPlan' | 'dailyPlan') {
  const app = useApp();
  const toast = useToast();
  const base = useGeneratorBase();
  const plan = app[which];
  const set = (p: MealPlan) => {
    app.update({ [which]: p });
    if (which === 'currentPlan' && p.saved) app.savePlan(p);
  };
  return {
    plan,
    replace(day: number, slot: MealSlot) {
      if (!plan) return;
      const res = replaceMeal(plan, day, slot, { ...base, seed: newSeed() });
      if (res.replaced) set(res.plan);
      else toast(res.reason ?? 'Aucune alternative disponible.', 'error');
    },
    lock(day: number, slot: MealSlot) {
      if (plan) set(toggleLock(plan, day, slot));
    },
    pick(day: number, slot: MealSlot, recipeId: string) {
      if (plan) set(setMeal(plan, day, slot, recipeId));
    },
  };
}

/** Génère (ou met à jour) la liste de courses à partir d'un menu, en conservant le travail de l'utilisateur. */
export function useBuildShoppingList() {
  const app = useApp();
  const { recipeMap } = useContent();
  return (plan: MealPlan) => {
    const generated = aggregateIngredients(plan, recipeMap, { householdSize: plan.householdSize, exclude: app.prefs.avoidIngredients });
    const previous = app.shoppingList && app.shoppingList.planId === plan.id ? app.shoppingList : app.shoppingList ? { ...app.shoppingList, items: app.shoppingList.items.filter((i) => i.manual), removedKeys: [] } : null;
    const list = mergeRegenerated(previous, generated, plan.id);
    app.update({ shoppingList: list });
    return list;
  };
}
