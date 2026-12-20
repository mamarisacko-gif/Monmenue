import { Link } from 'react-router-dom';
import { Clock, Lock, LockOpen, RefreshCw, ListPlus, AlertCircle, MapPin, MoreHorizontal, CircleSlash } from 'lucide-react';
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
  /** Ouvre les autres actions (déplacer, copier, retirer). */
  onMore?: () => void;
  /** Assouplir la contrainte qui empêche de proposer un plat. */
  onRelax?: () => void;
  relaxLabel?: string;
  /** hero : le repas principal de l'écran, photo pleine largeur. large : carte photo. row : ligne compacte. */
  variant?: 'hero' | 'large' | 'row';
  priority?: boolean;
  /** Variante « row » uniquement : sur grand écran, la carte devient une photo qui occupe toute la hauteur disponible. */
  stretch?: boolean;
}

const slotWord = (slot: MealSlot) => SLOT_LABEL[slot].toLowerCase();

function Meta({ recipe, light }: { recipe: Recipe; light?: boolean }) {
  return (
    <span className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] ${light ? 'text-cream/85' : 'text-ink-500'}`}>
      <span className="tnum inline-flex items-center gap-1">
        <Clock className="h-3.5 w-3.5" aria-hidden />
        {formatMinutes(totalMinutes(recipe))}
      </span>
      <span className="inline-flex items-center gap-1">
        <MapPin className="h-3.5 w-3.5" aria-hidden />
        {recipe.country}
      </span>
    </span>
  );
}

export function MealCard({ slot, item, recipe, onReplace, onToggleLock, onPick, onMore, onRelax, relaxLabel, variant = 'large', priority, stretch = false }: Props) {
  if (!recipe) {
    const removed = item.removed;
    return (
      <div className={`flex flex-col gap-3 rounded-panel p-4 ${removed ? 'border-2 border-dashed border-ink/15' : 'bg-sand'}`}>
        <div className="flex min-w-0 items-start gap-2.5 text-sm text-ink-700">
          {removed ? <CircleSlash className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" aria-hidden /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-terra-700" aria-hidden />}
          <div className="min-w-0">
            <p className="font-semibold text-ink">{removed ? `${SLOT_LABEL[slot]} : pas de repas prévu` : `${SLOT_LABEL[slot]} : aucune recette ne convient`}</p>
            <p className="text-ink-500">
              {removed ? 'Ce repas n’est pas prévu : il reste vide quand vous recomposez le menu. Vous pouvez y mettre une recette.' : item.unmetReason ?? 'Ce repas n’a pas encore été proposé.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          {onRelax && relaxLabel && (
            <button type="button" onClick={onRelax} className="press min-h-11 rounded-full bg-olive-800 px-4 text-sm font-semibold text-cream">
              {relaxLabel}
            </button>
          )}
          {onPick && (
            <button type="button" onClick={onPick} className="press min-h-11 rounded-full bg-cream px-4 text-sm font-semibold text-olive-800 ring-1 ring-ink/10">
              Choisir une recette
            </button>
          )}
        </div>
      </div>
    );
  }

  const href = `/app/recettes/${recipe.id}`;

  if (variant === 'row') {
    return (
      <div className={`grid grid-cols-[68px_minmax(0,1fr)_auto] items-center gap-3 rounded-panel max-[399px]:grid-cols-[56px_minmax(0,1fr)] max-[399px]:gap-x-2.5 max-[399px]:gap-y-1 bg-white p-2 pr-2.5 ring-1 ${stretch ? 'lg:h-full lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[minmax(0,1fr)_auto] lg:p-2.5' : ''} ${item.locked ? 'ring-2 ring-terra-400' : 'ring-ink/[.06]'}`}>
        <Link to={href} className={`aspect-square w-[68px] overflow-hidden max-[399px]:w-[56px] rounded-[0.9rem] bg-sand ${stretch ? 'lg:relative lg:col-span-2 lg:aspect-auto lg:h-full lg:min-h-[120px] lg:w-full' : ''}`} tabIndex={-1} aria-hidden>
          <RecipeVisual recipe={recipe} sizes={stretch ? '(min-width: 1024px) 420px, 68px' : '68px'} alt="" className={stretch ? 'lg:absolute lg:inset-0' : ''} />
        </Link>
        <Link to={href} className={`min-w-0 py-1 ${stretch ? 'lg:px-1.5' : ''}`}>
          <span className="block text-[12px] font-semibold text-terra-700">{SLOT_LABEL[slot]}</span>
          <span className="line-clamp-2 font-bold leading-snug text-ink [overflow-wrap:anywhere]" title={recipe.name}>{recipe.name}</span>
          <Meta recipe={recipe} />
        </Link>
        {/* Sous 400 px, les actions passent sous le nom du plat pour lui laisser toute la largeur. */}
        <div className="flex shrink-0 items-center gap-1.5 max-[399px]:col-span-2 max-[399px]:justify-end print:hidden">
          <Actions slot={slot} item={item} onReplace={onReplace} onToggleLock={onToggleLock} onPick={onPick} onMore={onMore} compact />
        </div>
      </div>
    );
  }

  if (variant === 'hero') {
    return (
      <article className={`overflow-hidden rounded-photo bg-white ring-1 ${item.locked ? 'ring-2 ring-terra-400' : 'ring-ink/[.06]'}`}>
        <Link to={href} className="relative block aspect-[4/3] overflow-hidden sm:aspect-[16/9]">
          <RecipeVisual recipe={recipe} priority={priority} sizes="(min-width: 1024px) 760px, 100vw" />
          <span className="scrim-bottom absolute inset-0" aria-hidden />
          <span className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
            <span className="block text-sm font-semibold text-cream/90">{SLOT_LABEL[slot]}</span>
            <span className="mt-1 block text-[1.75rem] font-extrabold leading-[1.08] tracking-[-0.025em] text-white sm:text-[2.4rem]">{recipe.name}</span>
            <span className="mt-2 block"><Meta recipe={recipe} light /></span>
          </span>
        </Link>
        <div className="flex flex-wrap items-center gap-2 p-3 sm:p-4 print:hidden">
          <Actions slot={slot} item={item} onReplace={onReplace} onToggleLock={onToggleLock} onPick={onPick} onMore={onMore} />
        </div>
      </article>
    );
  }

  return (
    <article className={`flex flex-col overflow-hidden rounded-photo bg-white ring-1 ${item.locked ? 'ring-2 ring-terra-400' : 'ring-ink/[.06]'}`}>
      <Link to={href} className="relative block aspect-[16/10] overflow-hidden" tabIndex={-1} aria-hidden>
        <RecipeVisual recipe={recipe} priority={priority} alt="" />
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <Link to={href} className="min-w-0">
          <span className="block text-[13px] font-semibold text-terra-700">{SLOT_LABEL[slot]}</span>
          <span className="mt-0.5 block font-bold leading-snug text-ink">{recipe.name}</span>
          <span className="mt-1 block"><Meta recipe={recipe} /></span>
        </Link>
        <div className="mt-auto flex flex-wrap gap-1.5 print:hidden">
          <Actions slot={slot} item={item} onReplace={onReplace} onToggleLock={onToggleLock} onPick={onPick} onMore={onMore} compact />
        </div>
      </div>
    </article>
  );
}

function Actions({ slot, item, onReplace, onToggleLock, onPick, onMore, compact }: Pick<Props, 'slot' | 'item' | 'onReplace' | 'onToggleLock' | 'onPick' | 'onMore'> & { compact?: boolean }) {
  const pill = 'press inline-flex h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold';
  const icon = 'press grid h-11 w-11 shrink-0 place-items-center rounded-full';
  return (
    <>
      {onReplace &&
        (compact ? (
          <button type="button" onClick={onReplace} disabled={item.locked} aria-label={`Proposer un autre plat pour le ${slotWord(slot)}`} title="Proposer un autre plat" className={`${icon} bg-olive-50 text-olive-700 hover:bg-olive-100 disabled:opacity-30`}>
            <RefreshCw className="h-4 w-4" aria-hidden />
          </button>
        ) : (
          <button type="button" onClick={onReplace} disabled={item.locked} aria-label={`Proposer un autre plat pour le ${slotWord(slot)}`} className={`${pill} bg-olive-500 text-white hover:bg-olive-600 disabled:opacity-40`}>
            <RefreshCw className="h-4 w-4" aria-hidden /> Autre plat
          </button>
        ))}
      {onPick &&
        (compact ? (
          <button type="button" onClick={onPick} aria-label={`Choisir une recette pour le ${slotWord(slot)}`} title="Choisir dans les recettes" className={`${icon} bg-sand text-ink-700 hover:bg-sand-300`}>
            <ListPlus className="h-4 w-4" aria-hidden />
          </button>
        ) : (
          <button type="button" onClick={onPick} aria-label={`Choisir une recette pour le ${slotWord(slot)}`} className={`${pill} bg-sand text-ink hover:bg-sand-300`}>
            <ListPlus className="h-4 w-4" aria-hidden /> Choisir
          </button>
        ))}
      {onToggleLock && (
        <button
          type="button"
          onClick={onToggleLock}
          aria-pressed={item.locked}
          aria-label={item.locked ? `Libérer le ${slotWord(slot)}` : `Garder le ${slotWord(slot)} lors d’un nouveau menu`}
          title={item.locked ? 'Gardé : ne change pas quand vous refaites le menu' : 'Garder ce repas'}
          className={`${icon} ${item.locked ? 'bg-terra-500 text-ink' : 'bg-sand text-ink-700 hover:bg-sand-300'}`}
        >
          {item.locked ? <Lock className="h-4 w-4" aria-hidden /> : <LockOpen className="h-4 w-4" aria-hidden />}
        </button>
      )}
      {onMore && (
        <button type="button" onClick={onMore} aria-label={`Autres actions pour le ${slotWord(slot)} : déplacer, copier, retirer`} title="Déplacer, copier ou retirer" className={`${icon} bg-sand text-ink-700 hover:bg-sand-300`}>
          <MoreHorizontal className="h-4 w-4" aria-hidden />
        </button>
      )}
    </>
  );
}
