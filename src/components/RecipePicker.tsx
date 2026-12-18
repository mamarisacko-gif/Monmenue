import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { MealSlot } from '../lib/types';
import { Input, Sheet } from './ui';
import { RecipeVisual } from './RecipeVisual';
import { useApp, useContent } from '../state/AppProvider';
import { searchRecipes } from '../lib/search';
import { SLOT_LABEL } from '../data/reference';
import { avoidCheck, dietCheck, totalMinutes } from '../lib/recipeUtils';
import { formatMinutes } from '../lib/util';

/** Choix manuel d'une recette pour un créneau (respecte régime et exclusions, signale le temps). */
export function RecipePicker({ open, slot, onClose, onPick }: { open: boolean; slot: MealSlot; onClose: () => void; onPick: (id: string) => void }) {
  const { published } = useContent();
  const { prefs, accessibleIds } = useApp();
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const list = useMemo(
    () =>
      searchRecipes(published, { query: q, slot: all ? null : slot }).filter(
        (r) => accessibleIds.has(r.id) && dietCheck(r, prefs.diets).ok && avoidCheck(r, prefs.avoidIngredients).ok,
      ),
    [published, q, slot, all, accessibleIds, prefs],
  );
  return (
    <Sheet open={open} onClose={onClose} title={`Choisir le ${SLOT_LABEL[slot].toLowerCase()}`}>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-ink-300" />
        <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une recette" className="pl-10" aria-label="Rechercher une recette" />
      </div>
      <label className="mb-3 flex items-center gap-2 text-sm text-ink-500">
        <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="h-4 w-4 accent-olive-500" />
        Afficher aussi les recettes prévues pour d’autres repas
      </label>
      <ul className="space-y-2">
        {list.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => onPick(r.id)} className="flex w-full items-center gap-3 rounded-2xl bg-white p-2 text-left shadow-card hover:ring-2 hover:ring-olive-300">
              <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl"><RecipeVisual recipe={r} /></span>
              <span className="min-w-0">
                <span className="block font-semibold">{r.name}</span>
                <span className={`text-xs ${totalMinutes(r) > prefs.maxMinutes ? 'text-terra-600' : 'text-ink-500'}`}>
                  {formatMinutes(totalMinutes(r))}{totalMinutes(r) > prefs.maxMinutes ? ' · dépasse votre temps disponible' : ''} · {r.country}
                </span>
              </span>
            </button>
          </li>
        ))}
        {!list.length && <li className="py-6 text-center text-sm text-ink-500">Aucune recette ne correspond.</li>}
      </ul>
    </Sheet>
  );
}
