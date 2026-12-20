import { asset } from '../lib/site';
import { memo, useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import type { Recipe } from '../lib/types';
import { GENERATED_PHOTOS } from '../data/photos';

/**
 * Photo d'une recette (skill image) :
 * - WebP en deux tailles (640 et 1280 px de large), `srcset` + `sizes` pour ne charger que le nécessaire ;
 * - dimensions explicites 16:9 : la place est réservée avant le chargement (skill fix-layout-shift) ;
 * - chargement différé par défaut, prioritaire pour la photo principale d'un écran ;
 * - repli sobre « Photo à venir » si aucune photo n'existe ou si le fichier ne charge pas.
 *
 * Les photos du catalogue de démonstration sont des images d'illustration générées : elles sont signalées
 * comme telles sur la fiche recette, jusqu'au dépôt de photos validées par l'équipe éditoriale.
 */

export function photoSources(recipe: Pick<Recipe, 'id' | 'photoUrl'>): { src: string; srcSet?: string; generated: boolean } | null {
  if (recipe.photoUrl) return { src: recipe.photoUrl, generated: false };
  if (GENERATED_PHOTOS.has(recipe.id)) {
    return {
      src: asset(`photos/${recipe.id}-1280.webp`),
      srcSet: `${asset(`photos/${recipe.id}-640.webp`)} 640w, ${asset(`photos/${recipe.id}-1280.webp`)} 1280w`,
      generated: true,
    };
  }
  return null;
}

export const RecipeVisual = memo(function RecipeVisual({
  recipe,
  className = '',
  sizes = '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
  priority = false,
  alt,
}: {
  recipe: Recipe;
  className?: string;
  sizes?: string;
  priority?: boolean;
  alt?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = photoSources(recipe);
  if (!src || failed) {
    return (
      <div className={`flex h-full w-full flex-col items-center justify-center gap-1.5 bg-sand text-ink-500 ${className}`} role="img" aria-label={`${recipe.name} : photo à venir`}>
        <UtensilsCrossed className="h-6 w-6 opacity-60" aria-hidden />
        <span className="text-xs font-medium">Photo à venir</span>
      </div>
    );
  }
  return (
    <img
      src={src.src}
      srcSet={src.srcSet}
      sizes={src.srcSet ? sizes : undefined}
      width={1280}
      height={720}
      alt={alt ?? recipe.name}
      loading={priority ? 'eager' : 'lazy'}
      {...({ fetchpriority: priority ? 'high' : 'auto' } as Record<string, string>)}
      decoding="async"
      onError={() => setFailed(true)}
      className={`h-full w-full bg-sand object-cover ${className}`}
    />
  );
});
