import { describe, expect, it } from 'vitest';
import { DEMO_RECIPES } from '../src/data/recipes';
import { INGREDIENT_MAP } from '../src/data/ingredients';
import { generatePlan, replaceMeal, toggleLock, planStats } from '../src/lib/generator';
import { aggregateIngredients, mergeRegenerated, estimateList } from '../src/lib/shopping';
import { matchPantry } from '../src/lib/pantry';
import { searchRecipes } from '../src/lib/search';
import { formatMoney } from '../src/lib/money';
import { canTransition, can } from '../src/lib/permissions';
import { dietCheck, recipeAllergens } from '../src/lib/recipeUtils';
import { recipeCost } from '../src/lib/prices';
import type { HealthArticle, HouseholdPreferences, MealPlan, Recipe } from '../src/lib/types';

const prefs = (p: Partial<HouseholdPreferences> = {}): HouseholdPreferences => ({
  country: 'ML', language: 'fr', householdSize: 4, cuisines: [], weeklyBudget: null, maxMinutes: 180,
  avoidIngredients: [], diets: [], onboarded: true,
  adults: null, children: null, mealSlots: ['breakfast', 'lunch', 'dinner'], planDays: 7, skill: null, equipment: null, allergies: [], currency: null,
  ...p,
});
const byId = new Map(DEMO_RECIPES.map((r) => [r.id, r]));
const START = '2027-01-04';
const ids = (plan: MealPlan) => plan.days.flatMap((d) => Object.values(d.meals).map((m) => m.recipeId)).filter(Boolean) as string[];

describe('catalogue de démonstration', () => {
  it('contient 60 recettes réparties selon le cahier des charges', () => {
    expect(DEMO_RECIPES).toHaveLength(60);
    const count = (c: string) => DEMO_RECIPES.filter((r) => r.cuisine === c).length;
    expect(count('mali')).toBe(15);
    expect(count('senegal')).toBe(10);
    expect(count('cote_ivoire')).toBe(10);
    expect(count('afrique_centrale')).toBe(5);
    expect(count('maghreb')).toBe(5);
    expect(count('europe')).toBe(15);
  });
  it('a des identifiants uniques, des ingrédients connus et toutes les rubriques', () => {
    expect(new Set(DEMO_RECIPES.map((r) => r.id)).size).toBe(60);
    for (const r of DEMO_RECIPES) {
      expect(r.steps.length, r.id).toBeGreaterThan(1);
      expect(r.description.length, r.id).toBeGreaterThan(20);
      expect(r.editorialStatus).toBe('demo');
      for (const i of r.ingredients) expect(INGREDIENT_MAP[i.ingredientId], `${r.id}: ${i.ingredientId}`).toBeDefined();
    }
  });
  it('identifie les allergènes à partir des ingrédients', () => {
    const tig = byId.get('tiguadeguena')!;
    expect(recipeAllergens(tig).certain).toContain('arachides');
    expect(recipeAllergens(tig).possible).toContain('gluten'); // bouillon cube : selon la marque
    expect(recipeAllergens(byId.get('paella')!).certain).toEqual(expect.arrayContaining(['crustaces', 'mollusques']));
  });
});

describe('générateur de menus', () => {
  it('remplit 7 jours × 3 repas, de façon déterministe pour un même seed', () => {
    const a = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(), days: 7, startDate: START, seed: 42 });
    const b = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(), days: 7, startDate: START, seed: 42 });
    expect(planStats(a.plan).filled).toBe(21);
    expect(ids(a.plan)).toEqual(ids(b.plan));
    expect(a.plan.days.map((d) => d.date)).toEqual(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10']);
  });

  it('évite les répétitions excessives et le même plat deux fois le même jour', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { plan } = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(), days: 7, startDate: START, seed });
      for (const d of plan.days) {
        const day = Object.values(d.meals).map((m) => m.recipeId);
        expect(new Set(day).size).toBe(day.length);
      }
      const mains = plan.days.flatMap((d) => [d.meals.lunch.recipeId, d.meals.dinner.recipeId]);
      const counts = mains.reduce<Record<string, number>>((acc, id) => ({ ...acc, [id!]: (acc[id!] ?? 0) + 1 }), {});
      expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(2);
    }
  });

  it('respecte cuisines, régime, ingrédients à éviter et temps disponible', () => {
    const p = prefs({ cuisines: ['senegal', 'mali'], diets: ['vegetarien'], avoidIngredients: ['pate_arachide'], maxMinutes: 60 });
    const { plan } = generatePlan({ recipes: DEMO_RECIPES, prefs: p, days: 7, startDate: START, seed: 7 });
    for (const id of ids(plan)) {
      const r = byId.get(id)!;
      expect(['senegal', 'mali']).toContain(r.cuisine);
      expect(dietCheck(r, ['vegetarien']).ok).toBe(true);
      expect(r.ingredients.some((i) => i.ingredientId === 'pate_arachide' && !i.optional)).toBe(false);
      expect(r.prepMinutes + r.cookMinutes).toBeLessThanOrEqual(60);
    }
  });

  it('n’invente jamais de recette : créneau vide et explication si rien ne correspond', () => {
    const p = prefs({ cuisines: ['maghreb'], diets: ['vegan'], maxMinutes: 20 });
    const res = generatePlan({ recipes: DEMO_RECIPES, prefs: p, days: 7, startDate: START, seed: 3 });
    expect(planStats(res.plan).filled).toBe(0);
    expect(res.plan.days[0].meals.lunch.unmetReason).toMatch(/Aucune recette du catalogue/);
    expect(res.issues.length).toBeGreaterThan(0);
  });

  it('conserve les repas verrouillés et régénère uniquement les autres', () => {
    const first = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(), days: 7, startDate: START, seed: 11 }).plan;
    let locked = toggleLock(first, 2, 'lunch');
    locked = toggleLock(locked, 5, 'dinner');
    const second = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(), days: 7, startDate: START, seed: 99, previous: locked }).plan;
    expect(second.days[2].meals.lunch).toEqual({ recipeId: first.days[2].meals.lunch.recipeId, locked: true });
    expect(second.days[5].meals.dinner.recipeId).toBe(first.days[5].meals.dinner.recipeId);
    expect(ids(second)).not.toEqual(ids(first));
    expect(second.id).toBe(first.id);
  });

  it('remplace un seul plat par une alternative différente', () => {
    const { plan } = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(), days: 7, startDate: START, seed: 5 });
    const before = plan.days[1].meals.dinner.recipeId;
    const res = replaceMeal(plan, 1, 'dinner', { recipes: DEMO_RECIPES, prefs: prefs(), seed: 123 });
    expect(res.replaced).toBe(true);
    expect(res.plan.days[1].meals.dinner.recipeId).not.toBe(before);
    expect(res.plan.days[0]).toEqual(plan.days[0]);
  });

  it('génère 30 jours avec une bonne variété', () => {
    const { plan } = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(), days: 30, startDate: START, seed: 8 });
    const s = planStats(plan);
    expect(s.filled).toBe(90);
    expect(s.distinct).toBeGreaterThan(40);
  });

  it('limite l’offre gratuite aux recettes en libre accès', () => {
    const allowed = new Set(DEMO_RECIPES.filter((r) => r.free).map((r) => r.id));
    const { plan } = generatePlan({ recipes: DEMO_RECIPES, prefs: prefs(), days: 1, startDate: START, seed: 1, allowedRecipeIds: allowed });
    for (const id of ids(plan)) expect(allowed.has(id)).toBe(true);
  });

  it('privilégie les recettes dans le budget lorsque des prix sont saisis', () => {
    const prices = Object.fromEntries(
      Object.keys(INGREDIENT_MAP).map((id) => [id, { per: 'kg' as const, amount: 1000, currency: 'XOF' as const, updatedAt: '' }]),
    );
    const res = generatePlan({
      recipes: DEMO_RECIPES, prefs: prefs({ weeklyBudget: 50000 }), days: 7, startDate: START, seed: 4, prices, currency: 'XOF',
    });
    expect(res.budget).not.toBeNull();
    expect(res.budget!.periodBudget).toBe(50000);
  });
});

describe('liste de courses', () => {
  const recipe = (ing: Recipe['ingredients'], servings = 4): Recipe => ({
    ...DEMO_RECIPES[0], id: `t-${Math.random()}`, servings, ingredients: ing,
  });
  const planOf = (rs: Recipe[]): MealPlan => ({
    id: 'p', name: 't', createdAt: '', updatedAt: '', householdSize: 4, seed: 1, saved: false,
    days: rs.map((r, i) => ({ date: `2027-01-0${i + 1}`, meals: { breakfast: { recipeId: null, locked: false }, lunch: { recipeId: r.id, locked: false }, dinner: { recipeId: null, locked: false } } })),
  });

  it('adapte les quantités au nombre de personnes', () => {
    const r = recipe([{ ingredientId: 'riz', quantity: 500, unit: 'g' }, { ingredientId: 'oignon', quantity: 3, unit: 'piece' }]);
    const items = aggregateIngredients(planOf([r]), new Map([[r.id, r]]), { householdSize: 6 });
    expect(items.find((i) => i.ingredientId === 'riz')).toMatchObject({ quantity: 750, unit: 'g' });
    expect(items.find((i) => i.ingredientId === 'oignon')).toMatchObject({ quantity: 5, unit: 'piece' }); // 4,5 → 5 (arrondi à l'achat)
  });

  it('fusionne les unités compatibles et sépare les incompatibles', () => {
    const a = recipe([{ ingredientId: 'riz', quantity: 600, unit: 'g' }, { ingredientId: 'huile', quantity: 2, unit: 'cas' }, { ingredientId: 'tomate', quantity: 2, unit: 'piece' }]);
    const b = recipe([{ ingredientId: 'riz', quantity: 1, unit: 'kg' }, { ingredientId: 'huile', quantity: 10, unit: 'cl' }, { ingredientId: 'tomate', quantity: 300, unit: 'g' }]);
    const items = aggregateIngredients(planOf([a, b]), new Map([[a.id, a], [b.id, b]]), { householdSize: 4 });
    expect(items.filter((i) => i.ingredientId === 'riz')).toEqual([expect.objectContaining({ quantity: 1.6, unit: 'kg' })]);
    expect(items.filter((i) => i.ingredientId === 'huile')).toEqual([expect.objectContaining({ quantity: 130, unit: 'ml' })]);
    const tomates = items.filter((i) => i.ingredientId === 'tomate');
    expect(tomates).toHaveLength(2);
    expect(tomates.map((t) => t.unit).sort()).toEqual(['g', 'piece']);
  });

  it('exprime en cuillères les volumes issus uniquement de cuillères et ignore l’eau', () => {
    const a = recipe([{ ingredientId: 'moutarde', quantity: 1, unit: 'cas' }, { ingredientId: 'eau', quantity: 1, unit: 'l' }]);
    const b = recipe([{ ingredientId: 'moutarde', quantity: 1, unit: 'cac' }]);
    const items = aggregateIngredients(planOf([a, b]), new Map([[a.id, a], [b.id, b]]), { householdSize: 4 });
    expect(items.find((i) => i.ingredientId === 'moutarde')).toMatchObject({ quantity: 1.5, unit: 'cas' });
    expect(items.find((i) => i.ingredientId === 'eau')).toBeUndefined();
  });

  it('classe les articles par rayon', () => {
    const r = byId.get('thieboudienne')!;
    const items = aggregateIngredients(planOf([r]), byId, { householdSize: 4 });
    expect(items.find((i) => i.ingredientId === 'poisson')?.category).toBe('poissons');
    expect(items.find((i) => i.ingredientId === 'carotte')?.category).toBe('legumes');
    expect(items.find((i) => i.ingredientId === 'riz_brise')?.category).toBe('cereales');
  });

  it('conserve les ajouts manuels, modifications, cases cochées et suppressions à la régénération', () => {
    const r = byId.get('yassa-poulet')!;
    const gen1 = aggregateIngredients(planOf([r]), byId, { householdSize: 4 });
    const list1 = mergeRegenerated(null, gen1, 'p');
    const poulet = list1.items.find((i) => i.ingredientId === 'poulet')!;
    const oignon = list1.items.find((i) => i.ingredientId === 'oignon')!;
    const edited = {
      ...list1,
      items: [
        ...list1.items
          .filter((i) => i.ingredientId !== 'citron')
          .map((i) => (i.id === poulet.id ? { ...i, checked: true } : i.id === oignon.id ? { ...i, quantity: 10, edited: true } : i)),
        { id: 'm1', label: 'Savon', category: 'condiments' as const, quantity: null, unit: null, checked: false, manual: true },
      ],
      removedKeys: [list1.items.find((i) => i.ingredientId === 'citron')!.key!],
    };
    const gen2 = aggregateIngredients(planOf([r, byId.get('caldou')!]), byId, { householdSize: 4 });
    const list2 = mergeRegenerated(edited, gen2, 'p');
    expect(list2.items.find((i) => i.ingredientId === 'poulet')?.checked).toBe(true);
    expect(list2.items.find((i) => i.ingredientId === 'oignon')?.quantity).toBe(10);
    expect(list2.items.find((i) => i.label === 'Savon')).toBeDefined();
    expect(list2.items.find((i) => i.ingredientId === 'citron')).toBeUndefined();
  });

  it('estime le budget uniquement à partir des prix saisis', () => {
    const items = [
      { id: '1', ingredientId: 'riz', label: 'Riz', category: 'cereales' as const, quantity: 1.5, unit: 'kg' as const, checked: false, manual: false },
      { id: '2', ingredientId: 'oignon', label: 'Oignon', category: 'legumes' as const, quantity: 4, unit: 'piece' as const, checked: true, manual: false },
      { id: '3', ingredientId: 'tomate', label: 'Tomate', category: 'legumes' as const, quantity: 3, unit: 'piece' as const, checked: false, manual: false },
    ];
    const prices = {
      riz: { per: 'kg' as const, amount: 600, currency: 'XOF' as const, updatedAt: '' },
      oignon: { per: 'piece' as const, amount: 100, currency: 'XOF' as const, updatedAt: '' },
    };
    expect(estimateList(items, prices, 'XOF')).toEqual({ total: 1300, priced: 2, unpriced: 1, remainingToBuy: 900 });
    expect(estimateList(items, prices, 'EUR').priced).toBe(0); // aucune conversion de devise
  });
});

describe('coût des recettes', () => {
  it('signale les ingrédients sans prix au lieu d’inventer', () => {
    const c = recipeCost(byId.get('garba')!, 4, { attieke: { per: 'kg', amount: 500, currency: 'XOF', updatedAt: '' } }, 'XOF');
    expect(c.complete).toBe(false);
    expect(c.missing).toContain('thon');
    expect(c.amount).toBe(400);
  });
});

describe('assistant « avec ce que j’ai »', () => {
  it('classe par nombre d’ingrédients possédés et liste les manquants', () => {
    const res = matchPantry(DEMO_RECIPES, ['oeuf', 'fines_herbes', 'beurre', 'tomate', 'oignon']);
    expect(res[0].recipe.id).toBeDefined();
    const omelette = res.find((r) => r.recipe.id === 'omelette-fines-herbes')!;
    expect(omelette.missing).toEqual([]);
    for (let i = 1; i < res.length; i++) expect(res[i - 1].have.length).toBeGreaterThanOrEqual(res[i].have.length);
    const garba = res.find((r) => r.recipe.id === 'garba')!;
    expect(garba.missing).toEqual(expect.arrayContaining(['attieke', 'thon']));
  });
});

describe('recherche', () => {
  it('ignore accents et majuscules et cherche dans les ingrédients', () => {
    expect(searchRecipes(DEMO_RECIPES, { query: 'thieboudienne' }).map((r) => r.id)).toEqual(['thieboudienne']);
    expect(searchRecipes(DEMO_RECIPES, { query: 'ARACHIDE' }).map((r) => r.id)).toEqual(expect.arrayContaining(['tiguadeguena', 'mafe', 'ndole']));
    expect(searchRecipes(DEMO_RECIPES, { cuisines: ['maghreb'], maxMinutes: 40 }).every((r) => r.cuisine === 'maghreb')).toBe(true);
  });
});

describe('monnaie', () => {
  it('formate FCFA et euro sans conversion', () => {
    expect(formatMoney(2500, 'XOF')).toBe('2\u202f500\u202fFCFA');
    expect(formatMoney(1500, 'XAF')).toBe('1\u202f500\u202fFCFA');
    expect(formatMoney(3.5, 'EUR')).toBe('3,50\u202f€');
  });
});

describe('permissions et circuit éditorial santé', () => {
  const article: HealthArticle = {
    id: 'a', section: 'equilibre', kind: 'article', title: 'T', summary: '', body: 'Texte', authorId: 'u1', authorName: 'Dr X',
    authorQualification: 'Pharmacien', sources: ['OMS'], publishedAt: null, reviewedAt: null, status: 'in_review',
  };
  it('réserve l’approbation au relecteur santé, différent de l’auteur', () => {
    expect(canTransition(article, 'approved', { id: 'u2', roles: ['admin'] }).ok).toBe(false);
    expect(canTransition(article, 'approved', { id: 'u1', roles: ['health_reviewer'] }).ok).toBe(false);
    expect(canTransition(article, 'approved', { id: 'u2', roles: ['health_reviewer'] }).ok).toBe(true);
  });
  it('interdit de publier sans approbation ni sources', () => {
    expect(canTransition({ ...article, status: 'draft' }, 'published', { id: 'u2', roles: ['admin'] }).ok).toBe(false);
    expect(canTransition({ ...article, status: 'draft', sources: [] }, 'in_review', { id: 'u1', roles: ['admin'] }).ok).toBe(false);
    expect(canTransition({ ...article, status: 'approved' }, 'published', { id: 'u2', roles: ['admin'] }).ok).toBe(true);
  });
  it('sépare les permissions des rôles', () => {
    expect(can(['culinary_editor'], 'recipes', 'write')).toBe(true);
    expect(can(['culinary_editor'], 'health', 'read')).toBe(false);
    expect(can(['health_reviewer'], 'recipes', 'write')).toBe(false);
    expect(can(['health_reviewer'], 'users', 'read')).toBe(false);
    expect(can(['user'], 'stats')).toBe(false);
    expect(can(['admin'], 'pricing', 'write')).toBe(true);
  });
});
