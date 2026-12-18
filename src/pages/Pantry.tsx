import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Refrigerator, ShoppingBasket, X } from 'lucide-react';
import { useApp, useContent, useToast } from '../state/AppProvider';
import { INGREDIENTS, INGREDIENT_MAP } from '../data/ingredients';
import { SHELF_LABEL, SHELF_ORDER } from '../data/reference';
import { matchPantry } from '../lib/pantry';
import { normalize, formatMinutes, uid } from '../lib/util';
import { totalMinutes } from '../lib/recipeUtils';
import { Button, Chip, EmptyState, Input, PageHeader, Toggle } from '../components/ui';
import { RecipeVisual } from '../components/RecipeVisual';

export default function Pantry() {
  const app = useApp();
  const toast = useToast();
  const { published } = useContent();
  const [q, setQ] = useState('');
  const [staples, setStaples] = useState(true);
  const selected = app.pantry;
  const setSelected = (v: string[]) => app.update({ pantry: v });

  const candidates = useMemo(() => {
    const n = normalize(q);
    return INGREDIENTS.filter((i) => !(staples && i.staple) && (!n || normalize(i.name).includes(n)));
  }, [q, staples]);

  const results = useMemo(
    () => matchPantry(published.filter((r) => app.accessibleIds.has(r.id)), selected, { assumeStaples: staples }).slice(0, 30),
    [published, app.accessibleIds, selected, staples],
  );

  const addMissing = (ids: string[], recipeName: string) => {
    const list = app.shoppingList ?? { id: uid(), planId: null, updatedAt: new Date().toISOString(), items: [] };
    const existing = new Set(list.items.map((i) => i.ingredientId));
    const add = ids.filter((id) => !existing.has(id)).map((id) => ({
      id: uid('item'), ingredientId: id, label: INGREDIENT_MAP[id]?.name ?? id, category: INGREDIENT_MAP[id]?.category ?? 'condiments',
      quantity: null, unit: null, checked: false, manual: true,
    }));
    app.update({ shoppingList: { ...list, items: [...list.items, ...add], updatedAt: new Date().toISOString() } });
    toast(add.length ? `${add.length} ingrédient(s) ajouté(s) à la liste pour « ${recipeName} ».` : 'Ces ingrédients sont déjà dans votre liste.', 'success');
  };

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader eyebrow="Assistant de cuisine" title="Que puis-je préparer avec ce que j’ai ?" subtitle="Sélectionnez les ingrédients disponibles chez vous : les recettes sont classées selon le nombre d’ingrédients que vous possédez déjà." />
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <section className="space-y-4 lg:sticky lg:top-6 lg:self-start" aria-label="Mes ingrédients">
          <div className="rounded-3xl bg-white p-5 shadow-card">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-ink-300" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un ingrédient" className="pl-10" aria-label="Rechercher un ingrédient" />
            </div>
            <label className="mt-4 flex items-center justify-between gap-3 text-sm">
              <span>J’ai les produits de base (sel, poivre, huile, sucre, eau)</span>
              <Toggle checked={staples} onChange={setStaples} label="Produits de base disponibles" />
            </label>
            {selected.length > 0 && (
              <div className="mt-4 border-t border-ink/[.06] pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-bold">Mes ingrédients ({selected.length})</p>
                  <button type="button" className="text-xs font-semibold text-terra-600" onClick={() => setSelected([])}>Tout effacer</button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selected.map((id) => (
                    <span key={id} className="inline-flex items-center gap-1 rounded-full bg-olive-500 py-1 pl-3 pr-1 text-sm font-medium text-white">
                      {INGREDIENT_MAP[id]?.name ?? id}
                      <button type="button" onClick={() => setSelected(selected.filter((x) => x !== id))} className="rounded-full p-0.5 hover:bg-white/20" aria-label={`Retirer ${INGREDIENT_MAP[id]?.name}`}>
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="max-h-[52vh] space-y-4 overflow-y-auto rounded-3xl bg-white p-5 shadow-card">
            {SHELF_ORDER.map((shelf) => {
              const items = candidates.filter((i) => i.category === shelf);
              if (!items.length) return null;
              return (
                <div key={shelf}>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-500">{SHELF_LABEL[shelf]}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((i) => (
                      <Chip key={i.id} active={selected.includes(i.id)} onClick={() => setSelected(selected.includes(i.id) ? selected.filter((x) => x !== i.id) : [...selected, i.id])} className="h-8 text-[13px]">
                        {i.name}
                      </Chip>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section aria-label="Recettes possibles" aria-live="polite">
          {!selected.length ? (
            <EmptyState icon={<Refrigerator className="h-6 w-6" />} title="Commencez par cocher vos ingrédients">
              Par exemple : œufs, tomate, oignon, riz… Fonctionne sans connexion, directement sur votre appareil.
            </EmptyState>
          ) : !results.length ? (
            <EmptyState title="Aucune recette n’utilise ces ingrédients">Ajoutez d’autres ingrédients pour élargir la recherche.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {results.map(({ recipe, have, missing, coverage }) => (
                <li key={recipe.id} className="flex gap-4 rounded-3xl bg-white p-3 shadow-card sm:p-4">
                  <Link to={`/app/recettes/${recipe.id}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl sm:h-28 sm:w-28">
                    <RecipeVisual recipe={recipe} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/app/recettes/${recipe.id}`} className="font-bold leading-snug hover:underline">{recipe.name}</Link>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${missing.length === 0 ? 'bg-olive-500 text-white' : 'bg-olive-50 text-olive-700'}`}>
                        {missing.length === 0 ? 'Tout est là' : `${have.length}/${have.length + missing.length}`}
                      </span>
                    </div>
                    <p className="text-xs text-ink-500">{recipe.country} · {formatMinutes(totalMinutes(recipe))}</p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/[.06]">
                      <div className="h-full rounded-full bg-olive-500" style={{ width: `${Math.round(coverage * 100)}%` }} />
                    </div>
                    {missing.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <p className="text-sm text-ink-700">
                          <span className="font-semibold text-terra-600">Manque : </span>
                          {missing.map((m) => INGREDIENT_MAP[m]?.name ?? m).join(', ')}
                        </p>
                        <Button variant="ghost" size="sm" className="-ml-2 h-8 text-olive-700" onClick={() => addMissing(missing, recipe.name)}>
                          <ShoppingBasket className="h-4 w-4" /> Ajouter aux courses
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
