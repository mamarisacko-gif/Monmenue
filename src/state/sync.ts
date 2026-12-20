import type { Allergen, CurrencyCode, EquipmentId, HouseholdPreferences, MealPlan, MealSlot, NotificationPreferences, PantryItem, RecipeNote, ShoppingList, SkillLevel, Unit } from '../lib/types';
import type { PriceBook } from '../lib/prices';
import { supabase } from '../lib/supabase';
import { uid } from '../lib/util';

/**
 * Synchronisation des données personnelles avec Supabase (mode connecté).
 * L'application reste « local-first » : tout fonctionne hors ligne, les écritures
 * serveur sont regroupées et rejouées dès que la connexion le permet.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export interface RemoteSnapshot {
  prefs: HouseholdPreferences | null;
  favorites: string[];
  currentPlan: MealPlan | null;
  savedPlans: MealPlan[];
  shoppingList: ShoppingList | null;
  notifications: NotificationPreferences | null;
  prices: PriceBook;
  pantry: PantryItem[];
  notes: Record<string, RecipeNote>;
}

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

function rowsToPlan(p: Row, items: Row[]): MealPlan {
  const byDate = new Map<string, Record<MealSlot, MealPlan['days'][number]['meals'][MealSlot]>>();
  for (let i = 0; i < p.days; i++) {
    const d = new Date(`${p.start_date}T12:00:00`);
    d.setDate(d.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    byDate.set(iso, { breakfast: { recipeId: null, locked: false }, lunch: { recipeId: null, locked: false }, dinner: { recipeId: null, locked: false } });
  }
  for (const it of items.filter((x) => x.plan_id === p.id)) {
    const day = byDate.get(it.date);
    if (day) day[it.slot as MealSlot] = { recipeId: it.recipe_id, locked: it.locked, ...(it.unmet_reason ? { unmetReason: it.unmet_reason } : {}), ...(it.removed ? { removed: true } : {}) };
  }
  return {
    id: p.id, name: p.name, createdAt: p.created_at, updatedAt: p.updated_at, householdSize: p.household_size, seed: Number(p.seed),
    saved: p.saved, days: [...byDate.entries()].map(([date, meals]) => ({ date, meals })),
  };
}

export async function pullRemote(userId: string): Promise<RemoteSnapshot> {
  const db = supabase!;
  const [prof, hp, fav, plans, lists, np, prices, pantry, notes] = await Promise.all([
    db.from('profiles').select('country, language').eq('id', userId).single(),
    db.from('household_preferences').select('*').eq('user_id', userId).maybeSingle(),
    db.from('favorites').select('recipe_id').eq('user_id', userId),
    db.from('meal_plans').select('*').eq('user_id', userId).or('is_current.eq.true,saved.eq.true').order('updated_at', { ascending: false }),
    db.from('shopping_lists').select('*').eq('user_id', userId).order('updated_at', { ascending: false }).limit(1),
    db.from('notification_preferences').select('*').eq('user_id', userId).maybeSingle(),
    db.from('user_prices').select('*').eq('user_id', userId),
    db.from('pantry_items').select('*').eq('user_id', userId),
    db.from('recipe_notes').select('*').eq('user_id', userId),
  ]);
  const planRows: Row[] = plans.data ?? [];
  const items: Row[] = planRows.length
    ? (await db.from('meal_plan_items').select('*').in('plan_id', planRows.map((p) => p.id))).data ?? []
    : [];
  const listRow: Row | undefined = lists.data?.[0];
  const listItems: Row[] = listRow ? (await db.from('shopping_list_items').select('*').eq('list_id', listRow.id).order('position')).data ?? [] : [];

  const h = hp.data;
  const prefs: HouseholdPreferences | null = h
    ? {
        country: prof.data?.country ?? 'ML', language: prof.data?.language ?? 'fr', householdSize: h.household_size, cuisines: h.cuisines,
        weeklyBudget: h.weekly_budget === null ? null : Number(h.weekly_budget), maxMinutes: h.max_minutes, avoidIngredients: h.avoid_ingredients,
        diets: h.diets, onboarded: h.onboarded,
        adults: h.adults ?? null, children: h.children ?? null,
        mealSlots: (h.meal_slots?.length ? h.meal_slots : ['breakfast', 'lunch', 'dinner']) as MealSlot[],
        planDays: ([1, 7, 30].includes(h.plan_days) ? h.plan_days : 7) as 1 | 7 | 30,
        skill: (h.skill_level ?? null) as SkillLevel | null,
        equipment: (h.equipment ?? null) as EquipmentId[] | null,
        allergies: (h.allergies ?? []) as Allergen[],
        currency: (h.currency ?? null) as CurrencyCode | null,
      }
    : null;
  const current = planRows.find((p) => p.is_current);
  return {
    prefs,
    favorites: (fav.data ?? []).map((f: Row) => f.recipe_id),
    currentPlan: current ? rowsToPlan(current, items) : null,
    savedPlans: planRows.filter((p) => p.saved).map((p) => rowsToPlan(p, items)),
    shoppingList: listRow
      ? {
          id: listRow.id, planId: listRow.plan_id, updatedAt: listRow.updated_at, removedKeys: listRow.removed_keys,
          items: listItems.map((i) => ({
            id: i.id, key: i.merge_key ?? undefined, ingredientId: i.ingredient_id ?? undefined, label: i.label, category: i.category,
            quantity: i.quantity === null ? null : Number(i.quantity), unit: i.unit as Unit | null, checked: i.checked, manual: i.manual, edited: i.edited,
            ...(i.paid_amount !== null && i.paid_amount !== undefined ? { paidAmount: Number(i.paid_amount) } : {}),
          })),
        }
      : null,
    notifications: np.data
      ? { consentGivenAt: np.data.consent_given_at, channels: np.data.channels, topics: np.data.topics }
      : null,
    prices: Object.fromEntries((prices.data ?? []).map((p: Row) => [p.ingredient_id, { per: p.per, amount: Number(p.amount), currency: p.currency, updatedAt: p.updated_at }])),
    pantry: (pantry.data ?? []).map((p: Row) => ({
      ingredientId: p.ingredient_id,
      ...(p.quantity !== null ? { quantity: Number(p.quantity) } : {}),
      ...(p.unit ? { unit: p.unit as Unit } : {}),
      ...(p.expires_on ? { expiresOn: p.expires_on } : {}),
      ...(p.always ? { always: true } : {}),
    })),
    notes: Object.fromEntries((notes.data ?? []).map((n: Row) => [n.recipe_id, { rating: n.rating ?? null, note: n.note ?? '', updatedAt: n.updated_at }])),
  };
}

function check(res: { error: { message: string } | null }) {
  if (res.error) throw new Error(res.error.message);
}

export async function pushPrefs(userId: string, p: HouseholdPreferences) {
  const db = supabase!;
  check(await db.from('profiles').update({ country: p.country, language: p.language, updated_at: new Date().toISOString() }).eq('id', userId));
  check(await db.from('household_preferences').upsert({
    user_id: userId, household_size: p.householdSize, cuisines: p.cuisines, weekly_budget: p.weeklyBudget, max_minutes: p.maxMinutes,
    avoid_ingredients: p.avoidIngredients, diets: p.diets, onboarded: p.onboarded,
    adults: p.adults, children: p.children, meal_slots: p.mealSlots, plan_days: p.planDays, skill_level: p.skill,
    equipment: p.equipment, allergies: p.allergies, currency: p.currency, updated_at: new Date().toISOString(),
  }));
}

export async function pushFavorites(userId: string, favorites: string[]) {
  const db = supabase!;
  const { data } = await db.from('favorites').select('recipe_id').eq('user_id', userId);
  const remote = new Set((data ?? []).map((f: Row) => f.recipe_id as string));
  const toAdd = favorites.filter((f) => !remote.has(f));
  const toRemove = [...remote].filter((f) => !favorites.includes(f));
  if (toAdd.length) check(await db.from('favorites').insert(toAdd.map((recipe_id) => ({ user_id: userId, recipe_id }))));
  if (toRemove.length) check(await db.from('favorites').delete().eq('user_id', userId).in('recipe_id', toRemove));
}

/** Enregistre un menu (en-tête + repas). Les identifiants non-UUID sont remplacés. */
export async function pushPlan(userId: string, plan: MealPlan, isCurrent: boolean): Promise<MealPlan> {
  const db = supabase!;
  const p = isUuid(plan.id) ? plan : { ...plan, id: uid() };
  if (isCurrent) check(await db.from('meal_plans').update({ is_current: false }).eq('user_id', userId).neq('id', p.id));
  check(await db.from('meal_plans').upsert({
    id: p.id, user_id: userId, name: p.name.slice(0, 120), start_date: p.days[0]?.date, days: p.days.length, household_size: p.householdSize,
    seed: p.seed, saved: p.saved, is_current: isCurrent, updated_at: new Date().toISOString(),
  }));
  check(await db.from('meal_plan_items').delete().eq('plan_id', p.id));
  const rows = p.days.flatMap((d) =>
    (Object.entries(d.meals) as [MealSlot, MealPlan['days'][number]['meals'][MealSlot]][]).map(([slot, m]) => ({
      plan_id: p.id, date: d.date, slot, recipe_id: m.recipeId, locked: m.locked, unmet_reason: m.unmetReason?.slice(0, 500) ?? null,
      removed: Boolean(m.removed),
    })),
  );
  if (rows.length) check(await db.from('meal_plan_items').insert(rows));
  return p;
}

export async function deleteRemotePlan(planId: string) {
  if (!isUuid(planId)) return;
  check(await supabase!.from('meal_plans').delete().eq('id', planId));
}

export async function pushShoppingList(userId: string, list: ShoppingList): Promise<ShoppingList> {
  const db = supabase!;
  const l = isUuid(list.id) ? list : { ...list, id: uid() };
  check(await db.from('shopping_lists').upsert({
    id: l.id, user_id: userId, plan_id: l.planId && isUuid(l.planId) ? l.planId : null, removed_keys: l.removedKeys ?? [], updated_at: new Date().toISOString(),
  }));
  check(await db.from('shopping_list_items').delete().eq('list_id', l.id));
  if (l.items.length) {
    check(await db.from('shopping_list_items').insert(l.items.map((i, position) => ({
      list_id: l.id, position, merge_key: i.key ?? null, ingredient_id: i.ingredientId ?? null, label: i.label.slice(0, 120), category: i.category,
      quantity: i.quantity, unit: i.unit, checked: i.checked, manual: i.manual, edited: Boolean(i.edited),
      paid_amount: typeof i.paidAmount === 'number' ? i.paidAmount : null,
    }))));
  }
  return l;
}

export async function pushNotifications(userId: string, n: NotificationPreferences) {
  check(await supabase!.from('notification_preferences').upsert({
    user_id: userId, consent_given_at: n.consentGivenAt, channels: n.channels, topics: n.topics, updated_at: new Date().toISOString(),
  }));
}

export async function logConsent(userId: string, kind: 'terms' | 'privacy' | 'marketing' | 'notifications', granted: boolean) {
  await supabase!.from('consent_events').insert({ user_id: userId, kind, granted });
}

export async function pushPrices(userId: string, prices: PriceBook) {
  const db = supabase!;
  const entries = Object.entries(prices);
  check(await db.from('user_prices').delete().eq('user_id', userId));
  if (entries.length) {
    check(await db.from('user_prices').insert(entries.map(([ingredient_id, p]) => ({
      user_id: userId, ingredient_id, currency: p.currency, per: p.per, amount: p.amount, updated_at: p.updatedAt || new Date().toISOString(),
    }))));
  }
}

export async function pushPantry(userId: string, pantry: PantryItem[]) {
  const db = supabase!;
  check(await db.from('pantry_items').delete().eq('user_id', userId));
  if (pantry.length) {
    check(await db.from('pantry_items').insert(pantry.map((p) => ({
      user_id: userId, ingredient_id: p.ingredientId, quantity: p.quantity ?? null, unit: p.unit ?? null,
      expires_on: p.expiresOn ?? null, always: Boolean(p.always), updated_at: new Date().toISOString(),
    }))));
  }
}

export async function pushNotes(userId: string, notes: Record<string, RecipeNote>) {
  const db = supabase!;
  const entries = Object.entries(notes);
  check(await db.from('recipe_notes').delete().eq('user_id', userId));
  if (entries.length) {
    check(await db.from('recipe_notes').insert(entries.map(([recipe_id, n]) => ({
      user_id: userId, recipe_id, rating: n.rating, note: n.note.slice(0, 1000), updated_at: n.updatedAt || new Date().toISOString(),
    }))));
  }
}
