import type { CurrencyCode, HouseholdPreferences, MealPlan, MealSlot, PantryItem, PlanDay, PlanItem, Recipe, RelaxKey } from './types';
import { allergyCheck, avoidCheck, dietCheck, equipmentCheck, skillCheck, totalMinutes } from './recipeUtils';
import { recipeCost, type PriceBook } from './prices';
import { addDays, rng, uid } from './util';
import { ALLERGEN_LABEL, CUISINE_LABEL, DIET_LABEL, EQUIPMENT_LABEL, SLOT_LABEL } from '../data/reference';
import { INGREDIENT_MAP } from '../data/ingredients';

/**
 * Moteur de génération de menus.
 * Fonctionne uniquement à partir du catalogue existant : il n'invente jamais de recette.
 * Si aucun plat ne respecte les contraintes pour un créneau, le créneau reste vide et
 * une explication est fournie.
 */

export interface GenerateInput {
  recipes: Recipe[];
  prefs: HouseholdPreferences;
  days: number;
  startDate: string;
  seed: number;
  slots?: MealSlot[];
  /** Plan existant : ses repas verrouillés sont conservés à l'identique. */
  previous?: MealPlan | null;
  /** Restriction d'accès (offre gratuite : recettes en libre accès uniquement). */
  allowedRecipeIds?: Set<string> | null;
  prices?: PriceBook;
  currency?: CurrencyCode | null;
  name?: string;
  /** Recettes servies récemment (menus des jours précédents) : proposées moins souvent. */
  recentRecipeIds?: string[];
  /** Ingrédients disponibles à la maison : les recettes qui les utilisent sont favorisées. */
  pantry?: PantryItem[];
  /** Date de référence pour « à consommer en priorité » (AAAA-MM-JJ). */
  today?: string;
}

export interface GenerateResult {
  plan: MealPlan;
  issues: string[];
  /** Contraintes qui ont empêché de remplir au moins un repas. */
  relax: RelaxKey[];
  budget: BudgetReport | null;
}

export interface BudgetReport {
  budget: number;
  currency: CurrencyCode;
  /** Somme des coûts calculables (recettes entièrement chiffrées). */
  estimated: number;
  pricedMeals: number;
  unpricedMeals: number;
  over: boolean;
  /** Le budget couvre-t-il la période générée (proratisé pour 1 ou 30 jours) ? */
  periodBudget: number;
}

const ALL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner'];

/** Écart minimal souhaité (en jours) avant de reproposer une même recette. */
const MIN_GAP: Record<MealSlot, number> = { breakfast: 2, lunch: 4, dinner: 4 };

interface Pool {
  slot: MealSlot;
  recipes: Recipe[];
  reason?: string;
  relax?: RelaxKey;
}

type PrefsLike = Pick<HouseholdPreferences, 'cuisines' | 'diets' | 'avoidIngredients' | 'maxMinutes'> &
  Partial<Pick<HouseholdPreferences, 'allergies' | 'skill' | 'equipment'>>;

/**
 * Filtre le catalogue pour un créneau et explique, si besoin, quelle contrainte vide la liste.
 * Les contraintes fermes (allergies, régimes, exclusions) passent en premier : la contrainte signalée
 * comme bloquante est donc, autant que possible, une contrainte que l'on peut assouplir.
 */
export function eligibleRecipes(recipes: Recipe[], slot: MealSlot, prefs: PrefsLike, allowed?: Set<string> | null): Pool {
  const allergies = prefs.allergies ?? [];
  const equipment = prefs.equipment ?? null;
  const steps: { key: RelaxKey; label: string; skip?: boolean; test: (r: Recipe) => boolean }[] = [
    { key: 'slot', label: `aucune recette n’est prévue pour le ${SLOT_LABEL[slot].toLowerCase()}`, test: (r) => r.published && r.slots.includes(slot) },
    { key: 'offer', label: 'aucune recette accessible avec votre offre', test: (r) => !allowed || allowed.has(r.id) },
    {
      key: 'allergies', skip: !allergies.length,
      label: `allergies déclarées : ${allergies.map((a) => ALLERGEN_LABEL[a]).join(', ')}`,
      test: (r) => allergyCheck(r, allergies).ok,
    },
    {
      key: 'diets', skip: !prefs.diets.length,
      label: `préférences alimentaires : ${prefs.diets.map((d) => DIET_LABEL[d]).join(', ')}`,
      test: (r) => dietCheck(r, prefs.diets).ok,
    },
    {
      key: 'avoid', skip: !prefs.avoidIngredients.length,
      label: `ingrédients à éviter : ${prefs.avoidIngredients.map((i) => INGREDIENT_MAP[i]?.name ?? i).join(', ')}`,
      test: (r) => avoidCheck(r, prefs.avoidIngredients).ok,
    },
    {
      key: 'cuisines', skip: !prefs.cuisines.length,
      label: `cuisines choisies : ${prefs.cuisines.map((c) => CUISINE_LABEL[c]).join(', ')}`,
      test: (r) => prefs.cuisines.includes(r.cuisine),
    },
    {
      key: 'equipment', skip: !equipment,
      label: `matériel disponible : ${equipment?.length ? equipment.map((e) => EQUIPMENT_LABEL[e].toLowerCase()).join(', ') : 'aucun matériel particulier'}`,
      test: (r) => equipmentCheck(r, equipment).ok,
    },
    { key: 'skill', skip: prefs.skill !== 'debutant', label: 'recettes élaborées écartées pour les débutants', test: (r) => skillCheck(r, prefs.skill ?? null) },
    { key: 'time', label: `temps de cuisine limité à ${prefs.maxMinutes} min`, test: (r) => totalMinutes(r) <= prefs.maxMinutes },
  ];
  let pool = recipes;
  for (const step of steps) {
    if (step.skip) continue;
    const next = pool.filter(step.test);
    if (next.length === 0) {
      const hint = step.key === 'allergies'
        ? 'Vos allergies ne sont jamais assouplies automatiquement : choisissez une recette vous-même ou modifiez vos autres critères.'
        : 'Assouplissez cette contrainte pour obtenir une proposition.';
      return {
        slot,
        recipes: [],
        relax: step.key,
        reason: `Aucune recette du catalogue ne correspond pour le ${SLOT_LABEL[slot].toLowerCase()} (${step.label}). ${hint}`,
      };
    }
    pool = next;
  }
  return { slot, recipes: pool };
}

/** Modification des préférences qui assouplit une contrainte (null : pas d'assouplissement automatique). */
export function relaxPatch(key: RelaxKey, prefs: HouseholdPreferences): Partial<HouseholdPreferences> | null {
  switch (key) {
    case 'cuisines': return { cuisines: [] };
    case 'time': return { maxMinutes: prefs.maxMinutes < 90 ? 90 : 180 };
    case 'skill': return { skill: null };
    case 'equipment': return { equipment: null };
    default: return null;
  }
}

export const RELAX_LABEL: Partial<Record<RelaxKey, string>> = {
  cuisines: 'Ouvrir à toutes les cuisines',
  time: 'Accepter des recettes plus longues',
  skill: 'Inclure les recettes élaborées',
  equipment: 'Ignorer le matériel',
};

interface Ctx {
  usage: Map<string, number[]>; // recipeId -> indices de jours
  cuisineCount: Map<string, number>;
  dayRecipes: Map<number, Set<string>>;
  remainingBudget: number | null;
  remainingMeals: number;
  costOf: (r: Recipe) => number | null;
  multiCuisine: boolean;
  budgetSet: boolean;
  recent: Set<string>;
  pantryHave: Set<string>;
  pantrySoon: Set<string>;
}

function register(ctx: Ctx, r: Recipe, day: number) {
  const list = ctx.usage.get(r.id) ?? [];
  list.push(day);
  ctx.usage.set(r.id, list);
  ctx.cuisineCount.set(r.cuisine, (ctx.cuisineCount.get(r.cuisine) ?? 0) + 1);
  const set = ctx.dayRecipes.get(day) ?? new Set();
  set.add(r.id);
  ctx.dayRecipes.set(day, set);
  const cost = ctx.costOf(r);
  if (ctx.remainingBudget !== null && cost !== null) ctx.remainingBudget -= cost;
}

function weightOf(r: Recipe, slot: MealSlot, day: number, ctx: Ctx): number {
  if (ctx.dayRecipes.get(day)?.has(r.id)) return 0; // jamais deux fois le même plat le même jour
  let w = 1;
  const used = ctx.usage.get(r.id) ?? [];
  if (used.length) {
    const gap = Math.min(...used.map((d) => Math.abs(d - day)));
    if (gap < MIN_GAP[slot]) w *= 0.02 * gap + 0.005;
    w /= 1 + used.length * 1.5;
  }
  if (ctx.multiCuisine) {
    const counts = [...ctx.cuisineCount.values()];
    const min = counts.length ? Math.min(...counts) : 0;
    w /= 1 + Math.max(0, (ctx.cuisineCount.get(r.cuisine) ?? 0) - min) * 0.6;
  }
  if (ctx.recent.has(r.id)) w *= 0.35;
  if (ctx.pantryHave.size) {
    let have = 0;
    let soon = false;
    for (const i of r.ingredients) {
      if (i.optional) continue;
      if (ctx.pantryHave.has(i.ingredientId)) have++;
      if (ctx.pantrySoon.has(i.ingredientId)) soon = true;
    }
    w *= 1 + 0.35 * have;
    if (soon) w *= 2.5;
  }
  if (ctx.budgetSet) {
    const cost = ctx.costOf(r);
    if (cost !== null && ctx.remainingBudget !== null) {
      const target = ctx.remainingBudget / Math.max(1, ctx.remainingMeals);
      if (cost > target * 1.25) w *= 0.08;
      else if (cost <= target) w *= 1.4;
    } else {
      // Sans prix : on privilégie l'indicateur de coût relatif de la recette.
      w *= r.costLevel === 1 ? 1.6 : r.costLevel === 2 ? 1 : 0.45;
    }
  }
  return w;
}

function pick(pool: Recipe[], slot: MealSlot, day: number, ctx: Ctx, random: () => number, exclude?: string): Recipe | null {
  const candidates = pool.filter((r) => r.id !== exclude);
  if (!candidates.length) return null;
  let weights = candidates.map((r) => weightOf(r, slot, day, ctx));
  let total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) {
    // Tous les plats sont déjà servis ce jour-là : on accepte la répétition plutôt que d'inventer.
    weights = candidates.map(() => 1);
    total = candidates.length;
  }
  let x = random() * total;
  for (let i = 0; i < candidates.length; i++) {
    x -= weights[i];
    if (x <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

function emptyMeals(): Record<MealSlot, PlanItem> {
  return {
    breakfast: { recipeId: null, locked: false },
    lunch: { recipeId: null, locked: false },
    dinner: { recipeId: null, locked: false },
  };
}

function makeCtx(input: GenerateInput, mealsToFill: number): Ctx {
  const { prefs, prices, currency } = input;
  const costCache = new Map<string, number | null>();
  const costOf = (r: Recipe) => {
    if (!prices || !currency) return null;
    if (!costCache.has(r.id)) {
      const c = recipeCost(r, prefs.householdSize, prices, currency);
      costCache.set(r.id, c.complete ? c.amount : null);
    }
    return costCache.get(r.id)!;
  };
  const periodBudget = prefs.weeklyBudget ? (prefs.weeklyBudget * input.days) / 7 : null;
  const today = input.today ?? input.startDate;
  const soonLimit = addDays(today, 3);
  return {
    recent: new Set(input.recentRecipeIds ?? []),
    pantryHave: new Set((input.pantry ?? []).map((p) => p.ingredientId)),
    pantrySoon: new Set((input.pantry ?? []).filter((p) => p.expiresOn && p.expiresOn <= soonLimit).map((p) => p.ingredientId)),
    usage: new Map(),
    cuisineCount: new Map(),
    dayRecipes: new Map(),
    remainingBudget: periodBudget,
    remainingMeals: mealsToFill,
    costOf,
    multiCuisine: prefs.cuisines.length !== 1,
    budgetSet: Boolean(prefs.weeklyBudget),
  };
}

export function generatePlan(input: GenerateInput): GenerateResult {
  const { recipes, prefs, days, startDate, seed, previous } = input;
  const slots = input.slots ?? ALL_SLOTS;
  const random = rng(seed);
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const pools = Object.fromEntries(ALL_SLOTS.map((s) => [s, eligibleRecipes(recipes, s, prefs, input.allowedRecipeIds)])) as Record<MealSlot, Pool>;

  const planDays: PlanDay[] = Array.from({ length: days }, (_, i) => ({ date: addDays(startDate, i), meals: emptyMeals() }));

  // 1. Conserver les repas verrouillés du plan précédent (même date).
  const prevByDate = new Map((previous?.days ?? []).map((d) => [d.date, d]));
  let lockedCount = 0;
  planDays.forEach((d) => {
    const prev = prevByDate.get(d.date);
    if (!prev) return;
    for (const s of ALL_SLOTS) {
      const item = prev.meals[s];
      if (item.locked && item.recipeId && byId.has(item.recipeId)) {
        d.meals[s] = { recipeId: item.recipeId, locked: true };
        lockedCount++;
      } else if (item.removed) {
        d.meals[s] = { recipeId: null, locked: false, removed: true };
        lockedCount++;
      }
    }
  });

  const toFill = planDays.length * slots.length - lockedCount;
  const ctx = makeCtx(input, toFill);
  planDays.forEach((d, i) => {
    for (const s of ALL_SLOTS) {
      const id = d.meals[s].recipeId;
      if (d.meals[s].locked && id) register(ctx, byId.get(id)!, i);
    }
  });

  // 2. Les repas non demandés sont marqués « pas de repas prévu » (le cuisinier peut en ajouter un).
  planDays.forEach((d) => {
    for (const s of ALL_SLOTS) {
      if (!slots.includes(s) && !d.meals[s].locked) d.meals[s] = { recipeId: null, locked: false, removed: true };
    }
  });

  // 3. Remplir les autres créneaux.
  planDays.forEach((d, i) => {
    for (const s of slots) {
      if (d.meals[s].locked || d.meals[s].removed) continue;
      const pool = pools[s];
      if (!pool.recipes.length) {
        d.meals[s] = { recipeId: null, locked: false, unmetReason: pool.reason, relax: pool.relax };
        continue;
      }
      const r = pick(pool.recipes, s, i, ctx, random);
      ctx.remainingMeals--;
      if (r) {
        d.meals[s] = { recipeId: r.id, locked: false };
        register(ctx, r, i);
      }
    }
  });

  const issues: string[] = [];
  for (const s of slots) {
    const pool = pools[s];
    if (pool.reason) issues.push(pool.reason);
    else if (days > 1 && pool.recipes.length < Math.min(days, 4)) {
      issues.push(
        `Seulement ${pool.recipes.length} recette(s) disponible(s) pour le ${SLOT_LABEL[s].toLowerCase()} avec vos critères : certains plats se répéteront.`,
      );
    }
  }

  const now = new Date().toISOString();
  const plan: MealPlan = {
    id: previous?.id ?? uid(),
    name: input.name ?? previous?.name ?? defaultPlanName(days, startDate),
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
    days: planDays,
    householdSize: prefs.householdSize,
    seed,
    saved: previous?.saved ?? false,
  };

  const relax = [...new Set(slots.map((sl) => pools[sl].relax).filter((k): k is RelaxKey => Boolean(k)))];
  return { plan, issues, relax, budget: budgetReport(plan, input, byId) };
}

export function defaultPlanName(days: number, startDate: string): string {
  if (days === 1) return `Menu du ${startDate.split('-').reverse().join('/')}`;
  if (days === 7) return `Semaine du ${startDate.split('-').reverse().join('/')}`;
  return `${days} jours à partir du ${startDate.split('-').reverse().join('/')}`;
}

export function budgetReport(plan: MealPlan, input: Pick<GenerateInput, 'prefs' | 'prices' | 'currency'>, byId: Map<string, Recipe>): BudgetReport | null {
  const { prefs, prices, currency } = input;
  if (!prefs.weeklyBudget || !currency) return null;
  let estimated = 0;
  let priced = 0;
  let unpriced = 0;
  for (const d of plan.days) {
    for (const s of ALL_SLOTS) {
      const id = d.meals[s].recipeId;
      if (!id) continue;
      const r = byId.get(id);
      if (!r) continue;
      const c = prices ? recipeCost(r, plan.householdSize, prices, currency) : null;
      if (c?.complete) {
        estimated += c.amount;
        priced++;
      } else unpriced++;
    }
  }
  const periodBudget = (prefs.weeklyBudget * plan.days.length) / 7;
  return { budget: prefs.weeklyBudget, currency, estimated, pricedMeals: priced, unpricedMeals: unpriced, over: estimated > periodBudget, periodBudget };
}

/** Remplace un seul repas par une alternative respectant les mêmes contraintes. */
export function replaceMeal(
  plan: MealPlan,
  dayIndex: number,
  slot: MealSlot,
  input: Omit<GenerateInput, 'days' | 'startDate' | 'previous'>,
): { plan: MealPlan; replaced: boolean; reason?: string; relax?: RelaxKey } {
  const byId = new Map(input.recipes.map((r) => [r.id, r]));
  const pool = eligibleRecipes(input.recipes, slot, input.prefs, input.allowedRecipeIds);
  const current = plan.days[dayIndex].meals[slot].recipeId ?? undefined;
  if (!pool.recipes.length) return { plan, replaced: false, reason: pool.reason, relax: pool.relax };
  if (pool.recipes.length === 1 && pool.recipes[0].id === current) {
    return { plan, replaced: false, reason: 'C’est la seule recette du catalogue qui respecte vos critères pour ce repas.' };
  }
  const ctx = makeCtx({ ...input, days: plan.days.length, startDate: plan.days[0].date }, 1);
  plan.days.forEach((d, i) => {
    for (const s of ALL_SLOTS) {
      const id = d.meals[s].recipeId;
      if (!id || (i === dayIndex && s === slot)) continue;
      const r = byId.get(id);
      if (r) register(ctx, r, i);
    }
  });
  const r = pick(pool.recipes, slot, dayIndex, ctx, rng(input.seed), current);
  if (!r) return { plan, replaced: false, reason: 'Aucune alternative disponible.' };
  const days = plan.days.map((d, i) =>
    i === dayIndex ? { ...d, meals: { ...d.meals, [slot]: { recipeId: r.id, locked: false } } } : d,
  );
  return { plan: { ...plan, days, updatedAt: new Date().toISOString() }, replaced: true };
}

export function toggleLock(plan: MealPlan, dayIndex: number, slot: MealSlot): MealPlan {
  const days = plan.days.map((d, i) =>
    i === dayIndex ? { ...d, meals: { ...d.meals, [slot]: { ...d.meals[slot], locked: !d.meals[slot].locked } } } : d,
  );
  return { ...plan, days, updatedAt: new Date().toISOString() };
}

export function setMeal(plan: MealPlan, dayIndex: number, slot: MealSlot, recipeId: string): MealPlan {
  const days = plan.days.map((d, i) =>
    i === dayIndex ? { ...d, meals: { ...d.meals, [slot]: { recipeId, locked: d.meals[slot].locked } } } : d,
  );
  return { ...plan, days, updatedAt: new Date().toISOString() };
}

export interface MealRef { day: number; slot: MealSlot }

function withItems(plan: MealPlan, changes: { ref: MealRef; item: PlanItem }[]): MealPlan {
  const days = plan.days.map((d, i) => {
    const mine = changes.filter((c) => c.ref.day === i);
    if (!mine.length) return d;
    const meals = { ...d.meals };
    for (const c of mine) meals[c.ref.slot] = c.item;
    return { ...d, meals };
  });
  return { ...plan, days, updatedAt: new Date().toISOString() };
}

/** Déplace un repas : les deux emplacements sont échangés (rien n'est perdu). */
export function moveMeal(plan: MealPlan, from: MealRef, to: MealRef): MealPlan {
  if (from.day === to.day && from.slot === to.slot) return plan;
  const a = plan.days[from.day]?.meals[from.slot];
  const b = plan.days[to.day]?.meals[to.slot];
  if (!a || !b) return plan;
  return withItems(plan, [{ ref: to, item: { ...a } }, { ref: from, item: { ...b } }]);
}

/** Copie un repas vers un autre emplacement (le repas copié n'est pas verrouillé). */
export function copyMeal(plan: MealPlan, from: MealRef, to: MealRef): MealPlan {
  const a = plan.days[from.day]?.meals[from.slot];
  if (!a?.recipeId || !plan.days[to.day]) return plan;
  return withItems(plan, [{ ref: to, item: { recipeId: a.recipeId, locked: false } }]);
}

/** Retire un repas du menu : il reste vide, y compris quand on recompose les autres plats. */
export function removeMeal(plan: MealPlan, ref: MealRef): MealPlan {
  if (!plan.days[ref.day]) return plan;
  return withItems(plan, [{ ref, item: { recipeId: null, locked: false, removed: true } }]);
}

export function setPlanHouseholdSize(plan: MealPlan, size: number): MealPlan {
  const n = Math.min(30, Math.max(1, Math.round(size)));
  return n === plan.householdSize ? plan : { ...plan, householdSize: n, updatedAt: new Date().toISOString() };
}

/** Copie un menu enregistré sur une nouvelle période, jour pour jour. */
export function duplicatePlan(plan: MealPlan, startDate: string, newId: string = uid()): MealPlan {
  const now = new Date().toISOString();
  return {
    ...plan,
    id: newId,
    name: `${defaultPlanName(plan.days.length, startDate)} (copie)`,
    createdAt: now,
    updatedAt: now,
    saved: false,
    days: plan.days.map((d, i) => ({
      date: addDays(startDate, i),
      meals: Object.fromEntries(ALL_SLOTS.map((s) => [s, { ...d.meals[s] }])) as Record<MealSlot, PlanItem>,
    })),
  };
}

/** Recettes servies dans les `days` jours précédant `before`, d'après les menus connus. */
export function recentRecipeIds(plans: (MealPlan | null | undefined)[], before: string, days = 7): string[] {
  const from = addDays(before, -days);
  const ids = new Set<string>();
  for (const p of plans) {
    if (!p) continue;
    for (const d of p.days) {
      if (d.date < from || d.date >= before) continue;
      for (const s of ALL_SLOTS) if (d.meals[s].recipeId) ids.add(d.meals[s].recipeId!);
    }
  }
  return [...ids];
}

/** Indicateurs de variété utilisés par les tests et l'interface. */
export function planStats(plan: MealPlan) {
  const counts = new Map<string, number>();
  let filled = 0;
  let empty = 0;
  for (const d of plan.days) {
    for (const s of ALL_SLOTS) {
      const id = d.meals[s].recipeId;
      if (id) {
        filled++;
        counts.set(id, (counts.get(id) ?? 0) + 1);
      } else empty++;
    }
  }
  return { filled, empty, distinct: counts.size, maxRepeat: Math.max(0, ...counts.values()) };
}
