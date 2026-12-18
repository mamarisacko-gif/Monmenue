import type { Recipe } from './types';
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
