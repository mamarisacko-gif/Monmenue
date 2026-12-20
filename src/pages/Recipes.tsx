import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Heart, Search, SlidersHorizontal, X } from 'lucide-react';
import { useApp, useContent } from '../state/AppProvider';
import { COST_LABEL, OCCASIONS, REGIONS, searchRecipes, searchSuggestions, type RecipeFilters } from '../lib/search';
import { CUISINES, CATEGORY_LABEL, DIET_LABEL, SLOTS, SLOT_LABEL } from '../data/reference';
import { RecipeCard } from '../components/RecipeCard';
import { RecipeVisual } from '../components/RecipeVisual';
import { Masonry } from '../components/Masonry';
import { Button, ButtonLink, Chip, EmptyState, Input, Notice, PageHeader } from '../components/ui';
import { MAIN_INGREDIENTS, hasMainIngredient } from '../lib/recipeUtils';
import type { CuisineId, Diet, Difficulty, MealSlot, Recipe, RecipeCategory } from '../lib/types';
import { useSeo } from '../lib/seo';
import { GENERATED_PHOTOS } from '../data/photos';

const PAGE = 24;
const EMPTY: RecipeFilters = { cuisines: [], categories: [], diets: [], slot: null, maxMinutes: null, difficulty: null, regions: [], costLevels: [], mains: [], access: null, occasions: [] };

const CUISINE_TILE: Record<CuisineId, string> = {
  mali: 'Plats maliens', senegal: 'Recettes sénégalaises', cote_ivoire: 'Plats ivoiriens',
  afrique_centrale: 'Afrique centrale', maghreb: 'Maghreb', europe: 'Cuisine européenne',
};
const MAIN_TILES = ['poisson', 'poulet', 'plantain', 'arachide', 'riz', 'legumineuses'];
const SEARCH_IDEAS = ['Thiéboudienne', 'Attiéké', 'Mafé', 'Sauce gombo', 'Fonio', 'Alloco'];

function countActive(f: RecipeFilters) {
  return (f.cuisines?.length ?? 0) + (f.categories?.length ?? 0) + (f.diets?.length ?? 0) + (f.slot ? 1 : 0) + (f.maxMinutes ? 1 : 0)
    + (f.difficulty ? 1 : 0) + (f.regions?.length ?? 0) + (f.costLevels?.length ?? 0) + (f.mains?.length ?? 0) + (f.access ? 1 : 0) + (f.occasions?.length ?? 0);
}

/** Photo représentative d'un groupe : un plat principal avec photo, gratuit de préférence, jamais deux fois la même. */
function coverOf(list: Recipe[], used: Set<string>): Recipe | undefined {
  const withPhoto = list.filter((r) => (r.photoUrl || GENERATED_PHOTOS.has(r.id)) && !used.has(r.id));
  return withPhoto.find((r) => r.category === 'plat' && r.free) ?? withPhoto.find((r) => r.category === 'plat') ?? withPhoto[0];
}

export default function Recipes({ favoritesOnly = false }: { favoritesOnly?: boolean }) {
  useSeo(favoritesOnly
    ? { title: 'Mes favoris', description: 'Les recettes que vous avez gardées.', noindex: true }
    : { title: 'Recettes africaines et européennes', description: 'Recettes du Mali, du Sénégal, de Côte d’Ivoire, d’Afrique centrale, du Maghreb et d’Europe, avec quantités ajustées à votre foyer.' });
  const { published } = useContent();
  const { favorites, has } = useApp();
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const q = params.get('q') ?? '';
  const [f, setFState] = useState<RecipeFilters>(() => {
    const c = params.get('cuisine') as CuisineId | null;
    return { ...EMPTY, cuisines: c && CUISINES.some((x) => x.id === c) ? [c] : [] };
  });
  const setF = (next: RecipeFilters) => {
    setFState(next);
    setShown(PAGE);
  };
  const setQuery = (v: string) => {
    setParams(v ? { q: v } : {}, { replace: true });
    setShown(PAGE);
  };

  const list = useMemo(() => searchRecipes(published, { ...f, query: q, favoritesOnly, favorites }), [published, f, q, favoritesOnly, favorites]);
  const suggestions = useMemo(() => searchSuggestions(published, q), [published, q]);
  const activeCount = countActive(f);
  const toggle = <T,>(arr: T[] | undefined, v: T) => (arr?.includes(v) ? arr.filter((x) => x !== v) : [...(arr ?? []), v]);
  const browsing = !favoritesOnly && !q && activeCount === 0;

  const tiles = useMemo(() => {
    const used = new Set<string>();
    const take = (list: Recipe[]) => {
      const r = coverOf(list, used);
      if (r) used.add(r.id);
      return r;
    };
    const cuisineTiles = CUISINES.map((c) => ({ key: `c-${c.id}`, label: CUISINE_TILE[c.id], cover: take(published.filter((r) => r.cuisine === c.id)), apply: () => setF({ ...EMPTY, cuisines: [c.id] }) }));
    const mainTiles = MAIN_INGREDIENTS.filter((m) => MAIN_TILES.includes(m.id)).map((m) => ({
      key: `m-${m.id}`, label: m.label, cover: take(published.filter((r) => hasMainIngredient(r, m.id))), apply: () => setF({ ...EMPTY, mains: [m.id] }),
    }));
    return [...cuisineTiles, ...mainTiles].filter((t) => t.cover);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [published]);

  const visible = list.slice(0, shown);

  return (
    <div>
      <PageHeader
        title={favoritesOnly ? 'Mes favoris' : 'Recettes'}
        subtitle={favoritesOnly ? 'Les recettes que vous avez mises de côté.' : `${published.length} recettes d’Afrique et d’Europe.`}
      />
      {!favoritesOnly && (
        <Notice className="mb-5">
          Recettes de démonstration : quantités, durées et allergènes sont en cours de validation éditoriale. Les photos sont des images d’illustration générées.
          {!has('full_catalog') && ' Avec l’offre gratuite, au moins trois recettes complètes par cuisine sont accessibles.'}
        </Notice>
      )}

      <div className="material sticky top-[calc(64px+env(safe-area-inset-top,0px))] z-20 -mx-4 mb-6 px-4 pb-3 pt-2 sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-10 lg:px-10">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden />
            <Input
              type="search"
              value={q}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Un plat, un pays, un ingrédient"
              enterKeyHint="search"
              className="pl-10"
              aria-label="Rechercher une recette"
              aria-describedby={suggestions.length ? 'search-suggestions' : undefined}
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            aria-expanded={showFilters}
            aria-controls="recipe-filters"
            className={`press relative inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full px-4 font-semibold ${showFilters ? 'bg-olive-800 text-cream' : 'bg-sand text-ink hover:bg-sand-300'}`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Filtres</span><span className="sr-only sm:hidden">Filtres</span>
            {activeCount > 0 && <span className="tnum grid h-5 min-w-5 place-items-center rounded-full bg-terra-500 px-1 text-xs font-bold text-ink">{activeCount}</span>}
          </button>
        </div>
        {suggestions.length > 0 ? (
          <div id="search-suggestions" className="no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10" aria-label="Suggestions">
            {suggestions.map((s) =>
              s.kind === 'recipe' ? (
                <Link key={`r-${s.id}`} to={`/app/recettes/${s.id}`} className="press inline-flex min-h-11 shrink-0 items-center rounded-full bg-white px-4 text-sm font-semibold text-ink ring-1 ring-ink/10 hover:bg-sand">
                  {s.label}
                </Link>
              ) : (
                <Chip
                  key={`${s.kind}-${s.id}`}
                  onClick={() => {
                    setQuery('');
                    setF(s.kind === 'cuisine' ? { ...EMPTY, cuisines: [s.id] } : { ...EMPTY, mains: [s.id] });
                  }}
                >
                  {s.kind === 'main' ? `Avec : ${s.label.toLowerCase()}` : s.label}
                </Chip>
              ),
            )}
          </div>
        ) : (
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
            {CUISINES.map((c) => (
              <Chip key={c.id} active={f.cuisines?.includes(c.id)} onClick={() => setF({ ...f, cuisines: toggle<CuisineId>(f.cuisines, c.id) })}>
                {c.label}
              </Chip>
            ))}
          </div>
        )}
      </div>

      {showFilters && (
        <div id="recipe-filters" className="mb-6 space-y-5 rounded-panel bg-sand p-5">
          <FilterRow label="Repas">
            {SLOTS.map((s) => (
              <Chip key={s} active={f.slot === s} onClick={() => setF({ ...f, slot: f.slot === s ? null : (s as MealSlot) })}>{SLOT_LABEL[s]}</Chip>
            ))}
          </FilterRow>
          <FilterRow label="Région">
            {REGIONS.map((r) => <Chip key={r} active={f.regions?.includes(r)} onClick={() => setF({ ...f, regions: toggle(f.regions, r) })}>{r}</Chip>)}
          </FilterRow>
          <FilterRow label="Ingrédient principal">
            {MAIN_INGREDIENTS.map((m) => <Chip key={m.id} active={f.mains?.includes(m.id)} onClick={() => setF({ ...f, mains: toggle(f.mains, m.id) })}>{m.label}</Chip>)}
          </FilterRow>
          <FilterRow label="Occasion">
            {OCCASIONS.map((o) => <Chip key={o.id} active={f.occasions?.includes(o.id)} onClick={() => setF({ ...f, occasions: toggle(f.occasions, o.id) })}>{o.label}</Chip>)}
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
          <FilterRow label="Budget estimé">
            {([1, 2, 3] as const).map((c) => <Chip key={c} active={f.costLevels?.includes(c)} onClick={() => setF({ ...f, costLevels: toggle(f.costLevels, c) })}>{COST_LABEL[c]}</Chip>)}
          </FilterRow>
          <FilterRow label="Régime">
            {(Object.keys(DIET_LABEL) as Diet[]).map((d) => (
              <Chip key={d} active={f.diets?.includes(d)} onClick={() => setF({ ...f, diets: toggle(f.diets, d) })}>{DIET_LABEL[d]}</Chip>
            ))}
          </FilterRow>
          <FilterRow label="Accès">
            <Chip active={f.access === 'free'} onClick={() => setF({ ...f, access: f.access === 'free' ? null : 'free' })}>Gratuites</Chip>
            <Chip active={f.access === 'premium'} onClick={() => setF({ ...f, access: f.access === 'premium' ? null : 'premium' })}>Premium</Chip>
          </FilterRow>
          {activeCount > 0 && (
            <button type="button" className="press inline-flex min-h-11 items-center gap-1 rounded-full bg-cream px-4 text-sm font-semibold text-terra-700" onClick={() => setF(EMPTY)}>
              <X className="h-4 w-4" aria-hidden /> Effacer les filtres
            </button>
          )}
        </div>
      )}

      {browsing && tiles.length > 0 && (
        <section aria-labelledby="explore-title" className="mb-10">
          <h2 id="explore-title" className="mb-3 text-lg font-extrabold text-ink">Explorer</h2>
          <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
            {tiles.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={t.apply}
                className="press group relative aspect-[3/4] w-[42%] shrink-0 snap-start overflow-hidden rounded-photo bg-sand text-left sm:w-[24%] lg:w-auto"
              >
                <RecipeVisual recipe={t.cover!} alt="" sizes="(min-width: 1024px) 16vw, 38vw" className="transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" aria-hidden />
                <span className="absolute inset-x-2.5 bottom-2.5 text-[15px] font-extrabold leading-tight text-white hyphens-auto">{t.label}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {browsing && !q && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-ink-700">Idées de recherche :</span>
          {SEARCH_IDEAS.map((s) => <Chip key={s} onClick={() => setQuery(s)}>{s}</Chip>)}
        </div>
      )}

      <p className="tnum mb-4 text-sm text-ink-500" aria-live="polite">{list.length} recette{list.length > 1 ? 's' : ''}</p>
      {list.length ? (
        <>
          <Masonry items={visible} render={(r, aspect) => <RecipeCard recipe={r} aspect={aspect} />} />
          {list.length > shown && (
            <div className="mt-10 flex justify-center">
              <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
                Voir plus de recettes ({list.length - shown})
              </Button>
            </div>
          )}
        </>
      ) : favoritesOnly && !favorites.length ? (
        <EmptyState
          icon={<Heart className="h-5 w-5" />}
          title="Aucun favori pour l’instant"
          action={<ButtonLink to="/app/recettes">Parcourir les recettes</ButtonLink>}
        >
          Les favoris rassemblent les plats que vous voulez refaire. Touchez le cœur sur une photo pour en ajouter.
        </EmptyState>
      ) : (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="Aucune recette ne correspond"
          action={activeCount > 0 ? <Button variant="secondary" onClick={() => setF(EMPTY)}>Effacer les filtres</Button> : q ? <Button variant="secondary" onClick={() => setQuery('')}>Effacer la recherche</Button> : undefined}
        >
          {activeCount > 0 ? `${activeCount} filtre${activeCount > 1 ? 's' : ''} actif${activeCount > 1 ? 's' : ''} : retirez-en un pour voir plus de plats.` : 'Essayez un autre mot : le nom d’un plat, un pays ou un ingrédient.'}
        </EmptyState>
      )}
    </div>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 text-sm font-semibold text-ink-700">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
