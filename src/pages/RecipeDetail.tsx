import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, ChefHat, Users, AlertTriangle, CalendarPlus, Share2, Wallet, Check, ShoppingBasket, Flag, Star, Heart } from 'lucide-react';
import { useApp, useAuth, useContent, useToast } from '../state/AppProvider';
import { recipeShoppingItems, useAddToShopping } from '../state/hooks';
import { RecipeCard } from '../components/RecipeCard';
import { isSupabaseConfigured } from '../lib/supabase';
import { SUPPORT_LIMITS } from '../lib/contact';
import { RecipeVisual, photoSources } from '../components/RecipeVisual';
import { FavoriteButton, DIFFICULTY_LABEL } from '../components/RecipeCard';
import { Badge, Button, DemoBadge, EmptyState, Field, Input, LockedPanel, Notice, Select, Sheet, Textarea, btn } from '../components/ui';
import { INGREDIENT_MAP } from '../data/ingredients';
import { ALLERGEN_LABEL, CATEGORY_LABEL, CUISINE_LABEL, DIET_LABEL, EQUIPMENT_LABEL, SLOTS, SLOT_LABEL } from '../data/reference';
import { allergyCheck, compatibleDiets, ingredientsToOmit, recipeAllergens, similarRecipes, storageAdvice, totalMinutes } from '../lib/recipeUtils';
import { scaleForDisplay } from '../lib/units';
import { formatDay, formatMinutes } from '../lib/util';
import { recipeCost } from '../lib/prices';
import { formatMoney } from '../lib/money';
import { setMeal } from '../lib/generator';
import { shareText } from '../lib/share';
import type { EquipmentId, MealSlot, Recipe } from '../lib/types';
import { isoDuration, toAbsolute, useSeo } from '../lib/seo';

/** Données structurées Recipe : uniquement ce que la page affiche (ingrédients et étapes seulement s'ils sont visibles). */
function recipeJsonLd(r: Recipe, showFull: boolean) {
  const photo = photoSources(r);
  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: r.name,
    description: r.description,
    recipeCuisine: r.country,
    recipeCategory: CATEGORY_LABEL[r.category],
    recipeYield: `${r.servings} personnes`,
    prepTime: isoDuration(r.prepMinutes),
    cookTime: isoDuration(r.cookMinutes),
    totalTime: isoDuration(totalMinutes(r)),
    inLanguage: 'fr',
    author: { '@type': 'Organization', name: r.authorName ?? 'MonMenu' },
  };
  if (photo) ld.image = [toAbsolute(photo.src)];
  if (showFull) {
    ld.recipeIngredient = r.ingredients.map((i) => `${scaleForDisplay(i.quantity, i.unit, 1)} ${INGREDIENT_MAP[i.ingredientId]?.name ?? i.ingredientId}`.trim());
    ld.recipeInstructions = r.steps.map((text) => ({ '@type': 'HowToStep', text }));
  }
  return ld;
}

const COST_LABEL = ['Économique', 'Moyen', 'Plus coûteux'];

/** La clé remet à zéro les états locaux (portions, étapes faites) quand on passe à un plat similaire. */
export default function RecipeDetailRoute() {
  const { id } = useParams();
  return <RecipeDetail key={id} id={id} />;
}

function RecipeDetail({ id }: { id?: string }) {
  const nav = useNavigate();
  const { recipeMap, ready, published } = useContent();
  const app = useApp();
  const toast = useToast();
  const addToShopping = useAddToShopping();
  const r = id ? recipeMap.get(id) : undefined;
  const [servings, setServings] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [reporting, setReporting] = useState(false);
  const similar = useMemo(() => (r ? similarRecipes(r, published, 8) : []), [r, published]);
  const [done, setDone] = useState<Set<number>>(new Set());
  const visible = Boolean(r && app.accessibleIds.has(r.id) && r.steps.length > 0);
  const photo = r ? photoSources(r) : null;
  useSeo(r
    ? { title: `${r.name} (${r.country})`, description: r.description, image: photo?.src, imageAlt: `${r.name}, plat servi`, type: 'article', jsonLd: recipeJsonLd(r, visible) }
    : { title: 'Recette', description: 'Recette MonMenu.', noindex: Boolean(ready) });

  if (!ready) return <div className="mx-auto aspect-[4/3] max-w-5xl rounded-photo bg-sand" role="status" aria-label="Chargement de la recette" />;
  if (!r) return <EmptyState title="Recette introuvable" action={<Link to="/app/recettes" className={btn('primary')}>Parcourir les recettes</Link>}>Ce lien ne correspond à aucune recette du catalogue. Elle a peut-être été retirée.</EmptyState>;

  const people = servings ?? app.prefs.householdSize;
  const factor = people / r.servings;
  const accessible = app.accessibleIds.has(r.id) && r.steps.length > 0;
  const allergens = recipeAllergens(r);
  const omit = ingredientsToOmit(r, app.prefs);
  const cost = app.currency ? recipeCost(r, people, app.prices, app.currency) : null;
  const diets = compatibleDiets(r);
  const allergy = allergyCheck(r, app.prefs.allergies);
  const declaredHits = app.prefs.allergies.filter((a) => allergens.certain.includes(a));
  const isFav = app.favorites.includes(r.id);

  const addIngredients = () => {
    const { added, skipped } = addToShopping(recipeShoppingItems(r, people, omit));
    if (!added) toast('Tous les ingrédients sont déjà sur votre liste de courses.');
    else toast(`${added} ingrédient${added > 1 ? 's' : ''} ajouté${added > 1 ? 's' : ''} aux courses${skipped ? ` (${skipped} déjà sur la liste)` : ''}.`, 'success');
  };

  const share = async () => {
    const res = await shareText(r.name, `${r.name} (${r.country}) — une recette MonMenu.\n${window.location.href}`);
    if (res === 'copied') toast('Lien copié.', 'success');
  };

  return (
    <article className="mx-auto max-w-5xl">
      <button type="button" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/app/recettes'))} className="press -ml-2 mb-3 inline-flex h-11 items-center gap-1 rounded-full px-2 text-sm font-semibold text-ink-500 hover:text-ink print:hidden">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Retour
      </button>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:gap-10">
        <figure className="lg:sticky lg:top-6 lg:self-start">
          <div className="relative -mx-4 aspect-[4/3] overflow-hidden bg-sand sm:mx-0 sm:rounded-photo lg:aspect-[5/6]">
            <RecipeVisual recipe={r} priority alt={`${r.name}, plat servi`} sizes="(min-width: 1024px) 55vw, 100vw" />
            <FavoriteButton id={r.id} className="absolute right-3 top-3" />
          </div>
          {photoSources(r)?.generated && <figcaption className="mt-2 text-xs text-ink-500">Image d’illustration générée, non contractuelle.</figcaption>}
        </figure>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-terra-700">{r.country}</span>
            <Badge>{CUISINE_LABEL[r.cuisine]}</Badge>
            <Badge>{CATEGORY_LABEL[r.category]}</Badge>
            {r.editorialStatus !== 'validated' && <DemoBadge label="Recette de démonstration" />}
          </div>
          <h1 className="mt-3 text-title font-extrabold text-olive-800 [overflow-wrap:anywhere]">{r.name}</h1>
          <p className="mt-3 max-w-prose text-lg leading-relaxed text-ink-700">{r.description}</p>
          {(!allergy.ok || declaredHits.length > 0) && (
            <Notice tone="warn" className="mt-4" title="Allergie déclarée">
              Ce plat contient {declaredHits.length ? declaredHits.map((a) => ALLERGEN_LABEL[a].toLowerCase()).join(', ') : 'un allergène que vous avez déclaré'}, d’après sa liste d’ingrédients.
              Il n’est pas proposé dans vos menus.
            </Notice>
          )}
          {allergy.ok && allergy.traces.length > 0 && (
            <Notice tone="warn" className="mt-4" title="Traces possibles">
              Certains produits de cette recette peuvent contenir des traces de {allergy.traces.map((a) => ALLERGEN_LABEL[a].toLowerCase()).join(', ')}.
              Vérifiez les emballages.
            </Notice>
          )}

          <dl className="mt-6 grid grid-cols-3 divide-x divide-ink/10 rounded-panel bg-sand py-4">
            <Stat icon={Clock} label="Durée" value={formatMinutes(totalMinutes(r))} sub={`${r.prepMinutes} min de préparation`} />
            <Stat icon={ChefHat} label="Difficulté" value={DIFFICULTY_LABEL[r.difficulty]} />
            <Stat icon={Wallet} label="Coût" value={COST_LABEL[r.costLevel - 1] ?? '—'} sub="indicatif" />
          </dl>

          <div className="mt-6 flex flex-wrap gap-2 print:hidden">
            <Button size="lg" onClick={() => setAdding(true)}><CalendarPlus className="h-5 w-5" aria-hidden /> Ajouter à mon menu</Button>
            <Button size="lg" variant="secondary" aria-pressed={isFav} onClick={() => app.toggleFavorite(r.id)}>
              <Heart className={`h-5 w-5 ${isFav ? 'fill-terra-500 text-terra-600' : ''}`} aria-hidden /> {isFav ? 'Dans mes favoris' : 'Enregistrer'}
            </Button>
            <Button size="lg" variant="ghost" onClick={share}><Share2 className="h-5 w-5" aria-hidden /> Partager</Button>
          </div>

          {diets.length > 0 && (
            <p className="mt-4 text-sm text-ink-500">
              Convient aux régimes : {diets.map((d) => DIET_LABEL[d].toLowerCase()).join(', ')}.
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
        <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <section aria-labelledby="ingredients">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="ingredients" className="text-2xl font-extrabold text-olive-800">Ingrédients</h2>
              <div className="flex items-center rounded-full bg-sand">
                <button type="button" className="press h-11 w-11 rounded-full text-lg font-bold disabled:opacity-40" aria-label="Une personne de moins" disabled={people <= 1} onClick={() => setServings(Math.max(1, people - 1))}>−</button>
                <span className="tnum flex min-w-[3.5rem] items-center justify-center gap-1 text-sm font-bold" aria-live="polite"><Users className="h-4 w-4" aria-hidden />{people}<span className="sr-only"> personne{people > 1 ? 's' : ''}</span></span>
                <button type="button" className="press h-11 w-11 rounded-full text-lg font-bold disabled:opacity-40" aria-label="Une personne de plus" disabled={people >= 50} onClick={() => setServings(Math.min(50, people + 1))}>+</button>
              </div>
            </div>
            <p className="mb-3 text-sm text-ink-500">Quantités recalculées pour {people} personne{people > 1 ? 's' : ''} (recette de base : {r.servings}).</p>
            <ul className="divide-y divide-ink/[.08] border-y border-ink/[.08]">
              {r.ingredients.map((i, k) => {
                const ing = INGREDIENT_MAP[i.ingredientId];
                const omitted = omit.includes(i.ingredientId);
                return (
                  <li key={k} className={`flex items-baseline justify-between gap-4 py-3 ${omitted ? 'opacity-50' : ''}`}>
                    <span className={`min-w-0 ${omitted ? 'line-through' : ''}`}>
                      {ing?.name ?? i.ingredientId}
                      {i.optional && <span className="ml-1.5 text-xs text-ink-500">(facultatif)</span>}
                    </span>
                    <span className="tnum shrink-0 text-right text-sm font-semibold text-ink-700">{scaleForDisplay(i.quantity, i.unit, factor)}</span>
                  </li>
                );
              })}
            </ul>
            {omit.length > 0 && <p className="mt-2 text-sm text-terra-700">Barré : ingrédient facultatif retiré selon vos préférences.</p>}
            <Button variant="secondary" className="mt-4 w-full print:hidden" onClick={addIngredients}>
              <ShoppingBasket className="h-4 w-4" aria-hidden /> Ajouter les ingrédients aux courses
            </Button>

            <div className="mt-6 rounded-panel bg-terra-50 p-5">
              <h3 className="flex items-center gap-2 font-bold"><AlertTriangle className="h-4 w-4 text-terra-700" aria-hidden /> Allergènes</h3>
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
              <p className="mt-3 text-[13px] leading-relaxed text-ink-700">
                Information générée automatiquement à partir de la liste d’ingrédients, non validée à ce stade. Elle ne tient pas compte des
                contaminations croisées ni de la composition exacte des produits industriels (bouillons, sauces, pains). Vérifiez toujours les
                étiquettes en cas d’allergie.
              </p>
            </div>

            {cost && (
              <div className="mt-6 rounded-panel bg-sand p-5">
                <h3 className="flex items-center gap-2 font-bold"><Wallet className="h-4 w-4 text-olive-600" aria-hidden /> Coût estimé avec vos prix</h3>
                {cost.amount > 0 || cost.complete ? (
                  <p className="mt-2 text-sm">
                    {cost.complete ? 'Environ ' : 'Au moins '}<strong className="tnum">{formatMoney(cost.amount, app.currency!)}</strong> pour {people} personnes,
                    d’après les prix que vous avez saisis.
                  </p>
                ) : null}
                {!cost.complete && (
                  <p className="mt-1 text-sm text-ink-500">
                    Prix non renseigné pour : {cost.missing.slice(0, 6).map((m) => INGREDIENT_MAP[m]?.name ?? m).join(', ')}
                    {cost.missing.length > 6 ? '…' : '.'}{' '}
                    <Link to="/app/compte#prix" className="font-semibold text-olive-700 underline underline-offset-2">Saisir mes prix</Link>
                  </p>
                )}
              </div>
            )}
          </section>

          <section aria-labelledby="etapes">
            <h2 id="etapes" className="mb-1 text-2xl font-extrabold text-olive-800">Préparation</h2>
            <p className="mb-4 text-sm text-ink-500">Touchez une étape pour la marquer comme faite.</p>
            <ol className="space-y-2">
              {r.steps.map((s, k) => (
                <li key={k}>
                  <button
                    type="button"
                    onClick={() => setDone((d) => { const n = new Set(d); if (n.has(k)) n.delete(k); else n.add(k); return n; })}
                    className={`press flex w-full gap-4 rounded-panel p-4 text-left transition-[background-color,opacity] duration-200 sm:p-5 ${done.has(k) ? 'bg-sand/60 opacity-60' : 'bg-white'}`}
                    aria-pressed={done.has(k)}
                  >
                    <span className={`tnum grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-extrabold ${done.has(k) ? 'bg-olive-500 text-white' : 'bg-sand text-olive-800'}`}>
                      {done.has(k) ? <Check className="h-4 w-4" aria-label="Faite" /> : k + 1}
                    </span>
                    <span className="leading-relaxed">{s}</span>
                  </button>
                </li>
              ))}
            </ol>
            <Notice className="mt-5" tone="warn">
              Recette de démonstration en attente de validation éditoriale : quantités, durées et étapes peuvent évoluer.
            </Notice>
            <GoodToKnow recipe={r} />
          </section>
        </div>
      )}

      <section aria-labelledby="ma-note" className="mt-12 grid gap-6 rounded-photo bg-white p-5 sm:p-7 lg:grid-cols-[1fr_1.4fr] print:hidden">
        <div>
          <h2 id="ma-note" className="text-xl font-extrabold text-olive-800">Ma note</h2>
          <p className="mt-1 text-sm text-ink-500">Privée : visible seulement par vous.</p>
          <RatingStars value={app.notes[r.id]?.rating ?? null} onChange={(rating) => app.setNote(r.id, { rating })} />
        </div>
        <Field label="Note personnelle" htmlFor="recipe-note" hint="Vos ajustements : un peu moins de piment, cuisson plus longue…">
          <Textarea
            id="recipe-note"
            rows={3}
            maxLength={1000}
            defaultValue={app.notes[r.id]?.note ?? ''}
            onBlur={(e) => { if (e.target.value !== (app.notes[r.id]?.note ?? '')) { app.setNote(r.id, { note: e.target.value }); toast('Note enregistrée.', 'success'); } }}
          />
        </Field>
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-500 print:hidden">
        <p>
          {r.authorName ?? 'Équipe MonMenu'}
          {r.updatedAt ? `, mise à jour le ${formatDay(r.updatedAt.slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}.
          {' '}Statut : {r.editorialStatus === 'validated' ? 'recette validée' : 'en cours de validation éditoriale'}.
        </p>
        <button type="button" onClick={() => setReporting(true)} className="press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 font-semibold text-ink-700 hover:bg-sand">
          <Flag className="h-4 w-4" aria-hidden /> Signaler une erreur
        </button>
      </div>

      {similar.length > 0 && (
        <section aria-labelledby="similaires" className="mt-14 print:hidden">
          <h2 id="similaires" className="mb-4 text-2xl font-extrabold text-olive-800">Plats similaires</h2>
          <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            {similar.map((x) => (
              <div key={x.id} className="w-[44%] shrink-0 snap-start sm:w-auto">
                <RecipeCard recipe={x} compact />
              </div>
            ))}
          </div>
        </section>
      )}

      <ReportError open={reporting} onClose={() => setReporting(false)} recipe={r} />

      <AddToPlan open={adding} onClose={() => setAdding(false)} recipeId={r.id} defaultSlot={r.slots[0] ?? 'lunch'} />
    </article>
  );
}

function Stat({ icon: Icon, label, value, sub }: { icon: typeof Clock; label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0 px-3 sm:px-4">
      <dt className="flex items-center gap-1 text-xs font-semibold text-ink-500"><Icon className="h-3.5 w-3.5" aria-hidden />{label}</dt>
      <dd className="tnum mt-1 font-bold text-ink">{value}</dd>
      {sub && <dd className="text-xs text-ink-500">{sub}</dd>}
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
        <EmptyState title="Aucun menu en cours" action={<Link to="/app/menus" className={btn('primary')}>Composer un menu</Link>}>
          Composez d’abord un menu de la semaine, puis placez-y cette recette au jour de votre choix.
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
              toast('Recette placée dans le menu.', 'success');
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

function GoodToKnow({ recipe: r }: { recipe: Recipe }) {
  const storage = storageAdvice(r);
  const equipment = (r.equipment ?? []).map((e) => e.split('|').map((x) => EQUIPMENT_LABEL[x as EquipmentId] ?? x).join(' ou '));
  return (
    <div className="mt-8 space-y-5">
      <h2 className="text-xl font-extrabold text-olive-800">Bon à savoir</h2>
      {r.history && (
        <div>
          <h3 className="font-bold">Histoire du plat</h3>
          <p className="mt-1 leading-relaxed text-ink-700">{r.history}</p>
        </div>
      )}
      <div>
        <h3 className="font-bold">Matériel</h3>
        <p className="mt-1 text-ink-700">{equipment.length ? `Ustensiles courants, plus : ${equipment.join(', ').toLowerCase()}.` : 'Ustensiles courants : une marmite ou une poêle, un couteau, une planche.'}</p>
      </div>
      <div>
        <h3 className="font-bold">Conservation et réchauffage</h3>
        <p className="mt-1 leading-relaxed text-ink-700">{storage.text}</p>
        {storage.general && <p className="mt-1 text-xs text-ink-500">Conseil général d’hygiène alimentaire, pas spécifique à cette recette.</p>}
      </div>
    </div>
  );
}

function RatingStars({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div className="mt-3 flex items-center gap-1" role="group" aria-label="Ma note sur 5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value !== null && n <= value}
          aria-label={`${n} sur 5`}
          onClick={() => onChange(value === n ? null : n)}
          className="press grid h-11 w-11 place-items-center rounded-full hover:bg-sand"
        >
          <Star className={`h-6 w-6 ${value !== null && n <= value ? 'fill-terra-500 text-terra-600' : 'text-ink-500'}`} aria-hidden />
        </button>
      ))}
    </div>
  );
}

function ReportError({ open, onClose, recipe }: { open: boolean; onClose: () => void; recipe: Recipe }) {
  const { repo } = useContent();
  const { session } = useAuth();
  const toast = useToast();
  const [name, setName] = useState('');
  const [replyTo, setReplyTo] = useState(session?.email ?? '');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const available = isSupabaseConfigured && repo.mode === 'supabase';

  const send = async () => {
    setError(null);
    if (!name.trim()) return setError('Indiquez votre prénom ou votre nom.');
    if (replyTo.trim().length < 3) return setError('Indiquez un e-mail ou un numéro pour qu’on puisse vous répondre.');
    if (message.trim().length < SUPPORT_LIMITS.messageMin) return setError('Décrivez l’erreur en quelques mots (10 caractères au moins).');
    if (!consent) return setError('Cochez la case pour accepter que vos coordonnées servent à vous répondre.');
    setSending(true);
    try {
      await repo.sendSupportRequest({ name, replyTo, topic: 'contenu', message: `Recette « ${recipe.name} » (${recipe.id}) : ${message}` });
      toast('Signalement envoyé. Merci, l’équipe va vérifier la recette.', 'success');
      setMessage('');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'L’envoi a échoué. Réessayez.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Signaler une erreur">
      {!available ? (
        <div className="space-y-4">
          <p>Dans cette version de démonstration, les signalements ne peuvent pas être envoyés depuis l’application.</p>
          <Link to="/contact" className={btn('primary')} onClick={onClose}>Voir les autres moyens de contact</Link>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-ink-700">Une quantité, une étape, une photo qui ne correspond pas au plat ? Dites-nous ce qui ne va pas.</p>
          <Field label="Votre nom" htmlFor="rep-name"><Input id="rep-name" value={name} maxLength={SUPPORT_LIMITS.name} autoComplete="name" onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="E-mail ou WhatsApp pour vous répondre" htmlFor="rep-reply"><Input id="rep-reply" value={replyTo} maxLength={SUPPORT_LIMITS.replyTo} onChange={(e) => setReplyTo(e.target.value)} /></Field>
          <Field label="L’erreur" htmlFor="rep-msg"><Textarea id="rep-msg" rows={4} value={message} maxLength={1500} onChange={(e) => setMessage(e.target.value)} /></Field>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-olive-500" />
            J’accepte que ces coordonnées servent uniquement à me répondre au sujet de ce signalement.
          </label>
          {error && <p role="alert" className="text-sm font-semibold text-terra-700">{error}</p>}
          <Button className="w-full" disabled={sending} onClick={send}>{sending ? 'Envoi…' : 'Envoyer le signalement'}</Button>
        </div>
      )}
    </Sheet>
  );
}
