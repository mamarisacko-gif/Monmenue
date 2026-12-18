import type { Allergen, Diet, HouseholdPreferences, Ingredient, IngredientKind, Recipe } from './types';
import { INGREDIENT_MAP } from '../data/ingredients';

export type IngredientMap = Record<string, Ingredient>;

export const totalMinutes = (r: Recipe) => r.prepMinutes + r.cookMinutes;

export function ingredientOf(id: string, map: IngredientMap = INGREDIENT_MAP): Ingredient | undefined {
  return map[id];
}

/**
 * Allergènes repérés automatiquement à partir des ingrédients listés.
 * - certain : présents dans un ingrédient obligatoire ;
 * - possible : ingrédients facultatifs ou produits industriels pouvant en contenir selon la marque.
 */
export function recipeAllergens(r: Recipe, map: IngredientMap = INGREDIENT_MAP): { certain: Allergen[]; possible: Allergen[] } {
  const certain = new Set<Allergen>();
  const possible = new Set<Allergen>();
  for (const ri of r.ingredients) {
    const ing = map[ri.ingredientId];
    if (!ing) continue;
    for (const a of ing.allergens ?? []) (ri.optional ? possible : certain).add(a);
    for (const a of ing.mayContain ?? []) possible.add(a);
  }
  for (const a of certain) possible.delete(a);
  return { certain: [...certain], possible: [...possible] };
}

const MEAT: IngredientKind[] = ['boeuf', 'agneau', 'volaille', 'porc'];
const SEA: IngredientKind[] = ['poisson', 'fruits_de_mer'];
const ANIMAL_OTHER: IngredientKind[] = ['oeuf', 'lait', 'miel'];

function violates(diet: Diet, ing: Ingredient): boolean {
  switch (diet) {
    case 'vegetarien': return MEAT.includes(ing.kind) || SEA.includes(ing.kind);
    case 'vegan': return MEAT.includes(ing.kind) || SEA.includes(ing.kind) || ANIMAL_OTHER.includes(ing.kind);
    case 'pescetarien': return MEAT.includes(ing.kind);
    case 'sans_porc': return ing.kind === 'porc';
    case 'sans_gluten': return (ing.allergens ?? []).includes('gluten');
    case 'sans_lactose': return (ing.allergens ?? []).includes('lait');
  }
}

/**
 * Une recette respecte un régime si aucun ingrédient OBLIGATOIRE ne l'enfreint.
 * Les ingrédients facultatifs incompatibles sont renvoyés pour être signalés « à omettre ».
 */
export function dietCheck(r: Recipe, diets: Diet[], map: IngredientMap = INGREDIENT_MAP): { ok: boolean; omit: string[] } {
  const omit: string[] = [];
  for (const ri of r.ingredients) {
    const ing = map[ri.ingredientId];
    if (!ing) continue;
    if (diets.some((d) => violates(d, ing))) {
      if (ri.optional) omit.push(ing.id);
      else return { ok: false, omit: [] };
    }
  }
  return { ok: true, omit };
}

export function avoidCheck(r: Recipe, avoid: string[]): { ok: boolean; omit: string[] } {
  if (!avoid.length) return { ok: true, omit: [] };
  const omit: string[] = [];
  for (const ri of r.ingredients) {
    if (avoid.includes(ri.ingredientId)) {
      if (ri.optional) omit.push(ri.ingredientId);
      else return { ok: false, omit: [] };
    }
  }
  return { ok: true, omit };
}

/** Ingrédients facultatifs à retirer pour respecter régime et exclusions. */
export function ingredientsToOmit(r: Recipe, prefs: Pick<HouseholdPreferences, 'diets' | 'avoidIngredients'>, map: IngredientMap = INGREDIENT_MAP): string[] {
  return [...new Set([...dietCheck(r, prefs.diets, map).omit, ...avoidCheck(r, prefs.avoidIngredients).omit])];
}

export function compatibleDiets(r: Recipe, map: IngredientMap = INGREDIENT_MAP): Diet[] {
  const all: Diet[] = ['vegetarien', 'vegan', 'pescetarien', 'sans_porc', 'sans_gluten', 'sans_lactose'];
  return all.filter((d) => dietCheck(r, [d], map).ok);
}
