import { Link } from 'react-router-dom';
import { Clock, Heart, Lock } from 'lucide-react';
import type { Recipe } from '../lib/types';
import { RecipeVisual } from './RecipeVisual';
import { useApp } from '../state/AppProvider';
import { formatMinutes } from '../lib/util';
import { totalMinutes } from '../lib/recipeUtils';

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
      className={`material press grid h-11 w-11 place-items-center rounded-full ${className}`}
    >
      <Heart className={`h-5 w-5 transition-colors duration-150 ${on ? 'fill-terra-500 text-terra-600' : 'text-ink-700'}`} aria-hidden />
    </button>
  );
}

/**
 * Carte recette : la photo porte la carte, le texte reste en dessous, sans fond ni ombre.
 * Le nom peut aller sur deux lignes (jamais tronqué en plein mot : skill break-ui), au-delà il est coupé proprement.
 */
export function RecipeCard({ recipe, compact = false, aspect }: { recipe: Recipe; compact?: boolean; /** Format de photo imposé (grille en mosaïque). */ aspect?: string }) {
  const { accessibleIds } = useApp();
  const locked = !accessibleIds.has(recipe.id);
  return (
    <Link to={`/app/recettes/${recipe.id}`} className="group block rounded-photo focus-visible:ring-offset-4">
      <div className={`press relative overflow-hidden rounded-photo bg-sand ${aspect ?? (compact ? 'aspect-[4/3]' : 'aspect-[4/5] sm:aspect-[5/6]')}`}>
        <RecipeVisual recipe={recipe} alt="" sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw" className="transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
        <FavoriteButton id={recipe.id} className="absolute right-2.5 top-2.5" />
        {locked && (
          <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-terra-500 px-2.5 py-1 text-xs font-bold text-ink">
            <Lock className="h-3 w-3" aria-hidden /> Premium
          </span>
        )}
      </div>
      <div className="px-1 pt-3">
        <h3 className="line-clamp-2 font-bold leading-snug text-ink" title={recipe.name}>{recipe.name}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px] text-ink-500">
          <span>{recipe.country}</span>
          <span className="tnum inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden /> {formatMinutes(totalMinutes(recipe))}
          </span>
          {!compact && <span className="hidden sm:inline">{DIFF[recipe.difficulty]}</span>}
        </p>
      </div>
    </Link>
  );
}

export const DIFFICULTY_LABEL = DIFF;
