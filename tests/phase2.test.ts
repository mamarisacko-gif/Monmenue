import { describe, expect, it } from 'vitest';
import { DEMO_RECIPES } from '../src/data/recipes';
import { INGREDIENT_MAP } from '../src/data/ingredients';
import {
  copyMeal, duplicatePlan, generatePlan, moveMeal, recentRecipeIds, relaxPatch, removeMeal, replaceMeal, setPlanHouseholdSize, toggleLock,
} from '../src/lib/generator';
import { aggregateIngredients, itemsAlreadyAtHome, mergeRegenerated, normalizeCategory, paidTotal } from '../src/lib/shopping';
import { expiringSoon, pantryResults } from '../src/lib/pantry';
import { OCCASIONS, searchRecipes, searchSuggestions } from '../src/lib/search';
import { allergyCheck, equipmentCheck, similarRecipes, skillCheck, storageAdvice } from '../src/lib/recipeUtils';
import { SHELF_ORDER } from '../src/data/reference';
import type { HouseholdPreferences, MealPlan, ShoppingItem } from '../src/lib/types';

const prefs = (p: Partial<HouseholdPreferences> = {}): HouseholdPreferences => ({
  country: 'ML', language: 'fr', householdSize: 4, cuisines: [], weeklyBudget: null, maxMinutes: 180,
  avoidIngredients: [], diets: [], onboarded: true,
  adults: null, children: null, mealSlots: ['breakfast', 'lunch', 'dinner'], planDays: 7, skill: null, equipment: null, allergies: [], currency: null,
  ...p,
});
const byId = new Map(DEMO_RECIPES.map((r) => [r.id, r]));
const START = '2027-01-04';
const recipesOf = (plan: MealPlan) => plan.days.flatMap((d) => Object.values(d.meals).map((m) => m.recipeId)).filter(Boolean).map((id) => byId.get(id!)!);
const week = (p: Partial<HouseholdPreferences> = {}, seed = 7) => generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(p), days: 7, startDate: START, seed });

describe('catalogue (phase 2)', () => {
  it('a au moins 3 recettes gratuites complètes par cuisine', () => {
    for (const c of ['mali', 'senegal', 'cote_ivoire', 'afrique_centrale', 'maghreb', 'europe']) {
      const free = DEMO_RECIPES.filter((r) => r.cuisine === c && r.free && r.steps.length > 1 && r.ingredients.length > 0);
      expect(free.length, c).toBeGreaterThanOrEqual(3);
    }
  });
  it('n’invente pas d’histoire de plat : le champ reste vide tant que l’équipe ne l’a pas rédigé', () => {
    expect(DEMO_RECIPES.every((r) => !r.history)).toBe(true);
  });
  it('range chaque ingrédient dans un des 10 rayons', () => {
    expect(SHELF_ORDER).toHaveLength(10);
    for (const i of Object.values(INGREDIENT_MAP)) expect(SHELF_ORDER, i.id).toContain(i.category);
  });
  it('propose des plats similaires déterministes, sans le plat lui-même', () => {
    const r = byId.get('thieboudienne')!;
    const a = similarRecipes(r, DEMO_RECIPES);
    expect(a.length).toBeGreaterThan(0);
    expect(a.map((x) => x.id)).not.toContain(r.id);
    expect(similarRecipes(r, DEMO_RECIPES).map((x) => x.id)).toEqual(a.map((x) => x.id));
    expect(a[0].cuisine).toBe('senegal');
  });
  it('filtre par ingrédient principal, budget, accès et occasion', () => {
    const fish = searchRecipes(DEMO_RECIPES, { mains: ['poisson'] });
    expect(fish.length).toBeGreaterThan(3);
    expect(searchRecipes(DEMO_RECIPES, { costLevels: [1] }).every((r) => r.costLevel === 1)).toBe(true);
    expect(searchRecipes(DEMO_RECIPES, { access: 'free' }).every((r) => r.free)).toBe(true);
    expect(searchRecipes(DEMO_RECIPES, { access: 'premium' }).every((r) => !r.free)).toBe(true);
    const fast = OCCASIONS.find((o) => o.id === 'semaine')!;
    expect(searchRecipes(DEMO_RECIPES, { occasions: ['semaine'] }).every(fast.test)).toBe(true);
    expect(searchRecipes(DEMO_RECIPES, { regions: ['Afrique du Nord'] }).every((r) => r.cuisine === 'maghreb')).toBe(true);
  });
  it('suggère plats, cuisines et ingrédients pendant la saisie', () => {
    const s = searchSuggestions(DEMO_RECIPES, 'sene');
    expect(s[0]).toMatchObject({ kind: 'cuisine', id: 'senegal' });
    expect(searchSuggestions(DEMO_RECIPES, 'thie').some((x) => x.kind === 'recipe' && x.id === 'thieboudienne')).toBe(true);
    expect(searchSuggestions(DEMO_RECIPES, 'p')).toEqual([]);
  });
  it('donne un conseil de conservation général signalé comme tel', () => {
    const adv = storageAdvice(byId.get('mafe')!);
    expect(adv.general).toBe(true);
    expect(adv.text.length).toBeGreaterThan(20);
  });
});

describe('allergies, matériel et niveau', () => {
  it('exclut toute recette contenant un allergène déclaré (ingrédient obligatoire)', () => {
    const res = week({ allergies: ['arachides', 'crustaces'] });
    const served = recipesOf(res.plan);
    expect(served.length).toBeGreaterThan(10);
    for (const r of served) expect(allergyCheck(r, ['arachides', 'crustaces']).ok, r.id).toBe(true);
    expect(served.map((r) => r.id)).not.toContain('mafe');
  });
  it('ne relâche jamais automatiquement les allergies', () => {
    expect(relaxPatch('allergies', prefs({ allergies: ['gluten'] }))).toBeNull();
  });
  it('signale les traces possibles sans exclure', () => {
    const withCube = DEMO_RECIPES.find((r) => r.ingredients.some((i) => (INGREDIENT_MAP[i.ingredientId]?.mayContain ?? []).includes('gluten')
      && !(INGREDIENT_MAP[i.ingredientId]?.allergens ?? []).includes('gluten')) && allergyCheck(r, ['gluten']).ok);
    if (withCube) expect(allergyCheck(withCube, ['gluten']).traces).toContain('gluten');
  });
  it('écarte les recettes qui demandent un matériel absent', () => {
    expect(equipmentCheck(byId.get('quiche-lorraine')!, []).ok).toBe(false);
    expect(equipmentCheck(byId.get('quiche-lorraine')!, ['four']).ok).toBe(true);
    expect(equipmentCheck(byId.get('capitaine-braise')!, ['four']).ok).toBe(true); // gril OU four
    expect(equipmentCheck(byId.get('quiche-lorraine')!, null).ok).toBe(true); // non précisé
    const served = recipesOf(week({ equipment: [] }).plan);
    for (const r of served) expect(r.equipment ?? [], r.id).toEqual([]);
  });
  it('n’envoie pas de recette élaborée à une personne qui débute', () => {
    for (const r of recipesOf(week({ skill: 'debutant' }).plan)) expect(skillCheck(r, 'debutant'), r.id).toBe(true);
  });
  it('explique pourquoi un repas est vide et propose d’assouplir un filtre', () => {
    const res = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs({ maxMinutes: 20, cuisines: ['afrique_centrale'] }), days: 1, startDate: START, seed: 1 });
    const empty = Object.values(res.plan.days[0].meals).filter((m) => !m.recipeId);
    expect(empty.length).toBeGreaterThan(0);
    for (const m of empty) expect(m.unmetReason).toBeTruthy();
    expect(res.relax.length).toBeGreaterThan(0);
    expect(res.issues.length).toBeGreaterThan(0);
    const key = res.relax[0];
    expect(relaxPatch(key, prefs({ maxMinutes: 20, cuisines: ['afrique_centrale'] }))).not.toBeNull();
  });
});

describe('opérations sur un menu', () => {
  const base = week({}, 11).plan;
  it('ne prévoit que les repas demandés', () => {
    const res = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(), days: 3, startDate: START, seed: 3, slots: ['lunch', 'dinner'] });
    for (const d of res.plan.days) {
      expect(d.meals.breakfast).toMatchObject({ recipeId: null, removed: true });
      expect(d.meals.lunch.recipeId).toBeTruthy();
    }
  });
  it('déplace un repas en échangeant les deux emplacements', () => {
    const a = base.days[0].meals.lunch.recipeId;
    const b = base.days[2].meals.dinner.recipeId;
    const moved = moveMeal(base, { day: 0, slot: 'lunch' }, { day: 2, slot: 'dinner' });
    expect(moved.days[2].meals.dinner.recipeId).toBe(a);
    expect(moved.days[0].meals.lunch.recipeId).toBe(b);
    expect(base.days[0].meals.lunch.recipeId).toBe(a); // immuable
  });
  it('copie un repas vers un autre jour sans verrouiller la copie', () => {
    const locked = toggleLock(base, 0, 'lunch');
    const copied = copyMeal(locked, { day: 0, slot: 'lunch' }, { day: 5, slot: 'lunch' });
    expect(copied.days[5].meals.lunch).toMatchObject({ recipeId: base.days[0].meals.lunch.recipeId, locked: false });
  });
  it('retire un repas, qui reste vide quand on recompose le menu', () => {
    const removed = removeMeal(base, { day: 1, slot: 'dinner' });
    const again = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(), days: 7, startDate: START, seed: 99, previous: removed });
    expect(again.plan.days[1].meals.dinner).toMatchObject({ recipeId: null, removed: true });
    expect(again.plan.days[1].meals.lunch.recipeId).toBeTruthy();
  });
  it('remplace un plat retiré ou non, sans toucher aux autres', () => {
    const r = replaceMeal(base, 3, 'lunch', { recipes: DEMO_RECIPES, prefs: prefs(), seed: 5 });
    expect(r.plan.days[3].meals.lunch.recipeId).not.toBe(base.days[3].meals.lunch.recipeId);
    expect(r.plan.days[4]).toEqual(base.days[4]);
  });
  it('change le nombre de personnes du menu et les quantités des courses', () => {
    const six = setPlanHouseholdSize(base, 6);
    expect(six.householdSize).toBe(6);
    expect(setPlanHouseholdSize(base, 0).householdSize).toBe(1);
    const q = (plan: MealPlan) => aggregateIngredients(plan, byId, { householdSize: plan.householdSize }).find((i) => i.unit === 'g')!;
    const four = q(base);
    const sixItem = aggregateIngredients(six, byId, { householdSize: 6 }).find((i) => i.ingredientId === four.ingredientId)!;
    expect(sixItem.quantity!).toBeGreaterThan(four.quantity!);
  });
  it('duplique un ancien menu sur une nouvelle période', () => {
    const copy = duplicatePlan({ ...base, saved: true }, '2027-02-01', 'copie');
    expect(copy.id).toBe('copie');
    expect(copy.saved).toBe(false);
    expect(copy.days[0].date).toBe('2027-02-01');
    expect(copy.days[6].date).toBe('2027-02-07');
    expect(copy.days[3].meals.lunch.recipeId).toBe(base.days[3].meals.lunch.recipeId);
    expect(copy.name).toMatch(/copie/);
  });
  it('tient compte des plats proposés récemment pour varier', () => {
    const recent = recentRecipeIds([base], '2027-01-11');
    expect(recent.length).toBeGreaterThan(5);
    expect(recentRecipeIds([base], '2027-01-04')).toEqual([]);
    const next = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(), days: 7, startDate: '2027-01-11', seed: 11, recentRecipeIds: recent });
    const plain = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(), days: 7, startDate: '2027-01-11', seed: 11 });
    const overlap = (p: MealPlan) => recipesOf(p).filter((r) => recent.includes(r.id)).length;
    expect(overlap(next.plan)).toBeLessThanOrEqual(overlap(plain.plan));
  });
});

describe('frigo et courses (phase 2)', () => {
  const today = '2027-01-04';
  const pantry = [
    { ingredientId: 'riz_brise' }, { ingredientId: 'poisson', expiresOn: '2027-01-05' }, { ingredientId: 'oignon', always: true },
    { ingredientId: 'tomate' }, { ingredientId: 'huile' }, { ingredientId: 'concentre_tomate' }, { ingredientId: 'yaourt', expiresOn: '2027-01-20' },
  ];
  it('repère les produits à consommer en priorité (3 jours)', () => {
    expect(expiringSoon(pantry, today).map((p) => p.ingredientId)).toEqual(['poisson']);
  });
  it('sépare réalisables, à 1 ou 2 ingrédients près, et le reste', () => {
    const g = pantryResults(DEMO_RECIPES, pantry, { assumeStaples: true, priority: true, today });
    for (const m of g.ready) expect(m.missing).toHaveLength(0);
    for (const m of g.almost) expect(m.missing.length).toBeGreaterThanOrEqual(1);
    for (const m of g.almost) expect(m.missing.length).toBeLessThanOrEqual(2);
    // « À consommer en priorité » : dans chaque groupe, les recettes qui utilisent le poisson passent devant.
    for (const group of [g.ready, g.almost]) {
      if (group.some((m) => g.usesSoon.has(m.recipe.id))) expect(g.usesSoon.has(group[0].recipe.id)).toBe(true);
    }
    expect(g.usesSoon.size).toBeGreaterThan(0);
  });
  it('signale les articles de la liste déjà à la maison', () => {
    const items = [
      { id: '1', ingredientId: 'poisson', name: 'Poisson', quantity: 1, unit: 'kg', category: 'poissons', checked: false, manual: false },
      { id: '2', ingredientId: 'carotte', name: 'Carotte', quantity: 1, unit: 'kg', category: 'legumes', checked: false, manual: false },
      { id: '3', ingredientId: 'tomate', name: 'Tomate', quantity: 1, unit: 'kg', category: 'legumes', checked: true, manual: false },
    ] as unknown as ShoppingItem[];
    expect(itemsAlreadyAtHome(items, pantry).map((i) => i.id)).toEqual(['1']);
  });
  it('totalise les prix réellement payés et ignore les valeurs invalides', () => {
    const items = [{ paidAmount: 1500 }, { paidAmount: 2500 }, { paidAmount: null }, { paidAmount: -3 }, {}] as ShoppingItem[];
    expect(paidTotal(items)).toEqual({ total: 4000, count: 2 });
  });
  it('convertit les anciens rayons et conserve le prix payé à la régénération', () => {
    expect(normalizeCategory({ category: 'viandes_poissons' as never, ingredientId: 'poulet' })).toBe('viandes');
    expect(normalizeCategory({ category: 'inconnu' as never, ingredientId: undefined })).toBe('autres');
    const gen = aggregateIngredients(week().plan, byId, { householdSize: 4 });
    const first = mergeRegenerated(null, gen, 'p');
    const paid = { ...first, items: first.items.map((i, k) => (k === 0 ? { ...i, paidAmount: 900 } : i)) };
    const again = mergeRegenerated(paid, gen, 'p');
    expect(again.items.find((i) => i.ingredientId === paid.items[0].ingredientId)?.paidAmount).toBe(900);
  });
  it('ne crée jamais de doublon pour un même ingrédient', () => {
    const gen = aggregateIngredients(week().plan, byId, { householdSize: 4 });
    const keys = gen.map((i) => `${i.ingredientId}|${i.unit}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
