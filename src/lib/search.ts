import type { CuisineId, Difficulty, MealSlot, Recipe, RecipeCategory, Diet } from './types';
import { INGREDIENT_MAP } from '../data/ingredients';
import { CUISINE_LABEL, CATEGORY_LABEL, CUISINES, CUISINE_REGION } from '../data/reference';
import { normalize } from './util';
import { MAIN_INGREDIENTS, dietCheck, hasMainIngredient, totalMinutes } from './recipeUtils';

/**
 * Occasions : déduites de règles explicites sur les données (étiquettes, catégorie, durée),
 * jamais saisies au hasard. Une recette peut appartenir à plusieurs occasions.
 */
export const OCCASIONS: { id: string; label: string; test: (r: Recipe) => boolean }[] = [
  { id: 'semaine', label: 'Vite fait en semaine', test: (r) => totalMinutes(r) <= 30 || r.tags.includes('rapide') },
  { id: 'fete', label: 'Fête et grandes tablées', test: (r) => r.tags.some((t) => ['fête', 'plat national', 'familial'].includes(t)) },
  { id: 'encas', label: 'En-cas et street food', test: (r) => r.category === 'snack' || r.tags.some((t) => ['street food', 'beignets', 'apéritif', 'sandwich'].includes(t)) },
  { id: 'leger', label: 'Léger et végétal', test: (r) => r.category === 'salade' || r.category === 'soupe' || r.tags.includes('végétarien') || r.tags.includes('léger') },
];

export const COST_LABEL: Record<1 | 2 | 3, string> = { 1: 'Économique', 2: 'Budget moyen', 3: 'Pour les grandes occasions' };

export const REGIONS = [...new Set(Object.values(CUISINE_REGION))];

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
  regions?: string[];
  costLevels?: (1 | 2 | 3)[];
  mains?: string[];
  access?: 'free' | 'premium' | null;
  occasions?: string[];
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
    if (f.regions?.length && !f.regions.includes(CUISINE_REGION[r.cuisine])) return false;
    if (f.costLevels?.length && !f.costLevels.includes(r.costLevel)) return false;
    if (f.mains?.length && !f.mains.some((m) => hasMainIngredient(r, m))) return false;
    if (f.access === 'free' && !r.free) return false;
    if (f.access === 'premium' && r.free) return false;
    if (f.occasions?.length && !OCCASIONS.filter((o) => f.occasions!.includes(o.id)).some((o) => o.test(r))) return false;
    return true;
  });
}

export type Suggestion =
  | { kind: 'recipe'; id: string; label: string }
  | { kind: 'cuisine'; id: CuisineId; label: string }
  | { kind: 'main'; id: string; label: string };

/** Suggestions pendant la saisie : plats, cuisines et ingrédients principaux dont le nom commence par / contient la saisie. */
export function searchSuggestions(recipes: Recipe[], query: string, limit = 6): Suggestion[] {
  const n = normalize(query).trim();
  if (n.length < 2) return [];
  const score = (label: string) => {
    const l = normalize(label);
    if (l.startsWith(n)) return 2;
    if (l.split(/\s+/).some((w) => w.startsWith(n))) return 1.5;
    return l.includes(n) ? 1 : 0;
  };
  const out: (Suggestion & { s: number })[] = [];
  for (const c of CUISINES) {
    const s = Math.max(score(c.label), score(c.countries));
    if (s) out.push({ kind: 'cuisine', id: c.id, label: `Cuisine ${c.label.toLowerCase()}`, s: s + 0.5 });
  }
  for (const m of MAIN_INGREDIENTS) {
    const s = score(m.label);
    if (s) out.push({ kind: 'main', id: m.id, label: m.label, s: s + 0.25 });
  }
  for (const r of recipes) {
    const s = score(r.name);
    if (s) out.push({ kind: 'recipe', id: r.id, label: r.name, s });
  }
  return out.sort((a, b) => b.s - a.s || a.label.localeCompare(b.label, 'fr')).slice(0, limit).map(({ s: _s, ...x }) => x as Suggestion);
}
