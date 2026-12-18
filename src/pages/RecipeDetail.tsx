import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, ChefHat, Users, AlertTriangle, CalendarPlus, Share2, Wallet, Check } from 'lucide-react';
import { useApp, useContent, useToast } from '../state/AppProvider';
import { RecipeVisual } from '../components/RecipeVisual';
import { FavoriteButton, DIFFICULTY_LABEL } from '../components/RecipeCard';
import { Badge, Button, DemoBadge, EmptyState, LockedPanel, Notice, Select, Sheet } from '../components/ui';
import { INGREDIENT_MAP } from '../data/ingredients';
import { ALLERGEN_LABEL, CATEGORY_LABEL, CUISINE_LABEL, DIET_LABEL, SLOTS, SLOT_LABEL } from '../data/reference';
import { compatibleDiets, ingredientsToOmit, recipeAllergens, totalMinutes } from '../lib/recipeUtils';
import { scaleForDisplay } from '../lib/units';
import { formatDay, formatMinutes } from '../lib/util';
import { recipeCost } from '../lib/prices';
import { formatMoney } from '../lib/money';
import { setMeal } from '../lib/generator';
import { shareText } from '../lib/share';
import type { MealSlot } from '../lib/types';

export default function RecipeDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { recipeMap, ready } = useContent();
  const app = useApp();
  const toast = useToast();
  const r = id ? recipeMap.get(id) : undefined;
  const [servings, setServings] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState<Set<number>>(new Set());

  if (!ready) return <div className="mx-auto h-96 max-w-4xl animate-pulse rounded-3xl bg-white" />;
  if (!r) return <EmptyState title="Recette introuvable" action={<Link to="/app/recettes" className="font-semibold text-olive-600">Retour au catalogue</Link>} />;

  const people = servings ?? app.prefs.householdSize;
  const factor = people / r.servings;
  const accessible = app.accessibleIds.has(r.id) && r.steps.length > 0;
  const allergens = recipeAllergens(r);
  const omit = ingredientsToOmit(r, app.prefs);
  const cost = app.currency ? recipeCost(r, people, app.prices, app.currency) : null;
  const diets = compatibleDiets(r);

  const share = async () => {
    const res = await shareText(r.name, `${r.name} (${r.country}) — une recette MonMenu.\n${window.location.href}`);
    if (res === 'copied') toast('Lien copié.', 'success');
  };

  return (
    <article className="mx-auto max-w-5xl">
      <button type="button" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/app/recettes'))} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink print:hidden">
        <ArrowLeft className="h-4 w-4" /> Retour
      </button>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-4xl shadow-lift lg:sticky lg:top-6 lg:aspect-square lg:self-start">
          <RecipeVisual recipe={r} />
          <FavoriteButton id={r.id} className="absolute right-4 top-4 h-11 w-11" />
          {!r.photoUrl && <span className="absolute bottom-3 left-3 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-medium text-ink-500">Illustration · photo à venir</span>}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="terra">{r.country}</Badge>
            <Badge>{CUISINE_LABEL[r.cuisine]}</Badge>
            <Badge>{CATEGORY_LABEL[r.category]}</Badge>
            {r.editorialStatus !== 'validated' && <DemoBadge label="Recette de démonstration" />}
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{r.name}</h1>
          <p className="mt-3 text-lg leading-relaxed text-ink-500">{r.description}</p>

          <dl className="mt-5 grid grid-cols-3 gap-2">
            <Stat icon={Clock} label="Durée" value={formatMinutes(totalMinutes(r))} sub={`${r.prepMinutes} min de préparation`} />
            <Stat icon={ChefHat} label="Difficulté" value={DIFFICULTY_LABEL[r.difficulty]} />
            <Stat icon={Wallet} label="Coût" value={'●'.repeat(r.costLevel) + '○'.repeat(3 - r.costLevel)} sub="indicatif" />
          </dl>

          <div className="mt-5 flex flex-wrap gap-2 print:hidden">
            <Button onClick={() => setAdding(true)}><CalendarPlus className="h-4 w-4" /> Ajouter à mon menu</Button>
            <Button variant="secondary" onClick={share}><Share2 className="h-4 w-4" /> Partager</Button>
          </div>

          {diets.length > 0 && (
            <p className="mt-4 text-sm text-ink-500">
              Compatible : {diets.map((d) => DIET_LABEL[d]).join(' · ')}
            </p>
          )}
        </div>
      </div>

      {!accessible ? (
        <div className="mt-8">
          <LockedPanel title="Recette complète réservée à l’offre Premium">
            Les ingrédients, quantités et étapes de cette recette sont accessibles avec Premium ou Famille. Une sélection de recettes reste entièrement gratuite.
          </LockedPanel>
        </div>
      ) : (
        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.4fr]">
          <section aria-labelledby="ingredients">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="ingredients" className="text-xl font-extrabold">Ingrédients</h2>
              <div className="flex items-center rounded-full bg-white ring-1 ring-ink/10">
                <button type="button" className="h-9 w-9 font-bold" aria-label="Moins de portions" onClick={() => setServings(Math.max(1, people - 1))}>−</button>
                <span className="flex items-center gap-1 px-1 text-sm font-bold" aria-live="polite"><Users className="h-4 w-4" />{people}</span>
                <button type="button" className="h-9 w-9 font-bold" aria-label="Plus de portions" onClick={() => setServings(Math.min(50, people + 1))}>+</button>
              </div>
            </div>
            <p className="mb-3 text-xs text-ink-500">Recette de base pour {r.servings} personnes, adaptée ici pour {people}.</p>
            <ul className="divide-y divide-ink/[.06] rounded-3xl bg-white px-5 shadow-card">
              {r.ingredients.map((i, k) => {
                const ing = INGREDIENT_MAP[i.ingredientId];
                const omitted = omit.includes(i.ingredientId);
                return (
                  <li key={k} className={`flex items-baseline justify-between gap-4 py-3 ${omitted ? 'opacity-50' : ''}`}>
                    <span className={omitted ? 'line-through' : ''}>
                      {ing?.name ?? i.ingredientId}
                      {i.optional && <span className="ml-1.5 text-xs text-ink-500">(facultatif)</span>}
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-ink-700">{scaleForDisplay(i.quantity, i.unit, factor)}</span>
                  </li>
                );
              })}
            </ul>
            {omit.length > 0 && <p className="mt-2 text-xs text-terra-700">Barré : ingrédient facultatif retiré selon vos préférences.</p>}

            <div className="mt-5 rounded-3xl bg-white p-5 shadow-card">
              <h3 className="flex items-center gap-2 font-bold"><AlertTriangle className="h-4 w-4 text-terra-500" /> Allergènes</h3>
              <p className="mt-2 text-sm">
                {allergens.certain.length ? (
                  <>Contient : <strong>{allergens.certain.map((a) => ALLERGEN_LABEL[a]).join(', ')}</strong>.</>
                ) : (
                  'Aucun des 14 allergènes réglementaires repéré dans les ingrédients obligatoires.'
                )}
              </p>
              {allergens.possible.length > 0 && (
                <p className="mt-1 text-sm text-ink-500">
                  Peut contenir selon les produits utilisés ou les ingrédients facultatifs : {allergens.possible.map((a) => ALLERGEN_LABEL[a]).join(', ')}.
                </p>
              )}
              <p className="mt-3 text-xs leading-relaxed text-ink-500">
                Information générée automatiquement à partir de la liste d’ingrédients, non validée à ce stade. Elle ne tient pas compte des
                contaminations croisées ni de la composition exacte des produits industriels (bouillons, sauces, pains). Vérifiez toujours les
                étiquettes en cas d’allergie.
              </p>
            </div>

            {cost && (
              <div className="mt-5 rounded-3xl bg-white p-5 shadow-card">
                <h3 className="flex items-center gap-2 font-bold"><Wallet className="h-4 w-4 text-olive-600" /> Coût estimé</h3>
                {cost.amount > 0 || cost.complete ? (
                  <p className="mt-2 text-sm">
                    {cost.complete ? 'Environ ' : 'Au moins '}<strong>{formatMoney(cost.amount, app.currency!)}</strong> pour {people} personnes,
                    d’après vos prix.
                  </p>
                ) : null}
                {!cost.complete && (
                  <p className="mt-1 text-sm text-ink-500">
                    Prix non renseigné pour : {cost.missing.slice(0, 6).map((m) => INGREDIENT_MAP[m]?.name ?? m).join(', ')}
                    {cost.missing.length > 6 ? '…' : '.'}{' '}
                    <Link to="/app/compte#prix" className="font-semibold text-olive-600">Saisir mes prix</Link>
                  </p>
                )}
              </div>
            )}
          </section>

          <section aria-labelledby="etapes">
            <h2 id="etapes" className="mb-4 text-xl font-extrabold">Préparation</h2>
            <ol className="space-y-3">
              {r.steps.map((s, k) => (
                <li key={k}>
                  <button
                    type="button"
                    onClick={() => setDone((d) => { const n = new Set(d); if (n.has(k)) n.delete(k); else n.add(k); return n; })}
                    className={`flex w-full gap-4 rounded-3xl bg-white p-5 text-left shadow-card transition ${done.has(k) ? 'opacity-55' : ''}`}
                    aria-pressed={done.has(k)}
                  >
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-extrabold ${done.has(k) ? 'bg-olive-500 text-white' : 'bg-terra-50 text-terra-600'}`}>
                      {done.has(k) ? <Check className="h-4 w-4" /> : k + 1}
                    </span>
                    <span className="leading-relaxed">{s}</span>
                  </button>
                </li>
              ))}
            </ol>
            <Notice className="mt-5" tone="warn">
              Recette de démonstration en attente de validation éditoriale : quantités, durées et étapes peuvent évoluer.
            </Notice>
          </section>
        </div>
      )}

      <AddToPlan open={adding} onClose={() => setAdding(false)} recipeId={r.id} defaultSlot={r.slots[0] ?? 'lunch'} />
    </article>
  );
}

function Stat({ icon: Icon, label, value, sub }: { icon: typeof Clock; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-card">
      <dt className="flex items-center gap-1 text-xs font-semibold text-ink-500"><Icon className="h-3.5 w-3.5" />{label}</dt>
      <dd className="mt-1 font-bold text-ink">{value}</dd>
      {sub && <dd className="text-[11px] text-ink-500">{sub}</dd>}
    </div>
  );
}

function AddToPlan({ open, onClose, recipeId, defaultSlot }: { open: boolean; onClose: () => void; recipeId: string; defaultSlot: MealSlot }) {
  const app = useApp();
  const toast = useToast();
  const plan = app.currentPlan;
  const [day, setDay] = useState(0);
  const [slot, setSlot] = useState<MealSlot>(defaultSlot);
  return (
    <Sheet open={open} onClose={onClose} title="Ajouter à mon menu">
      {!plan ? (
        <EmptyState title="Aucun menu en cours" action={<Link to="/app/menus" className="font-semibold text-olive-600">Générer un menu</Link>}>
          Générez d’abord un menu pour pouvoir y placer cette recette.
        </EmptyState>
      ) : (
        <div className="space-y-4">
          <Select value={day} onChange={(e) => setDay(Number(e.target.value))} aria-label="Jour">
            {plan.days.map((d, i) => <option key={d.date} value={i}>{formatDay(d.date)}</option>)}
          </Select>
          <Select value={slot} onChange={(e) => setSlot(e.target.value as MealSlot)} aria-label="Repas">
            {SLOTS.map((s) => <option key={s} value={s}>{SLOT_LABEL[s]}</option>)}
          </Select>
          <Button
            className="w-full"
            onClick={() => {
              const next = setMeal(plan, day, slot, recipeId);
              app.update({ currentPlan: next });
              if (next.saved) app.savePlan(next);
              toast('Recette ajoutée au menu.', 'success');
              onClose();
            }}
          >
            Placer dans le menu
          </Button>
        </div>
      )}
    </Sheet>
  );
}
