import type { CuisineId, Difficulty, MealSlot, Recipe, RecipeCategory, Diet } from './types';
import { INGREDIENT_MAP } from '../data/ingredients';
import { CUISINE_LABEL, CATEGORY_LABEL } from '../data/reference';
import { normalize } from './util';
import { dietCheck, totalMinutes } from './recipeUtils';

const haystackCache = new WeakMap<Recipe, string>();

function haystack(r: Recipe): string {
  let h = haystackCache.get(r);
  if (!h) {
    h = normalize(
      [
        r.name, r.country, CUISINE_LABEL[r.cuisine], CATEGORY_LABEL[r.category], r.description, ...r.tags,
        ...r.ingredients.map((i) => INGREDIENT_MAP[i.ingredientId]?.name ?? i.ingredientId),
      ].join(' '),
    );
    haystackCache.set(r, h);
  }
  return h;
}

export interface RecipeFilters {
  query?: string;
  cuisines?: CuisineId[];
  categories?: RecipeCategory[];
  slot?: MealSlot | null;
  maxMinutes?: number | null;
  difficulty?: Difficulty | null;
  diets?: Diet[];
  favoritesOnly?: boolean;
  favorites?: string[];
}

/** Recherche instantanée : chaque mot saisi doit apparaître (accents et majuscules ignorés). */
export function searchRecipes(recipes: Recipe[], f: RecipeFilters): Recipe[] {
  const tokens = normalize(f.query ?? '').split(/\s+/).filter(Boolean);
  return recipes.filter((r) => {
    if (tokens.length && !tokens.every((t) => haystack(r).includes(t))) return false;
    if (f.cuisines?.length && !f.cuisines.includes(r.cuisine)) return false;
    if (f.categories?.length && !f.categories.includes(r.category)) return false;
    if (f.slot && !r.slots.includes(f.slot)) return false;
    if (f.maxMinutes && totalMinutes(r) > f.maxMinutes) return false;
    if (f.difficulty && r.difficulty !== f.difficulty) return false;
    if (f.diets?.length && !dietCheck(r, f.diets).ok) return false;
    if (f.favoritesOnly && !(f.favorites ?? []).includes(r.id)) return false;
    return true;
  });
}
