import type { Allergen, Diet, EquipmentId, HouseholdPreferences, Ingredient, IngredientKind, Recipe, SkillLevel } from './types';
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

/**
 * Allergies déclarées : exclusion déclarative.
 * - un ingrédient obligatoire qui contient l'allergène écarte la recette ;
 * - un ingrédient facultatif qui le contient est signalé « à omettre » ;
 * - les traces possibles selon la marque (bouillons, pains…) sont renvoyées dans `traces` pour avertir,
 *   sans écarter la recette : MonMenu ne peut pas garantir l'absence de trace.
 */
export function allergyCheck(r: Recipe, allergies: Allergen[], map: IngredientMap = INGREDIENT_MAP): { ok: boolean; omit: string[]; traces: Allergen[] } {
  if (!allergies.length) return { ok: true, omit: [], traces: [] };
  const omit: string[] = [];
  const traces = new Set<Allergen>();
  for (const ri of r.ingredients) {
    const ing = map[ri.ingredientId];
    if (!ing) continue;
    const hit = (ing.allergens ?? []).some((a) => allergies.includes(a));
    if (hit) {
      if (ri.optional) omit.push(ing.id);
      else return { ok: false, omit: [], traces: [] };
    }
    for (const a of ing.mayContain ?? []) if (allergies.includes(a)) traces.add(a);
  }
  return { ok: true, omit, traces: [...traces] };
}

/** Ingrédients facultatifs à retirer pour respecter régime, exclusions et allergies. */
export function ingredientsToOmit(
  r: Recipe,
  prefs: Pick<HouseholdPreferences, 'diets' | 'avoidIngredients'> & Partial<Pick<HouseholdPreferences, 'allergies'>>,
  map: IngredientMap = INGREDIENT_MAP,
): string[] {
  return [...new Set([
    ...dietCheck(r, prefs.diets, map).omit,
    ...avoidCheck(r, prefs.avoidIngredients).omit,
    ...allergyCheck(r, prefs.allergies ?? [], map).omit,
  ])];
}

/** Le matériel déclaré permet-il la recette ? `null` : matériel non précisé, aucune restriction. */
export function equipmentCheck(r: Recipe, available: EquipmentId[] | null): { ok: boolean; missing: string[] } {
  if (!available) return { ok: true, missing: [] };
  const missing = (r.equipment ?? []).filter((need) => !need.split('|').some((e) => available.includes(e as EquipmentId)));
  return { ok: missing.length === 0, missing };
}

/** Niveau en cuisine : une personne qui débute ne reçoit pas de recette élaborée. */
export function skillCheck(r: Recipe, skill: SkillLevel | null): boolean {
  return skill !== 'debutant' || r.difficulty !== 'avance';
}

/**
 * Conseil de conservation : celui de la recette s'il a été rédigé, sinon un conseil général
 * d'hygiène alimentaire selon le type de plat.
 */
export function storageAdvice(r: Recipe): { text: string; general: boolean } {
  if (r.storage?.trim()) return { text: r.storage.trim(), general: false };
  const fridge = 'Laissez refroidir, couvrez et mettez au réfrigérateur dans les deux heures.';
  switch (r.category) {
    case 'salade':
      return { text: 'À préparer peu avant le repas et à consommer le jour même. Gardez au frais jusqu’au service.', general: true };
    case 'boisson':
      return { text: 'Conservez au réfrigérateur dans une bouteille fermée et consommez sous 48 heures.', general: true };
    case 'snack':
      return { text: 'Meilleur le jour même. Les restes se gardent un jour au réfrigérateur, dans une boîte fermée.', general: true };
    case 'dessert':
    case 'petit_dejeuner':
      return { text: `${fridge} À consommer sous 24 heures.`, general: true };
    default:
      return { text: `${fridge} À consommer sous 2 jours. Réchauffez une seule fois, jusqu’à ce que le plat soit bien chaud à cœur.`, general: true };
  }
}

/** Ingrédients principaux (filtre du catalogue). */
export const MAIN_INGREDIENTS: { id: string; label: string; ids: string[] }[] = [
  { id: 'riz', label: 'Riz', ids: ['riz', 'riz_brise', 'riz_arborio'] },
  { id: 'mil', label: 'Mil, fonio, maïs', ids: ['farine_mil', 'couscous_mil', 'fonio', 'farine_mais'] },
  { id: 'manioc', label: 'Manioc, igname, attiéké', ids: ['manioc', 'feuilles_manioc', 'attieke', 'placali', 'igname'] },
  { id: 'plantain', label: 'Banane plantain', ids: ['plantain', 'plantain_mur'] },
  { id: 'poisson', label: 'Poisson', ids: ['poisson', 'tilapia', 'capitaine', 'thon', 'poisson_seche', 'poisson_fume', 'crevettes', 'crevettes_sechees', 'moules'] },
  { id: 'poulet', label: 'Poulet', ids: ['poulet'] },
  { id: 'viande', label: 'Bœuf, agneau', ids: ['boeuf', 'boeuf_hache', 'agneau'] },
  { id: 'arachide', label: 'Arachide', ids: ['pate_arachide', 'arachides'] },
  { id: 'legumineuses', label: 'Haricots, lentilles', ids: ['niebe', 'haricots_rouges', 'lentilles', 'pois_chiches'] },
  { id: 'oeufs', label: 'Œufs', ids: ['oeuf', 'oeufs'] },
  { id: 'pates', label: 'Pâtes, semoule, pain', ids: ['spaghetti', 'pates_courtes', 'semoule_ble', 'pain', 'pain_complet', 'farine_ble'] },
];

export function hasMainIngredient(r: Recipe, mainId: string): boolean {
  const group = MAIN_INGREDIENTS.find((m) => m.id === mainId);
  if (!group) return false;
  return r.ingredients.some((i) => !i.optional && group.ids.includes(i.ingredientId));
}

/**
 * Plats proches : même cuisine, ingrédients obligatoires en commun, même catégorie.
 * Score déterministe, sans dépendance réseau.
 */
export function similarRecipes(r: Recipe, all: Recipe[], limit = 8, map: IngredientMap = INGREDIENT_MAP): Recipe[] {
  const key = (x: Recipe) => new Set(x.ingredients.filter((i) => !i.optional && !map[i.ingredientId]?.staple).map((i) => i.ingredientId));
  const mine = key(r);
  return all
    .filter((x) => x.id !== r.id && x.published)
    .map((x) => {
      const theirs = key(x);
      let shared = 0;
      for (const id of theirs) if (mine.has(id)) shared++;
      const score = (x.cuisine === r.cuisine ? 3 : 0) + (x.category === r.category ? 1.5 : 0) + shared;
      return { x, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.x.name.localeCompare(b.x.name, 'fr'))
    .slice(0, limit)
    .map((s) => s.x);
}

export function compatibleDiets(r: Recipe, map: IngredientMap = INGREDIENT_MAP): Diet[] {
  const all: Diet[] = ['vegetarien', 'vegan', 'pescetarien', 'sans_porc', 'sans_gluten', 'sans_lactose'];
  return all.filter((d) => dietCheck(r, [d], map).ok);
}
