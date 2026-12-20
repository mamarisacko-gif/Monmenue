import { useMemo } from 'react';
import { aggregateIngredients, mergeRegenerated, sortItems } from '../lib/shopping';
import { INGREDIENT_MAP } from '../data/ingredients';
import { uid } from '../lib/util';
import { useApp, useContent, useToast } from './AppProvider';
import { copyMeal, moveMeal, removeMeal, replaceMeal, setMeal, setPlanHouseholdSize, toggleLock, type GenerateInput, type MealRef } from '../lib/generator';
import type { MealPlan, MealSlot, Recipe, ShoppingItem, Unit } from '../lib/types';
import { newSeed, todayISO } from '../lib/util';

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
      pantry: app.pantry,
      today: todayISO(),
    }),
    [published, app.prefs, app.accessibleIds, app.prices, app.currency, full, app.pantry],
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
    move(from: MealRef, to: MealRef) {
      if (plan) set(moveMeal(plan, from, to));
    },
    copy(from: MealRef, to: MealRef) {
      if (plan) set(copyMeal(plan, from, to));
    },
    remove(ref: MealRef) {
      if (plan) set(removeMeal(plan, ref));
    },
    setPeople(n: number) {
      if (plan) set(setPlanHouseholdSize(plan, n));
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

/**
 * Ajoute des ingrédients à la liste de courses comme articles manuels (non écrasés par une régénération).
 * Les ingrédients déjà présents dans la liste ne sont pas ajoutés une seconde fois.
 */
export function useAddToShopping() {
  const app = useApp();
  return (items: { ingredientId: string; quantity?: number | null; unit?: Unit | null }[]): { added: number; skipped: number } => {
    const list = app.shoppingList ?? { id: uid(), planId: null, updatedAt: new Date().toISOString(), items: [] };
    const existing = new Set(list.items.filter((i) => !i.checked).map((i) => i.ingredientId));
    const fresh = items.filter((i) => !existing.has(i.ingredientId));
    const add: ShoppingItem[] = fresh.map((i) => ({
      id: uid('item'),
      ingredientId: i.ingredientId,
      label: INGREDIENT_MAP[i.ingredientId]?.name ?? i.ingredientId,
      category: INGREDIENT_MAP[i.ingredientId]?.category ?? 'autres',
      quantity: i.quantity ?? null,
      unit: i.unit ?? null,
      checked: false,
      manual: true,
    }));
    if (add.length) app.update({ shoppingList: { ...list, items: sortItems([...list.items, ...add]), updatedAt: new Date().toISOString() } });
    return { added: add.length, skipped: items.length - add.length };
  };
}

/** Ingrédients d'une recette, mis à l'échelle et fusionnés comme dans la liste de courses. */
export function recipeShoppingItems(recipe: Recipe, people: number, exclude: string[]) {
  const plan: MealPlan = {
    id: 'tmp', name: '', createdAt: '', updatedAt: '', householdSize: people, seed: 0, saved: false,
    days: [{ date: '2000-01-01', meals: { breakfast: { recipeId: null, locked: false }, lunch: { recipeId: recipe.id, locked: false }, dinner: { recipeId: null, locked: false } } }],
  };
  return aggregateIngredients(plan, new Map([[recipe.id, recipe]]), { householdSize: people, exclude })
    .map((i) => ({ ingredientId: i.ingredientId!, quantity: i.quantity, unit: i.unit }));
}
