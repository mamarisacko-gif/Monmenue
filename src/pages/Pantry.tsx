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
import { useSeo } from '../lib/seo';

export default function Pantry() {
  useSeo({ title: 'Mon frigo', description: 'Indiquez ce que vous avez déjà pour trouver des recettes qui l’utilisent.', noindex: true });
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
    toast(add.length ? `${add.length} ingrédient${add.length > 1 ? 's' : ''} ajouté${add.length > 1 ? 's' : ''} aux courses pour « ${recipeName} ».` : 'Ces ingrédients sont déjà dans vos courses.', 'success');
  };

  return (
    <div>
      <PageHeader title="Avec ce que j’ai" subtitle="Touchez les ingrédients que vous avez chez vous. Les recettes qui en utilisent le plus apparaissent en premier." />
      <div className="grid gap-8 lg:grid-cols-[380px_1fr]">
        <section className="space-y-4 lg:sticky lg:top-6 lg:self-start" aria-label="Mes ingrédients">
          <div className="rounded-panel bg-sand p-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden />
              <Input type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un ingrédient" className="pl-10" aria-label="Rechercher un ingrédient" />
            </div>
            <label className="mt-4 flex items-center justify-between gap-3 text-sm">
              <span>J’ai sel, poivre, huile, sucre et eau</span>
              <Toggle checked={staples} onChange={setStaples} label="Produits de base disponibles" />
            </label>
            {selected.length > 0 && (
              <div className="mt-4 border-t border-ink/10 pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="tnum text-sm font-bold">Cochés : {selected.length}</p>
                  <button type="button" className="press -mr-2 h-11 rounded-full px-3 text-sm font-semibold text-terra-700" onClick={() => setSelected([])}>Tout décocher</button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selected.map((id) => (
                    <span key={id} className="inline-flex max-w-full items-center gap-0.5 rounded-full bg-olive-800 py-0.5 pl-3 pr-0.5 text-sm font-medium text-cream">
                      {INGREDIENT_MAP[id]?.name ?? id}
                      <button type="button" onClick={() => setSelected(selected.filter((x) => x !== id))} className="press grid h-9 w-9 place-items-center rounded-full hover:bg-white/15" aria-label={`Décocher ${INGREDIENT_MAP[id]?.name ?? id}`}>
                        <X className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="space-y-5 rounded-panel bg-white p-5 lg:max-h-[52vh] lg:overflow-y-auto lg:overscroll-contain">
            {SHELF_ORDER.map((shelf) => {
              const items = candidates.filter((i) => i.category === shelf);
              if (!items.length) return null;
              return (
                <div key={shelf}>
                  <p className="mb-2 text-sm font-semibold text-ink-700">{SHELF_LABEL[shelf]}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((i) => (
                      <Chip key={i.id} active={selected.includes(i.id)} onClick={() => setSelected(selected.includes(i.id) ? selected.filter((x) => x !== i.id) : [...selected, i.id])} >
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
            <EmptyState icon={<Refrigerator className="h-6 w-6" />} title="Cochez ce que vous avez">
              Par exemple des œufs, une tomate, un oignon et du riz. Les recettes possibles s’affichent ici, même sans connexion.
            </EmptyState>
          ) : !results.length ? (
            <EmptyState title="Aucune recette avec ces ingrédients">Aucune recette accessible du catalogue n’utilise ces ingrédients. Cochez-en d’autres pour élargir la recherche.</EmptyState>
          ) : (
            <ul className="divide-y divide-ink/[.08]">
              {results.map(({ recipe, have, missing, coverage }) => (
                <li key={recipe.id} className="flex gap-4 py-4 first:pt-0">
                  <Link to={`/app/recettes/${recipe.id}`} tabIndex={-1} aria-hidden className="press h-24 w-24 shrink-0 overflow-hidden rounded-panel bg-sand sm:h-28 sm:w-28">
                    <RecipeVisual recipe={recipe} alt="" sizes="112px" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/app/recettes/${recipe.id}`} className="min-w-0 font-bold leading-snug [overflow-wrap:anywhere] hover:underline">{recipe.name}</Link>
                      <span className={`tnum shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${missing.length === 0 ? 'bg-olive-800 text-cream' : 'bg-sand text-olive-800'}`}>
                        {missing.length === 0 ? 'Tout est là' : `${have.length} sur ${have.length + missing.length}`}
                      </span>
                    </div>
                    <p className="tnum mt-0.5 text-[13px] text-ink-500">{recipe.country}, {formatMinutes(totalMinutes(recipe))}</p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand" aria-hidden>
                      <div className="h-full origin-left rounded-full bg-olive-500" style={{ transform: `scaleX(${coverage})` }} />
                    </div>
                    {missing.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <p className="text-sm text-ink-700">
                          <span className="font-semibold text-terra-700">Il manque : </span>
                          {missing.map((m) => INGREDIENT_MAP[m]?.name ?? m).join(', ')}
                        </p>
                        <Button variant="ghost" size="sm" className="-ml-3 text-olive-700" onClick={() => addMissing(missing, recipe.name)}>
                          <ShoppingBasket className="h-4 w-4" aria-hidden /> Ajouter aux courses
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
