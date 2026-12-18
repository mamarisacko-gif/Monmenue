import { Link } from 'react-router-dom';
import { Clock, Heart, Lock } from 'lucide-react';
import type { Recipe } from '../lib/types';
import { RecipeVisual } from './RecipeVisual';
import { useApp } from '../state/AppProvider';
import { formatMinutes } from '../lib/util';
import { totalMinutes } from '../lib/recipeUtils';
import { CUISINE_LABEL } from '../data/reference';

const DIFF = { facile: 'Facile', moyen: 'Intermédiaire', avance: 'Élaboré' };

export function FavoriteButton({ id, className = '' }: { id: string; className?: string }) {
  const { favorites, toggleFavorite } = useApp();
  const on = favorites.includes(id);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(id);
      }}
      aria-pressed={on}
      aria-label={on ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      className={`grid h-10 w-10 place-items-center rounded-full bg-white/90 shadow-sm backdrop-blur transition hover:scale-105 ${className}`}
    >
      <Heart className={`h-5 w-5 ${on ? 'fill-terra-500 text-terra-500' : 'text-ink-700'}`} />
    </button>
  );
}

export function RecipeCard({ recipe, compact = false }: { recipe: Recipe; compact?: boolean }) {
  const { accessibleIds } = useApp();
  const locked = !accessibleIds.has(recipe.id);
  return (
    <Link
      to={`/app/recettes/${recipe.id}`}
      className="group block overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-ink/[.04] transition hover:-translate-y-0.5 hover:shadow-lift"
    >
      <div className={`relative overflow-hidden ${compact ? 'aspect-[4/3]' : 'aspect-[5/4]'}`}>
        <RecipeVisual recipe={recipe} className="transition duration-500 group-hover:scale-[1.03]" />
        <FavoriteButton id={recipe.id} className="absolute right-3 top-3" />
        {locked && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold text-white">
            <Lock className="h-3 w-3" /> Premium
          </span>
        )}
      </div>
      <div className="space-y-1 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-terra-600">
          {recipe.country} · {CUISINE_LABEL[recipe.cuisine]}
        </p>
        <h3 className="font-bold leading-snug text-ink">{recipe.name}</h3>
        <p className="flex items-center gap-3 text-sm text-ink-500">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> {formatMinutes(totalMinutes(recipe))}
          </span>
          <span>{DIFF[recipe.difficulty]}</span>
        </p>
      </div>
    </Link>
  );
}

export const DIFFICULTY_LABEL = DIFF;
