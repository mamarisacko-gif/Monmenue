import { Link } from 'react-router-dom';
import { Clock, Lock, LockOpen, RefreshCw, ListPlus, AlertCircle } from 'lucide-react';
import type { MealSlot, PlanItem, Recipe } from '../lib/types';
import { RecipeVisual } from './RecipeVisual';
import { SLOT_LABEL } from '../data/reference';
import { formatMinutes } from '../lib/util';
import { totalMinutes } from '../lib/recipeUtils';

interface Props {
  slot: MealSlot;
  item: PlanItem;
  recipe: Recipe | undefined;
  onReplace?: () => void;
  onToggleLock?: () => void;
  onPick?: () => void;
  variant?: 'large' | 'row';
}

export function MealCard({ slot, item, recipe, onReplace, onToggleLock, onPick, variant = 'large' }: Props) {
  if (!recipe) {
    return (
      <div className={`flex gap-3 rounded-3xl bg-white/70 p-4 ring-1 ring-dashed ring-ink/15 ${variant === 'large' ? 'flex-col' : 'items-center'}`}>
        <div className="flex items-start gap-2 text-sm text-ink-500">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-terra-500" />
          <div>
            <p className="font-semibold text-ink-700">{SLOT_LABEL[slot]} : aucune proposition</p>
            <p>{item.unmetReason ?? 'Créneau non généré.'}</p>
          </div>
        </div>
        {onPick && (
          <button type="button" onClick={onPick} className="self-start text-sm font-semibold text-olive-600 hover:underline">
            Choisir une recette
          </button>
        )}
      </div>
    );
  }

  const actions = (
    <div className="flex items-center gap-1.5 print:hidden">
      {onToggleLock && (
        <button
          type="button"
          onClick={onToggleLock}
          aria-pressed={item.locked}
          aria-label={item.locked ? `Déverrouiller le ${SLOT_LABEL[slot].toLowerCase()}` : `Verrouiller le ${SLOT_LABEL[slot].toLowerCase()}`}
          title={item.locked ? 'Verrouillé : conservé lors de la régénération' : 'Verrouiller ce repas'}
          className={`grid h-9 w-9 place-items-center rounded-full transition ${item.locked ? 'bg-terra-500 text-white' : 'text-ink-500 ring-1 ring-ink/10 hover:bg-ink/5'}`}
        >
          {item.locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
        </button>
      )}
      {onPick && (
        <button type="button" onClick={onPick} aria-label={`Choisir une autre recette pour le ${SLOT_LABEL[slot].toLowerCase()}`} title="Choisir dans le catalogue" className="grid h-9 w-9 place-items-center rounded-full text-ink-500 ring-1 ring-ink/10 hover:bg-ink/5">
          <ListPlus className="h-4 w-4" />
        </button>
      )}
      {onReplace && (
        <button
          type="button"
          onClick={onReplace}
          disabled={item.locked}
          aria-label={`Remplacer le ${SLOT_LABEL[slot].toLowerCase()}`}
          title="Proposer un autre plat"
          className="grid h-9 w-9 place-items-center rounded-full text-olive-600 ring-1 ring-olive-200 transition hover:bg-olive-50 disabled:opacity-30"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  if (variant === 'row') {
    return (
      <div className={`flex items-center gap-3 rounded-2xl bg-white p-2.5 pr-3 shadow-card ring-1 ${item.locked ? 'ring-terra-300' : 'ring-ink/[.04]'}`}>
        <Link to={`/app/recettes/${recipe.id}`} className="h-16 w-16 shrink-0 overflow-hidden rounded-xl">
          <RecipeVisual recipe={recipe} />
        </Link>
        <Link to={`/app/recettes/${recipe.id}`} className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-terra-600">{SLOT_LABEL[slot]}</p>
          <p className="truncate font-bold leading-snug">{recipe.name}</p>
          <p className="flex items-center gap-1 text-xs text-ink-500">
            <Clock className="h-3 w-3" /> {formatMinutes(totalMinutes(recipe))} · {recipe.country}
          </p>
        </Link>
        {actions}
      </div>
    );
  }

  return (
    <div className={`overflow-hidden rounded-3xl bg-white shadow-card ring-1 ${item.locked ? 'ring-2 ring-terra-300' : 'ring-ink/[.04]'}`}>
      <Link to={`/app/recettes/${recipe.id}`} className="relative block aspect-[16/11] overflow-hidden">
        <RecipeVisual recipe={recipe} />
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-olive-700 shadow-sm">{SLOT_LABEL[slot]}</span>
      </Link>
      <div className="flex items-end justify-between gap-2 p-4">
        <Link to={`/app/recettes/${recipe.id}`} className="min-w-0">
          <p className="font-bold leading-snug">{recipe.name}</p>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-ink-500">
            <Clock className="h-3.5 w-3.5" /> {formatMinutes(totalMinutes(recipe))} · {recipe.country}
          </p>
        </Link>
        {actions}
      </div>
    </div>
  );
}
