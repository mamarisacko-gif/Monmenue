import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useApp, useContent } from '../state/AppProvider';
import { searchRecipes, type RecipeFilters } from '../lib/search';
import { CUISINES, CATEGORY_LABEL, DIET_LABEL, SLOTS, SLOT_LABEL } from '../data/reference';
import { RecipeCard } from '../components/RecipeCard';
import { Chip, EmptyState, Input, Notice, PageHeader } from '../components/ui';
import type { CuisineId, Diet, Difficulty, MealSlot, RecipeCategory } from '../lib/types';

export default function Recipes({ favoritesOnly = false }: { favoritesOnly?: boolean }) {
  const { published } = useContent();
  const { favorites, has } = useApp();
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const q = params.get('q') ?? '';
  const [f, setF] = useState<RecipeFilters>({ cuisines: [], categories: [], diets: [], slot: null, maxMinutes: null, difficulty: null });

  const list = useMemo(() => searchRecipes(published, { ...f, query: q, favoritesOnly, favorites }), [published, f, q, favoritesOnly, favorites]);
  const activeCount = (f.cuisines?.length ?? 0) + (f.categories?.length ?? 0) + (f.diets?.length ?? 0) + (f.slot ? 1 : 0) + (f.maxMinutes ? 1 : 0) + (f.difficulty ? 1 : 0);
  const toggle = <T,>(arr: T[] | undefined, v: T) => (arr?.includes(v) ? arr.filter((x) => x !== v) : [...(arr ?? []), v]);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow={favoritesOnly ? 'Ma sélection' : 'Catalogue'}
        title={favoritesOnly ? 'Mes favoris' : 'Recettes'}
        subtitle={favoritesOnly ? 'Les recettes que vous avez mises de côté.' : `${published.length} recettes d’Afrique et d’Europe.`}
      />
      {!favoritesOnly && (
        <Notice className="mb-5">
          Catalogue de démonstration : les recettes, quantités, durées et allergènes sont en cours de validation éditoriale.
          {!has('full_catalog') && ' Avec l’offre gratuite, une sélection de recettes est accessible en intégralité.'}
        </Notice>
      )}

      <div className="sticky top-[57px] z-20 -mx-4 mb-5 bg-cream/90 px-4 py-2 backdrop-blur-md lg:top-0">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-ink-300" />
            <Input
              type="search"
              value={q}
              onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
              placeholder="Plat, pays, ingrédient…"
              className="pl-10"
              aria-label="Rechercher une recette"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            aria-expanded={showFilters}
            className={`relative inline-flex items-center gap-2 rounded-2xl px-4 font-semibold ring-1 ${showFilters ? 'bg-olive-500 text-white ring-olive-500' : 'bg-white ring-ink/10'}`}
          >
            <SlidersHorizontal className="h-4 w-4" /> <span className="hidden sm:inline">Filtres</span>
            {activeCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-terra-500 px-1 text-xs text-white">{activeCount}</span>}
          </button>
        </div>
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {CUISINES.map((c) => (
            <Chip key={c.id} active={f.cuisines?.includes(c.id)} onClick={() => setF({ ...f, cuisines: toggle<CuisineId>(f.cuisines, c.id) })}>
              {c.label}
            </Chip>
          ))}
        </div>
      </div>

      {showFilters && (
        <div className="mb-6 animate-rise space-y-4 rounded-3xl bg-white p-5 shadow-card">
          <FilterRow label="Repas">
            {SLOTS.map((s) => (
              <Chip key={s} active={f.slot === s} onClick={() => setF({ ...f, slot: f.slot === s ? null : (s as MealSlot) })}>{SLOT_LABEL[s]}</Chip>
            ))}
          </FilterRow>
          <FilterRow label="Catégorie">
            {(Object.keys(CATEGORY_LABEL) as RecipeCategory[]).map((c) => (
              <Chip key={c} active={f.categories?.includes(c)} onClick={() => setF({ ...f, categories: toggle(f.categories, c) })}>{CATEGORY_LABEL[c]}</Chip>
            ))}
          </FilterRow>
          <FilterRow label="Durée totale">
            {[20, 30, 45, 60, 90].map((m) => (
              <Chip key={m} active={f.maxMinutes === m} onClick={() => setF({ ...f, maxMinutes: f.maxMinutes === m ? null : m })}>≤ {m} min</Chip>
            ))}
          </FilterRow>
          <FilterRow label="Difficulté">
            {(['facile', 'moyen', 'avance'] as Difficulty[]).map((d) => (
              <Chip key={d} active={f.difficulty === d} onClick={() => setF({ ...f, difficulty: f.difficulty === d ? null : d })}>
                {{ facile: 'Facile', moyen: 'Intermédiaire', avance: 'Élaboré' }[d]}
              </Chip>
            ))}
          </FilterRow>
          <FilterRow label="Régime">
            {(Object.keys(DIET_LABEL) as Diet[]).map((d) => (
              <Chip key={d} active={f.diets?.includes(d)} onClick={() => setF({ ...f, diets: toggle(f.diets, d) })}>{DIET_LABEL[d]}</Chip>
            ))}
          </FilterRow>
          {activeCount > 0 && (
            <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-terra-600" onClick={() => setF({ cuisines: [], categories: [], diets: [], slot: null, maxMinutes: null, difficulty: null })}>
              <X className="h-4 w-4" /> Effacer les filtres
            </button>
          )}
        </div>
      )}

      <p className="mb-4 text-sm text-ink-500" aria-live="polite">{list.length} recette{list.length > 1 ? 's' : ''}</p>
      {list.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {list.map((r) => <RecipeCard key={r.id} recipe={r} />)}
        </div>
      ) : (
        <EmptyState title={favoritesOnly && !favorites.length ? 'Aucun favori pour le moment' : 'Aucune recette ne correspond'}>
          {favoritesOnly && !favorites.length ? 'Touchez le cœur sur une recette pour l’ajouter.' : 'Essayez d’autres mots ou retirez des filtres.'}
        </EmptyState>
      )}
    </div>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-500">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
