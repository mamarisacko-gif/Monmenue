import type { CurrencyCode, MealPlan, PantryItem, Recipe, ShelfCategory, ShoppingItem, ShoppingList, Unit } from './types';
import { INGREDIENT_MAP } from '../data/ingredients';
import { SHELF_LABEL, SHELF_ORDER } from '../data/reference';
import { toBase, toShoppingQuantity, UNIT_INFO, type Dimension } from './units';
import { ingredientCost, type PriceBook } from './prices';
import type { IngredientMap } from './recipeUtils';
import { uid } from './util';

/** Ingrédients jamais ajoutés à la liste de courses. */
const NEVER_SHOP = new Set(['eau']);

interface Acc {
  ingredientId: string;
  dim: Dimension;
  base: number;
  spoonsOnly: boolean;
  recipes: Set<string>;
}

export interface BuildOptions {
  householdSize: number;
  /** Ingrédients facultatifs à inclure. Par défaut : non. */
  includeOptional?: boolean;
  /** Ingrédients exclus (préférences, ingrédients à éviter). */
  exclude?: string[];
  ingredients?: IngredientMap;
}

/**
 * Agrège les ingrédients de toutes les recettes d'un menu :
 * 1. mise à l'échelle selon la taille du foyer (quantité × foyer / portions de la recette) ;
 * 2. conversion vers une unité de base (g, ml, pièce…) ;
 * 3. fusion des lignes d'un même ingrédient lorsque les unités sont compatibles
 *    (ex. 500 g + 1 kg = 1,5 kg ; 2 c. à soupe + 100 ml = 130 ml) ;
 * 4. arrondi « à l'achat » vers le haut.
 * Des unités incompatibles (ex. 2 pièces et 300 g) restent sur deux lignes distinctes.
 */
export function aggregateIngredients(plan: MealPlan, recipesById: Map<string, Recipe>, opts: BuildOptions): ShoppingItem[] {
  const map = opts.ingredients ?? INGREDIENT_MAP;
  const acc = new Map<string, Acc>();
  for (const day of plan.days) {
    for (const item of Object.values(day.meals)) {
      if (!item.recipeId) continue;
      const r = recipesById.get(item.recipeId);
      if (!r) continue;
      const factor = opts.householdSize / r.servings;
      for (const ri of r.ingredients) {
        if (NEVER_SHOP.has(ri.ingredientId)) continue;
        if (ri.optional && !opts.includeOptional) continue;
        if (opts.exclude?.includes(ri.ingredientId)) continue;
        const { dim, value } = toBase(ri.quantity * factor, ri.unit);
        const key = `${ri.ingredientId}|${dim}`;
        const a = acc.get(key) ?? { ingredientId: ri.ingredientId, dim, base: 0, spoonsOnly: true, recipes: new Set<string>() };
        a.base += value;
        if (dim === 'volume' && ri.unit !== 'cas' && ri.unit !== 'cac') a.spoonsOnly = false;
        a.recipes.add(r.id);
        acc.set(key, a);
      }
    }
  }
  const items: ShoppingItem[] = [];
  for (const [key, a] of acc) {
    const ing = map[a.ingredientId];
    const { quantity, unit } = toShoppingQuantity(a.dim, a.base, a.spoonsOnly);
    items.push({
      id: uid('item'),
      key,
      ingredientId: a.ingredientId,
      label: ing?.name ?? a.ingredientId,
      category: ing?.category ?? 'autres',
      quantity,
      unit,
      checked: false,
      manual: false,
    });
  }
  return sortItems(items);
}

export function sortItems(items: ShoppingItem[]): ShoppingItem[] {
  return [...items].sort(
    (a, b) => SHELF_ORDER.indexOf(a.category) - SHELF_ORDER.indexOf(b.category) || a.label.localeCompare(b.label, 'fr'),
  );
}

/**
 * Régénère la liste depuis un menu en conservant le travail de l'utilisateur :
 * articles ajoutés à la main, quantités modifiées et cases déjà cochées.
 */
export function mergeRegenerated(previous: ShoppingList | null, generated: ShoppingItem[], planId: string | null): ShoppingList {
  const prevByKey = new Map((previous?.items ?? []).filter((i) => i.key).map((i) => [i.key!, i]));
  const removedKeys = new Set(previous?.removedKeys ?? []);
  const items: ShoppingItem[] = generated
    .filter((g) => !removedKeys.has(g.key!))
    .map((g) => {
      const prev = prevByKey.get(g.key!);
      if (!prev) return g;
      return {
        ...g,
        id: prev.id,
        checked: prev.checked,
        ...(prev.paidAmount != null ? { paidAmount: prev.paidAmount } : {}),
        ...(prev.edited ? { quantity: prev.quantity, unit: prev.unit, edited: true } : {}),
      };
    });
  const manual = (previous?.items ?? []).filter((i) => i.manual);
  return {
    id: previous?.id ?? uid(),
    planId,
    updatedAt: new Date().toISOString(),
    items: sortItems([...items, ...manual]),
    removedKeys: [...removedKeys],
  };
}

export function groupByShelf(items: ShoppingItem[]): { category: ShelfCategory; items: ShoppingItem[] }[] {
  return SHELF_ORDER.map((category) => ({ category, items: items.filter((i) => i.category === category) })).filter((g) => g.items.length);
}

export interface ListBudget {
  total: number;
  priced: number;
  unpriced: number;
  remainingToBuy: number;
}

/** Estimation à partir des prix saisis uniquement. Les articles sans prix sont comptés à part. */
export function estimateList(items: ShoppingItem[], prices: PriceBook, currency: CurrencyCode): ListBudget {
  let total = 0;
  let remaining = 0;
  let priced = 0;
  let unpriced = 0;
  for (const it of items) {
    if (!it.ingredientId || it.quantity === null || !it.unit) {
      if (it.unit !== 'qs') unpriced++;
      continue;
    }
    const c = ingredientCost(it.ingredientId, it.quantity, it.unit as Unit, prices, currency);
    if (c === null) unpriced++;
    else if (!prices[it.ingredientId]) continue; // quantité « selon le goût » ou pincée : sans coût, sans prix saisi
    else {
      priced++;
      total += c;
      if (!it.checked) remaining += c;
    }
  }
  return { total, priced, unpriced, remainingToBuy: remaining };
}

export function listToText(items: ShoppingItem[], title = 'Liste de courses MonMenu'): string {
  const lines = [title, ''];
  for (const g of groupByShelf(items)) {
    lines.push(`— ${shelfName(g.category)} —`);
    for (const i of g.items) {
      const qty = i.quantity !== null && i.unit && i.unit !== 'qs' ? ` : ${formatQty(i.quantity, i.unit as Unit)}` : '';
      lines.push(`${i.checked ? '☑' : '☐'} ${i.label}${qty}`);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

function formatQty(q: number, u: Unit): string {
  const n = Number.isInteger(q) ? String(q) : q.toFixed(2).replace(/0+$/, '').replace('.', ',');
  const info = UNIT_INFO[u];
  if (u === 'piece') return n;
  return `${n} ${q > 1 && info.plural ? info.plural : info.label}`;
}

function shelfName(c: ShelfCategory): string {
  return SHELF_LABEL[c] ?? SHELF_LABEL.autres;
}

/** Rayon valide pour un article (les anciennes listes utilisaient d'autres catégories). */
export function normalizeCategory(item: Pick<ShoppingItem, 'category' | 'ingredientId'>, map: IngredientMap = INGREDIENT_MAP): ShelfCategory {
  if (SHELF_ORDER.includes(item.category)) return item.category;
  const fromIngredient = item.ingredientId ? map[item.ingredientId]?.category : undefined;
  return fromIngredient && SHELF_ORDER.includes(fromIngredient) ? fromIngredient : 'autres';
}

/** Articles de la liste (non cochés) dont l'ingrédient est déjà à la maison. */
export function itemsAlreadyAtHome(items: ShoppingItem[], pantry: PantryItem[]): ShoppingItem[] {
  const home = new Set(pantry.map((p) => p.ingredientId));
  return items.filter((i) => !i.checked && i.ingredientId && home.has(i.ingredientId));
}

/** Total des prix réellement payés, saisis article par article. */
export function paidTotal(items: ShoppingItem[]): { total: number; count: number } {
  let total = 0;
  let count = 0;
  for (const i of items) {
    if (typeof i.paidAmount === 'number' && Number.isFinite(i.paidAmount) && i.paidAmount >= 0) {
      total += i.paidAmount;
      count++;
    }
  }
  return { total, count };
}
