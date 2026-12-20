import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useApp, useContent } from '../state/AppProvider';
import { searchRecipes, type RecipeFilters } from '../lib/search';
import { CUISINES, CATEGORY_LABEL, DIET_LABEL, SLOTS, SLOT_LABEL } from '../data/reference';
import { RecipeCard } from '../components/RecipeCard';
import { Chip, EmptyState, Input, Notice, PageHeader } from '../components/ui';
import type { CuisineId, Diet, Difficulty, MealSlot, RecipeCategory } from '../lib/types';
import { useSeo } from '../lib/seo';

export default function Recipes({ favoritesOnly = false }: { favoritesOnly?: boolean }) {
  useSeo(favoritesOnly
    ? { title: 'Mes favoris', description: 'Les recettes que vous avez gardées.', noindex: true }
    : { title: 'Recettes africaines et européennes', description: 'Recettes du Mali, du Sénégal, de Côte d’Ivoire, d’Afrique centrale, du Maghreb et d’Europe, avec quantités ajustées à votre foyer.' });
  const { published } = useContent();
  const { favorites, has } = useApp();
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const q = params.get('q') ?? '';
  const [f, setF] = useState<RecipeFilters>(() => {
    const c = params.get('cuisine') as CuisineId | null;
    return { cuisines: c && CUISINES.some((x) => x.id === c) ? [c] : [], categories: [], diets: [], slot: null, maxMinutes: null, difficulty: null };
  });

  const list = useMemo(() => searchRecipes(published, { ...f, query: q, favoritesOnly, favorites }), [published, f, q, favoritesOnly, favorites]);
  const activeCount = (f.cuisines?.length ?? 0) + (f.categories?.length ?? 0) + (f.diets?.length ?? 0) + (f.slot ? 1 : 0) + (f.maxMinutes ? 1 : 0) + (f.difficulty ? 1 : 0);
  const toggle = <T,>(arr: T[] | undefined, v: T) => (arr?.includes(v) ? arr.filter((x) => x !== v) : [...(arr ?? []), v]);

  return (
    <div>
      <PageHeader
        eyebrow={favoritesOnly ? 'Ma sélection' : 'Catalogue'}
        title={favoritesOnly ? 'Mes favoris' : 'Recettes'}
        subtitle={favoritesOnly ? 'Les recettes que vous avez mises de côté.' : `${published.length} recettes d’Afrique et d’Europe.`}
      />
      {!favoritesOnly && (
        <Notice className="mb-5">
          Recettes de démonstration : quantités, durées et allergènes sont en cours de validation éditoriale. Les photos sont des images d’illustration générées.
          {!has('full_catalog') && ' Avec l’offre gratuite, une sélection de recettes est accessible en intégralité.'}
        </Notice>
      )}

      <div className="material sticky top-[calc(64px+env(safe-area-inset-top,0px))] z-20 -mx-4 mb-6 px-4 pb-3 pt-2 sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-10 lg:px-10">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden />
            <Input
              type="search"
              value={q}
              onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
              placeholder="Un plat, un pays, un ingrédient"
              enterKeyHint="search"
              className="pl-10"
              aria-label="Rechercher une recette"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            aria-expanded={showFilters}
            className={`press relative inline-flex shrink-0 items-center gap-2 rounded-full px-4 font-semibold ${showFilters ? 'bg-olive-800 text-cream' : 'bg-sand text-ink hover:bg-sand-300'}`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Filtres</span><span className="sr-only sm:hidden">Filtres</span>
            {activeCount > 0 && <span className="tnum grid h-5 min-w-5 place-items-center rounded-full bg-terra-500 px-1 text-xs font-bold text-ink">{activeCount}</span>}
          </button>
        </div>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
          {CUISINES.map((c) => (
            <Chip key={c.id} active={f.cuisines?.includes(c.id)} onClick={() => setF({ ...f, cuisines: toggle<CuisineId>(f.cuisines, c.id) })}>
              {c.label}
            </Chip>
          ))}
        </div>
      </div>

      {showFilters && (
        <div className="mb-6 space-y-5 rounded-panel bg-sand p-5">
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
            <button type="button" className="press inline-flex items-center gap-1 rounded-full bg-cream px-3 py-2 text-sm font-semibold text-terra-700" onClick={() => setF({ cuisines: [], categories: [], diets: [], slot: null, maxMinutes: null, difficulty: null })}>
              <X className="h-4 w-4" /> Effacer les filtres
            </button>
          )}
        </div>
      )}

      <p className="tnum mb-4 text-sm text-ink-500" aria-live="polite">{list.length} recette{list.length > 1 ? 's' : ''}</p>
      {list.length ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 md:grid-cols-3 xl:grid-cols-4">
          {list.map((r) => <RecipeCard key={r.id} recipe={r} />)}
        </div>
      ) : (
        <EmptyState icon={<Search className="h-5 w-5" />} title={favoritesOnly && !favorites.length ? 'Aucun favori pour l’instant' : 'Aucune recette ne correspond'}>
          {favoritesOnly && !favorites.length ? 'Touchez le cœur sur une recette pour l’ajouter.' : 'Essayez d’autres mots ou retirez des filtres.'}
        </EmptyState>
      )}
    </div>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-ink-700">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
