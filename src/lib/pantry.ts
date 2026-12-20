import type { PantryItem, Recipe } from './types';
import { INGREDIENT_MAP } from '../data/ingredients';
import { totalMinutes } from './recipeUtils';

export interface PantryMatch {
  recipe: Recipe;
  have: string[];
  missing: string[];
  /** Part des ingrédients obligatoires déjà disponibles (0 à 1). */
  coverage: number;
}

/**
 * « Que puis-je préparer avec ce que j'ai ? » — fonctionne hors ligne, sans IA.
 * Seuls les ingrédients obligatoires comptent ; les ingrédients de base (sel, huile, eau…)
 * peuvent être considérés comme disponibles.
 * Tri : nombre d'ingrédients possédés (décroissant), puis ingrédients manquants (croissant),
 * puis couverture, puis durée.
 */
export function matchPantry(recipes: Recipe[], available: string[], opts: { assumeStaples?: boolean; minHave?: number } = {}): PantryMatch[] {
  const have = new Set(available);
  const assumeStaples = opts.assumeStaples ?? true;
  const results: PantryMatch[] = [];
  for (const r of recipes) {
    const required = [...new Set(r.ingredients.filter((i) => !i.optional).map((i) => i.ingredientId))].filter(
      (id) => !(assumeStaples && INGREDIENT_MAP[id]?.staple),
    );
    if (!required.length) continue;
    const h = required.filter((id) => have.has(id));
    if (h.length < (opts.minHave ?? 1)) continue;
    const missing = required.filter((id) => !have.has(id));
    results.push({ recipe: r, have: h, missing, coverage: h.length / required.length });
  }
  return results.sort(
    (a, b) =>
      b.have.length - a.have.length ||
      a.missing.length - b.missing.length ||
      b.coverage - a.coverage ||
      totalMinutes(a.recipe) - totalMinutes(b.recipe),
  );
}

/** Nombre de jours avant la date limite (négatif : dépassée). */
export function daysUntil(dateIso: string, today: string): number {
  const a = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const b = Date.UTC(+dateIso.slice(0, 4), +dateIso.slice(5, 7) - 1, +dateIso.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/** Produits à consommer en priorité : date limite dans `days` jours au plus (dates dépassées incluses). */
export function expiringSoon(pantry: PantryItem[], today: string, days = 3): PantryItem[] {
  return pantry
    .filter((p) => p.expiresOn && daysUntil(p.expiresOn, today) <= days)
    .sort((a, b) => a.expiresOn!.localeCompare(b.expiresOn!));
}

export interface PantryGroups {
  /** Tous les ingrédients obligatoires sont là. */
  ready: PantryMatch[];
  /** Il manque un ou deux ingrédients. */
  almost: PantryMatch[];
  other: PantryMatch[];
}

/**
 * Résultats « Avec ce que j'ai », classés en trois groupes. Avec `priority`, les recettes qui utilisent
 * un produit proche de sa date limite passent en tête de chaque groupe, pour limiter le gaspillage.
 */
export function pantryResults(
  recipes: Recipe[],
  pantry: PantryItem[],
  opts: { assumeStaples?: boolean; priority?: boolean; today: string },
): PantryGroups & { usesSoon: Map<string, string[]> } {
  const soon = new Set(expiringSoon(pantry, opts.today).map((p) => p.ingredientId));
  const matches = matchPantry(recipes, pantry.map((p) => p.ingredientId), { assumeStaples: opts.assumeStaples });
  const usesSoon = new Map<string, string[]>();
  for (const m of matches) {
    const hit = m.have.filter((id) => soon.has(id));
    if (hit.length) usesSoon.set(m.recipe.id, hit);
  }
  const ordered = opts.priority && soon.size
    ? [...matches].sort((a, b) => (usesSoon.get(b.recipe.id)?.length ?? 0) - (usesSoon.get(a.recipe.id)?.length ?? 0))
    : matches;
  return {
    ready: ordered.filter((m) => m.missing.length === 0),
    almost: ordered.filter((m) => m.missing.length > 0 && m.missing.length <= 2),
    other: ordered.filter((m) => m.missing.length > 2),
    usesSoon,
  };
}
