import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Refrigerator, ShoppingBasket, X, CalendarClock, Pin, Pencil } from 'lucide-react';
import { useApp, useContent, useToast } from '../state/AppProvider';
import { useAddToShopping } from '../state/hooks';
import { INGREDIENTS, INGREDIENT_MAP } from '../data/ingredients';
import { SHELF_LABEL, SHELF_ORDER } from '../data/reference';
import { daysUntil, expiringSoon, pantryResults, type PantryMatch } from '../lib/pantry';
import { normalize, formatMinutes, todayISO } from '../lib/util';
import { totalMinutes } from '../lib/recipeUtils';
import { formatQuantity, UNIT_INFO } from '../lib/units';
import { Button, Chip, EmptyState, Field, Input, PageHeader, Select, Sheet, Toggle } from '../components/ui';
import { RecipeVisual } from '../components/RecipeVisual';
import { useSeo } from '../lib/seo';
import type { PantryItem, Unit } from '../lib/types';

const QTY_UNITS: Unit[] = ['piece', 'g', 'kg', 'ml', 'l', 'botte', 'gousse'];

function expiryLabel(item: PantryItem, today: string): { text: string; urgent: boolean } | null {
  if (!item.expiresOn) return null;
  const d = daysUntil(item.expiresOn, today);
  if (d < 0) return { text: 'Date dépassée', urgent: true };
  if (d === 0) return { text: 'À consommer aujourd’hui', urgent: true };
  if (d === 1) return { text: 'Demain', urgent: true };
  if (d <= 3) return { text: `Dans ${d} jours`, urgent: true };
  return { text: `Jusqu’au ${item.expiresOn.split('-').reverse().slice(0, 2).join('/')}`, urgent: false };
}

export default function Pantry() {
  useSeo({ title: 'Mon frigo', description: 'Indiquez ce que vous avez déjà pour trouver des recettes qui l’utilisent.', noindex: true });
  const app = useApp();
  const toast = useToast();
  const addToShopping = useAddToShopping();
  const { published } = useContent();
  const [q, setQ] = useState('');
  const [staples, setStaples] = useState(true);
  const [priority, setPriority] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const today = todayISO();
  const pantry = app.pantry;
  const selectedIds = useMemo(() => new Set(pantry.map((p) => p.ingredientId)), [pantry]);
  const setPantry = (next: PantryItem[]) => app.update({ pantry: next });
  const toggle = (id: string) => setPantry(selectedIds.has(id) ? pantry.filter((p) => p.ingredientId !== id) : [...pantry, { ingredientId: id }]);
  const patchItem = (id: string, patch: Partial<PantryItem>) => setPantry(pantry.map((p) => (p.ingredientId === id ? { ...p, ...patch } : p)));

  const candidates = useMemo(() => {
    const n = normalize(q);
    return INGREDIENTS.filter((i) => !(staples && i.staple) && (!n || normalize(i.name).includes(n)));
  }, [q, staples]);

  const soon = useMemo(() => expiringSoon(pantry, today), [pantry, today]);
  const results = useMemo(
    () => pantryResults(published.filter((r) => app.accessibleIds.has(r.id)), pantry, { assumeStaples: staples, priority, today }),
    [published, app.accessibleIds, pantry, staples, priority, today],
  );
  const total = results.ready.length + results.almost.length + results.other.length;
  const alwaysCount = pantry.filter((p) => p.always).length;

  const addMissing = (ids: string[], recipeName: string) => {
    const { added } = addToShopping(ids.map((ingredientId) => ({ ingredientId })));
    toast(added ? `${added} ingrédient${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''} aux courses pour « ${recipeName} ».` : 'Ces ingrédients sont déjà dans vos courses.', 'success');
  };

  const editingItem = editing ? pantry.find((p) => p.ingredientId === editing) : undefined;

  return (
    <div>
      <PageHeader title="Avec ce que j’ai" subtitle="Indiquez ce que vous avez à la maison : MonMenu cherche les recettes qui l’utilisent, en commençant par ce qui doit être consommé vite." />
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

            {pantry.length > 0 && (
              <div className="mt-4 border-t border-ink/10 pt-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="tnum text-sm font-bold">À la maison : {pantry.length}</p>
                  <button
                    type="button"
                    className="press -mr-2 h-11 rounded-full px-3 text-sm font-semibold text-terra-700"
                    onClick={() => setPantry(pantry.filter((p) => p.always))}
                  >
                    {alwaysCount ? 'Vider, sauf « toujours là »' : 'Tout retirer'}
                  </button>
                </div>
                <ul className="space-y-1.5">
                  {pantry.map((p) => {
                    const exp = expiryLabel(p, today);
                    const name = INGREDIENT_MAP[p.ingredientId]?.name ?? p.ingredientId;
                    return (
                      <li key={p.ingredientId} className="flex items-center gap-2 rounded-2xl bg-white py-1 pl-3 pr-1">
                        <div className="min-w-0 flex-1 py-1">
                          <p className="text-sm font-semibold leading-snug [overflow-wrap:anywhere]">{name}</p>
                          <p className="flex flex-wrap gap-x-2 text-xs text-ink-500">
                            {p.quantity && p.unit ? <span className="tnum">{formatQuantity(p.quantity, p.unit)}</span> : null}
                            {exp && <span className={exp.urgent ? 'font-semibold text-terra-700' : ''}>{exp.text}</span>}
                            {p.always && <span className="inline-flex items-center gap-0.5"><Pin className="h-3 w-3" aria-hidden />Toujours là</span>}
                          </p>
                        </div>
                        <button type="button" onClick={() => setEditing(p.ingredientId)} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-700 hover:bg-sand" aria-label={`Préciser quantité et date pour ${name}`}>
                          <Pencil className="h-4 w-4" aria-hidden />
                        </button>
                        <button type="button" onClick={() => toggle(p.ingredientId)} className="press grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-700 hover:bg-terra-50 hover:text-terra-700" aria-label={`Retirer ${name}`}>
                          <X className="h-4 w-4" aria-hidden />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          <div className="space-y-5 rounded-panel bg-white p-5 lg:max-h-[52vh] lg:overflow-y-auto lg:overscroll-contain">
            {!candidates.length && <p className="text-sm text-ink-500">Aucun ingrédient ne correspond à « {q} ».</p>}
            {SHELF_ORDER.map((shelf) => {
              const items = candidates.filter((i) => i.category === shelf);
              if (!items.length) return null;
              return (
                <div key={shelf}>
                  <p className="mb-2 text-sm font-semibold text-ink-700">{SHELF_LABEL[shelf]}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((i) => (
                      <Chip key={i.id} active={selectedIds.has(i.id)} onClick={() => toggle(i.id)}>{i.name}</Chip>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section aria-label="Recettes possibles">
          {soon.length > 0 && (
            <div className="mb-6 rounded-panel bg-terra-50 p-5">
              <h2 className="flex items-center gap-2 font-bold text-ink"><CalendarClock className="h-5 w-5 text-terra-700" aria-hidden /> À consommer en priorité</h2>
              <p className="mt-1 text-sm text-ink-700">
                {soon.map((p) => INGREDIENT_MAP[p.ingredientId]?.name ?? p.ingredientId).join(', ')}.
                {soon.some((p) => daysUntil(p.expiresOn!, today) < 0) && ' Pour un produit dont la date est dépassée, vérifiez son état et l’emballage avant de le cuisiner.'}
              </p>
              <label className="mt-3 flex items-center justify-between gap-3 text-sm font-semibold">
                <span>Proposer d’abord les recettes qui les utilisent</span>
                <Toggle checked={priority} onChange={setPriority} label="Recettes qui utilisent les produits à consommer en priorité d’abord" />
              </label>
            </div>
          )}

          <div aria-live="polite">
            {!pantry.length ? (
              <EmptyState icon={<Refrigerator className="h-6 w-6" />} title="Indiquez ce que vous avez">
                Touchez par exemple œufs, tomate, oignon et riz. Les recettes possibles s’affichent ici, même sans connexion.
              </EmptyState>
            ) : !total ? (
              <EmptyState title="Aucune recette avec ces ingrédients">
                Aucune recette accessible du catalogue n’utilise ces ingrédients. Ajoutez-en d’autres pour élargir la recherche.
              </EmptyState>
            ) : (
              <div className="space-y-10">
                <ResultGroup title="Réalisables maintenant" hint="Tous les ingrédients obligatoires sont chez vous." list={results.ready} usesSoon={results.usesSoon} onAddMissing={addMissing} />
                <ResultGroup title="Il manque un ou deux ingrédients" list={results.almost} usesSoon={results.usesSoon} onAddMissing={addMissing} />
                <ResultGroup title="Autres idées" list={results.other.slice(0, 20)} usesSoon={results.usesSoon} onAddMissing={addMissing} />
              </div>
            )}
          </div>
        </section>
      </div>

      <Sheet open={Boolean(editingItem)} onClose={() => setEditing(null)} title={editingItem ? INGREDIENT_MAP[editingItem.ingredientId]?.name ?? 'Ingrédient' : 'Ingrédient'}>
        {editingItem && <PantryItemForm item={editingItem} onChange={(patch) => patchItem(editingItem.ingredientId, patch)} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

function PantryItemForm({ item, onChange, onDone }: { item: PantryItem; onChange: (p: Partial<PantryItem>) => void; onDone: () => void }) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-ink-700">Ces précisions sont facultatives. La date limite sert à proposer d’abord les recettes qui utilisent ce produit.</p>
      <Field label="Quantité (facultatif)" htmlFor="pantry-qty">
        <div className="flex gap-2">
          <Input
            id="pantry-qty" type="number" inputMode="decimal" min={0} step="any" placeholder="—" className="max-w-[140px]"
            value={item.quantity ?? ''}
            onChange={(e) => {
              const v = e.target.value === '' ? null : Number(e.target.value);
              onChange({ quantity: v && v > 0 ? v : null, unit: v && v > 0 ? item.unit ?? 'piece' : item.unit });
            }}
          />
          <Select aria-label="Unité" value={item.unit ?? 'piece'} onChange={(e) => onChange({ unit: e.target.value as Unit })} className="max-w-[160px]">
            {QTY_UNITS.map((u) => <option key={u} value={u}>{u === 'piece' ? 'pièce(s)' : UNIT_INFO[u].label}</option>)}
          </Select>
        </div>
      </Field>
      <Field label="Date limite (facultatif)" htmlFor="pantry-date">
        <div className="flex flex-wrap gap-2">
          <Input id="pantry-date" type="date" value={item.expiresOn ?? ''} onChange={(e) => onChange({ expiresOn: e.target.value || null })} className="w-auto" />
          {item.expiresOn && <Button variant="ghost" onClick={() => onChange({ expiresOn: null })}>Effacer la date</Button>}
        </div>
      </Field>
      <label className="flex items-center justify-between gap-3">
        <span>
          <span className="block font-semibold">Toujours disponible</span>
          <span className="block text-sm text-ink-500">Reste dans votre liste quand vous la videz.</span>
        </span>
        <Toggle checked={Boolean(item.always)} onChange={(v) => onChange({ always: v })} label="Toujours disponible" />
      </label>
      <Button className="w-full" onClick={onDone}>Terminé</Button>
    </div>
  );
}

function ResultGroup({ title, hint, list, usesSoon, onAddMissing }: {
  title: string; hint?: string; list: PantryMatch[]; usesSoon: Map<string, string[]>; onAddMissing: (ids: string[], name: string) => void;
}) {
  if (!list.length) return null;
  return (
    <div>
      <h2 className="text-xl font-extrabold text-olive-800">{title} <span className="tnum text-base font-semibold text-ink-500">({list.length})</span></h2>
      {hint && <p className="mt-0.5 text-sm text-ink-500">{hint}</p>}
      <ul className="mt-3 divide-y divide-ink/[.08]">
        {list.map(({ recipe, have, missing, coverage }) => {
          const soon = usesSoon.get(recipe.id);
          return (
            <li key={recipe.id} className="flex gap-4 py-4 first:pt-1">
              <Link to={`/app/recettes/${recipe.id}`} tabIndex={-1} aria-hidden className="press h-24 w-24 shrink-0 overflow-hidden rounded-panel bg-sand sm:h-28 sm:w-28">
                <RecipeVisual recipe={recipe} alt="" sizes="112px" />
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/app/recettes/${recipe.id}`} className="min-w-0 font-bold leading-snug [overflow-wrap:anywhere] hover:underline">{recipe.name}</Link>
                  <span className={`tnum shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${missing.length === 0 ? 'bg-olive-800 text-cream' : 'bg-sand text-olive-800'}`}>
                    {Math.round(coverage * 100)} %
                  </span>
                </div>
                <p className="tnum mt-0.5 text-[13px] text-ink-500">
                  {recipe.country}, {formatMinutes(totalMinutes(recipe))}, {have.length} ingrédient{have.length > 1 ? 's' : ''} sur {have.length + missing.length}
                </p>
                {soon && (
                  <p className="mt-1 text-[13px] font-semibold text-terra-700">
                    Utilise {soon.map((id) => INGREDIENT_MAP[id]?.name.toLowerCase() ?? id).join(', ')}, à consommer vite
                  </p>
                )}
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand" aria-hidden>
                  <div className="h-full origin-left rounded-full bg-olive-500" style={{ transform: `scaleX(${coverage})` }} />
                </div>
                {missing.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="text-sm text-ink-700">
                      <span className="font-semibold text-terra-700">Il manque : </span>
                      {missing.map((m) => INGREDIENT_MAP[m]?.name ?? m).join(', ')}
                    </p>
                    <Button variant="ghost" size="sm" className="-ml-3 text-olive-700" onClick={() => onAddMissing(missing, recipe.name)}>
                      <ShoppingBasket className="h-4 w-4" aria-hidden /> Ajouter aux courses
                    </Button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
