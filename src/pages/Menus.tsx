import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wand2, RefreshCw, Save, Printer, Share2, ShoppingBasket, Trash2, FolderOpen, MessageCircle, Lock, AlertTriangle, Wallet, Copy, ArrowRightLeft, CircleSlash, ListPlus, Users } from 'lucide-react';
import { useApp, useContent, useToast } from '../state/AppProvider';
import { useBuildShoppingList, useGeneratorBase, usePlanActions } from '../state/hooks';
import { generatePlan, budgetReport, duplicatePlan, recentRecipeIds, relaxPatch, RELAX_LABEL, type BudgetReport, type MealRef } from '../lib/generator';
import { SLOTS, SLOT_LABEL } from '../data/reference';
import { addDays, formatDay, newSeed, todayISO } from '../lib/util';
import { MealCard } from '../components/MealCard';
import { RecipePicker } from '../components/RecipePicker';
import { Button, Card, Chip, EmptyState, Field, Input, Notice, PageHeader, Select, Sheet, btn } from '../components/ui';
import { planToText, shareText, whatsappLink } from '../lib/share';
import { formatMoney } from '../lib/money';
import type { HouseholdPreferences, MealPlan, MealSlot, RelaxKey } from '../lib/types';
import { useSeo } from '../lib/seo';

const DURATIONS = [
  { days: 1, label: '1 jour', feature: 'daily_menu' as const },
  { days: 7, label: '7 jours', feature: 'generator_week' as const },
  { days: 30, label: '30 jours', feature: 'generator_month' as const },
];

function nextMonday(): string {
  const d = new Date();
  const delta = (8 - d.getDay()) % 7 || 7;
  return addDays(todayISO(), delta);
}

export default function Menus() {
  useSeo({ title: 'Mes menus', description: 'Votre menu de la semaine, repas par repas.', noindex: true });
  const app = useApp();
  const toast = useToast();
  const nav = useNavigate();
  const { recipeMap } = useContent();
  const base = useGeneratorBase();
  const actions = usePlanActions('currentPlan');
  const buildList = useBuildShoppingList();
  const [days, setDays] = useState(app.currentPlan?.days.length && [1, 7, 30].includes(app.currentPlan.days.length) ? app.currentPlan.days.length : app.prefs.planDays);
  const [start, setStart] = useState(app.currentPlan?.days[0]?.date ?? todayISO());
  const [slots, setSlots] = useState<MealSlot[]>(app.prefs.mealSlots.length ? app.prefs.mealSlots : ['breakfast', 'lunch', 'dinner']);
  const [issues, setIssues] = useState<string[]>([]);
  const [relaxKeys, setRelaxKeys] = useState<RelaxKey[]>([]);
  const [more, setMore] = useState<MealRef | null>(null);
  const [tab, setTab] = useState<'current' | 'saved'>('current');
  const [picking, setPicking] = useState<{ day: number; slot: MealSlot } | null>(null);
  const [visibleWeeks, setVisibleWeeks] = useState(1);
  const plan = app.currentPlan;
  const lockedCount = plan?.days.reduce((n, d) => n + SLOTS.filter((s) => d.meals[s].locked).length, 0) ?? 0;
  const duration = DURATIONS.find((d) => d.days === days)!;
  const allowed = app.has(duration.feature);

  const report: BudgetReport | null = useMemo(
    () => (plan ? budgetReport(plan, { prefs: app.prefs, prices: app.prices, currency: app.currency }, recipeMap) : null),
    [plan, app.prefs, app.prices, app.currency, recipeMap],
  );

  const generate = (keepLocks: boolean, prefs: HouseholdPreferences = app.prefs, message?: string) => {
    if (!allowed) return;
    const sameShape = plan && plan.days.length === days && plan.days[0]?.date === start;
    const recent = recentRecipeIds([app.currentPlan, app.dailyPlan, ...app.savedPlans], start);
    const res = generatePlan({
      ...base, prefs, days, startDate: start, seed: newSeed(), slots, previous: keepLocks && sameShape ? plan : null, recentRecipeIds: recent,
    });
    const next = keepLocks && sameShape ? { ...res.plan, householdSize: plan!.householdSize } : { ...res.plan, saved: false };
    app.update({ currentPlan: next });
    if (next.saved) app.savePlan(next);
    setIssues(res.issues);
    setRelaxKeys(res.relax);
    setVisibleWeeks(1);
    toast(message ?? (keepLocks && lockedCount ? `Menu mis à jour : ${lockedCount} plat${lockedCount > 1 ? 's' : ''} gardé${lockedCount > 1 ? 's' : ''}.` : 'Menu composé.'), 'success');
  };

  /** Assouplit une contrainte puis recompose les repas non gardés. */
  const relax = (key: RelaxKey) => {
    const patch = relaxPatch(key, app.prefs);
    if (!patch) return;
    const prefs = { ...app.prefs, ...patch };
    app.setPrefs(patch);
    generate(true, prefs, `${RELAX_LABEL[key]} : c’est fait, le menu est recomposé.`);
  };

  const share = async () => {
    if (!plan) return;
    const r = await shareText(plan.name, planToText(plan, recipeMap));
    if (r === 'copied') toast('Menu copié : collez-le dans votre messagerie.', 'success');
    if (r === 'failed') toast('Le partage n’est pas disponible sur cet appareil.', 'error');
  };

  const makeList = () => {
    if (!plan) return;
    if (!app.has('shopping_list')) return nav('/app/offres');
    buildList(plan);
    toast('Liste de courses mise à jour.', 'success');
    nav('/app/courses');
  };

  return (
    <div>
      <PageHeader title="La semaine" subtitle="Composez un menu, gardez les plats qui vous plaisent et laissez MonMenu proposer le reste." />

      <div className="mb-6 inline-flex rounded-full bg-sand p-1 print:hidden" role="tablist" aria-label="Menus">
        <button role="tab" aria-selected={tab === 'current'} onClick={() => setTab('current')} className={`press h-11 rounded-full px-4 text-sm font-semibold transition-colors duration-150 ${tab === 'current' ? 'bg-white text-ink' : 'text-ink-700'}`}>Menu en cours</button>
        <button role="tab" aria-selected={tab === 'saved'} onClick={() => setTab('saved')} className={`press h-11 rounded-full px-4 text-sm font-semibold transition-colors duration-150 ${tab === 'saved' ? 'bg-white text-ink' : 'text-ink-700'}`}>
          Enregistrés <span className="tnum">({app.savedPlans.length})</span>
        </button>
      </div>

      {tab === 'saved' ? (
        <SavedPlans
          onOpen={(p) => { app.update({ currentPlan: p }); setDays(p.days.length); setStart(p.days[0].date); setTab('current'); }}
          onDuplicate={(p) => {
            const startDate = p.days.length >= 7 ? nextMonday() : todayISO();
            const copy = duplicatePlan(p, startDate);
            app.update({ currentPlan: copy });
            setDays(copy.days.length);
            setStart(startDate);
            setTab('current');
            toast(`Menu copié à partir du ${formatDay(startDate)}.`, 'success');
          }}
        />
      ) : (
        <>
          <Card tone="sand" className="mb-8 p-5 sm:p-6 print:hidden">
            <div className="grid gap-5 lg:grid-cols-[auto_auto_1fr]">
              <Field label="Durée">
                <div className="flex flex-wrap gap-2">
                  {DURATIONS.map((d) => (
                    <Chip key={d.days} active={days === d.days} onClick={() => setDays(d.days)}>
                      {d.label} {!app.has(d.feature) && <Lock className="h-3.5 w-3.5" aria-label="Offre Premium" />}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="À partir du" htmlFor="start">
                <div className="flex flex-wrap gap-2">
                  <Input id="start" type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} className="w-auto" />
                  <Button variant="ghost" onClick={() => setStart(nextMonday())}>Lundi prochain</Button>
                </div>
              </Field>
              <Field label="Repas à générer">
                <div className="flex flex-wrap gap-2">
                  {SLOTS.map((s) => (
                    <Chip key={s} active={slots.includes(s)} onClick={() => setSlots((cur) => (cur.includes(s) ? (cur.length > 1 ? cur.filter((x) => x !== s) : cur) : [...cur, s]))}>
                      {SLOT_LABEL[s]}
                    </Chip>
                  ))}
                </div>
              </Field>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-ink/10 pt-5">
              {allowed ? (
                <>
                  <Button size="lg" onClick={() => generate(false)}><Wand2 className="h-5 w-5" aria-hidden /> Composer le menu</Button>
                  {plan && lockedCount > 0 && (
                    <Button size="lg" variant="accent" onClick={() => generate(true)}>
                      <RefreshCw className="h-5 w-5" aria-hidden /> Changer les autres plats
                    </Button>
                  )}
                </>
              ) : (
                <Link to="/app/offres" className="press inline-flex min-h-12 items-center gap-2 rounded-full bg-terra-50 px-4 text-sm font-semibold text-terra-700">
                  <Lock className="h-4 w-4" aria-hidden /> Les menus sur {duration.label} font partie de Premium : voir les offres
                </Link>
              )}
              <p className="text-sm text-ink-500">
                Pour {app.prefs.householdSize} personne{app.prefs.householdSize > 1 ? 's' : ''}. <Link to="/app/compte" className="font-semibold text-olive-700 underline underline-offset-2">Modifier mes préférences</Link>
              </p>
            </div>
          </Card>

          {issues.length > 0 && (
            <div className="mb-6 space-y-2">
              {issues.map((i) => (
                <Notice key={i} tone="warn">{i}</Notice>
              ))}
              {relaxKeys.some((k) => RELAX_LABEL[k]) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {relaxKeys.filter((k) => RELAX_LABEL[k]).map((k) => (
                    <Button key={k} variant="secondary" size="sm" onClick={() => relax(k)}>{RELAX_LABEL[k]}</Button>
                  ))}
                  <Link to="/app/compte" className={btn('ghost', 'sm')}>Revoir mes préférences</Link>
                </div>
              )}
            </div>
          )}

          {!plan ? (
            <EmptyState icon={<Wand2 className="h-6 w-6" />} title="Pas encore de menu">
              Choisissez une durée et les repas voulus, puis touchez « Composer le menu ».
            </EmptyState>
          ) : (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-extrabold text-olive-800">{plan.name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <div className="flex items-center rounded-full bg-sand print:hidden">
                      <button type="button" className="press h-11 w-11 rounded-full text-lg font-bold disabled:opacity-40" aria-label="Une personne de moins pour ce menu" disabled={plan.householdSize <= 1} onClick={() => actions.setPeople(plan.householdSize - 1)}>−</button>
                      <span className="tnum flex min-w-[3.25rem] items-center justify-center gap-1 text-sm font-bold" aria-live="polite"><Users className="h-4 w-4" aria-hidden />{plan.householdSize}<span className="sr-only"> personne{plan.householdSize > 1 ? 's' : ''}</span></span>
                      <button type="button" className="press h-11 w-11 rounded-full text-lg font-bold disabled:opacity-40" aria-label="Une personne de plus pour ce menu" disabled={plan.householdSize >= 30} onClick={() => actions.setPeople(plan.householdSize + 1)}>+</button>
                    </div>
                    <p className="tnum text-sm text-ink-500">
                      Pour {plan.householdSize} personne{plan.householdSize > 1 ? 's' : ''}{lockedCount > 0 ? `, ${lockedCount} plat${lockedCount > 1 ? 's' : ''} gardé${lockedCount > 1 ? 's' : ''}` : ''}{plan.saved ? ', enregistré' : ''}.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 print:hidden">
                  <Button variant="secondary" size="sm" onClick={() => { app.savePlan(plan); app.update({ currentPlan: { ...plan, saved: true } }); toast('Menu enregistré.', 'success'); }}>
                    <Save className="h-4 w-4" aria-hidden /> {plan.saved ? 'Enregistré' : 'Enregistrer'}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => (app.has('pdf_export') ? nav('/imprimer/menu') : nav('/app/offres'))}>
                    <Printer className="h-4 w-4" aria-hidden /> Imprimer {!app.has('pdf_export') && <Lock className="h-3.5 w-3.5" aria-label="Offre Premium" />}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={share}><Share2 className="h-4 w-4" aria-hidden /> Partager</Button>
                  <a href={whatsappLink(planToText(plan, recipeMap))} target="_blank" rel="noreferrer" className={btn('secondary', 'sm')}>
                    <MessageCircle className="h-4 w-4" aria-hidden /> Envoyer sur WhatsApp
                  </a>
                  <Button size="sm" onClick={makeList}><ShoppingBasket className="h-4 w-4" aria-hidden /> Faire la liste de courses</Button>
                </div>
              </div>

              {report && <BudgetBanner report={report} />}

              <div className="space-y-8">
                {plan.days.slice(0, plan.days.length > 7 ? visibleWeeks * 7 : 7).map((d, i) => (
                  <section key={d.date} aria-label={formatDay(d.date)}>
                    <h3 className="mb-3 text-lg font-bold first-letter:uppercase text-ink">{formatDay(d.date)}</h3>
                    <div className="grid gap-2 md:grid-cols-3 md:gap-3">
                      {SLOTS.map((s) => (
                        <MealCard
                          key={s}
                          variant="row"
                          slot={s}
                          item={d.meals[s]}
                          recipe={d.meals[s].recipeId ? recipeMap.get(d.meals[s].recipeId!) : undefined}
                          onReplace={() => actions.replace(i, s)}
                          onToggleLock={() => actions.lock(i, s)}
                          onPick={d.meals[s].recipeId ? undefined : () => setPicking({ day: i, slot: s })}
                          onMore={() => setMore({ day: i, slot: s })}
                          onRelax={d.meals[s].relax && RELAX_LABEL[d.meals[s].relax!] ? () => relax(d.meals[s].relax!) : undefined}
                          relaxLabel={d.meals[s].relax ? RELAX_LABEL[d.meals[s].relax!] : undefined}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
              {plan.days.length > visibleWeeks * 7 && (
                <div className="mt-8">
                  <Button variant="secondary" onClick={() => setVisibleWeeks((w) => w + 1)}>
                    Voir les {Math.min(plan.days.length - visibleWeeks * 7, 7)} jours suivants
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {more && plan && (
        <MealActions
          plan={plan}
          at={more}
          onClose={() => setMore(null)}
          onPick={() => { setPicking(more); setMore(null); }}
          onMove={(to) => { actions.move(more, to); setMore(null); toast('Repas déplacé.', 'success'); }}
          onCopy={(to) => { actions.copy(more, to); setMore(null); toast('Repas copié.', 'success'); }}
          onRemove={() => { actions.remove(more); setMore(null); toast('Repas retiré du menu.'); }}
        />
      )}

      {picking && (
        <RecipePicker
          open
          slot={picking.slot}
          onClose={() => setPicking(null)}
          onPick={(id) => {
            actions.pick(picking.day, picking.slot, id);
            setPicking(null);
          }}
        />
      )}
    </div>
  );
}

function BudgetBanner({ report }: { report: BudgetReport }) {
  return (
    <div className={`mb-8 flex flex-wrap items-start gap-3 rounded-panel p-4 text-sm ${report.over ? 'bg-terra-50' : 'bg-olive-50'}`}>
      {report.over ? <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-terra-700" aria-hidden /> : <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-olive-600" aria-hidden />}
      <p className="min-w-0 flex-1 tnum">
        Budget de la période : <strong>{formatMoney(report.periodBudget, report.currency)}</strong>.{' '}
        {report.pricedMeals > 0 ? (
          <>Coût estimé des {report.pricedMeals} repas chiffrés : <strong>{formatMoney(report.estimated, report.currency)}</strong>{report.over ? ', au-dessus du budget.' : '.'} </>
        ) : null}
        {report.unpricedMeals > 0 && <>{report.unpricedMeals} repas ne {report.unpricedMeals > 1 ? 'peuvent' : 'peut'} pas être chiffré{report.unpricedMeals > 1 ? 's' : ''} : il manque des prix. </>}
      </p>
      <Link to="/app/compte#prix" className="font-semibold text-olive-700 underline underline-offset-2">Saisir mes prix</Link>
    </div>
  );
}

function SavedPlans({ onOpen, onDuplicate }: { onOpen: (p: MealPlan) => void; onDuplicate: (p: MealPlan) => void }) {
  const app = useApp();
  const toast = useToast();
  if (!app.savedPlans.length) {
    return (
      <EmptyState icon={<FolderOpen className="h-6 w-6" />} title="Aucun menu enregistré">
        Les menus que vous enregistrez restent ici, pour les réutiliser une autre semaine. Touchez « Enregistrer » au-dessus d’un menu.
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {app.savedPlans.map((p) => (
        <Card key={p.id} tone="sand" className="flex items-center gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{p.name}</p>
            <p className="tnum text-sm text-ink-500">{p.days.length} jour{p.days.length > 1 ? 's' : ''}, {p.householdSize} personne{p.householdSize > 1 ? 's' : ''}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => onOpen(p)}>Ouvrir</Button>
          <button type="button" aria-label={`Réutiliser ${p.name} sur une nouvelle période`} title="Réutiliser sur une nouvelle période" className="press grid h-11 w-11 place-items-center rounded-full text-ink-700 hover:bg-white" onClick={() => onDuplicate(p)}>
            <Copy className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" aria-label={`Supprimer ${p.name}`} className="press grid h-11 w-11 place-items-center rounded-full text-ink-500 hover:bg-terra-50 hover:text-terra-700" onClick={() => { app.deletePlan(p.id); toast('Menu supprimé.'); }}>
            <Trash2 className="h-4 w-4" />
          </button>
        </Card>
      ))}
    </div>
  );
}

const SLOT_ORDER: MealSlot[] = ['breakfast', 'lunch', 'dinner'];

/** Autres actions sur un repas : choisir, déplacer (échange), copier, retirer. */
function MealActions({ plan, at, onClose, onPick, onMove, onCopy, onRemove }: {
  plan: MealPlan; at: MealRef; onClose: () => void; onPick: () => void;
  onMove: (to: MealRef) => void; onCopy: (to: MealRef) => void; onRemove: () => void;
}) {
  const { recipeMap } = useContent();
  const [mode, setMode] = useState<'menu' | 'move' | 'copy'>('menu');
  const [day, setDay] = useState(at.day);
  const [slot, setSlot] = useState<MealSlot>(at.slot);
  const item = plan.days[at.day]?.meals[at.slot];
  const name = item?.recipeId ? recipeMap.get(item.recipeId)?.name : undefined;
  const target = plan.days[day]?.meals[slot];
  const targetName = target?.recipeId ? recipeMap.get(target.recipeId)?.name : undefined;
  const same = day === at.day && slot === at.slot;
  const row = 'press flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left font-semibold hover:bg-sand disabled:opacity-40';
  return (
    <Sheet open onClose={onClose} title={name ?? SLOT_LABEL[at.slot]}>
      <p className="-mt-2 mb-4 text-sm text-ink-500 first-letter:uppercase">{SLOT_LABEL[at.slot]}, {formatDay(plan.days[at.day].date)}</p>
      {mode === 'menu' ? (
        <div className="space-y-1">
          <button type="button" className={row} onClick={onPick}><ListPlus className="h-5 w-5 text-olive-600" aria-hidden /> Choisir une autre recette</button>
          <button type="button" className={row} onClick={() => setMode('move')}><ArrowRightLeft className="h-5 w-5 text-olive-600" aria-hidden /> Déplacer vers un autre repas</button>
          <button type="button" className={row} disabled={!item?.recipeId} onClick={() => setMode('copy')}><Copy className="h-5 w-5 text-olive-600" aria-hidden /> Copier vers un autre jour</button>
          <button type="button" className={`${row} text-terra-700`} disabled={item?.removed} onClick={onRemove}><CircleSlash className="h-5 w-5" aria-hidden /> Retirer ce repas du menu</button>
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="Jour" htmlFor="meal-day">
            <Select id="meal-day" value={day} onChange={(e) => setDay(Number(e.target.value))}>
              {plan.days.map((d, i) => <option key={d.date} value={i}>{formatDay(d.date)}</option>)}
            </Select>
          </Field>
          <Field label="Repas" htmlFor="meal-slot">
            <Select id="meal-slot" value={slot} onChange={(e) => setSlot(e.target.value as MealSlot)}>
              {SLOT_ORDER.map((s) => <option key={s} value={s}>{SLOT_LABEL[s]}</option>)}
            </Select>
          </Field>
          {!same && (
            <p className="text-sm text-ink-700">
              {mode === 'move'
                ? targetName ? `« ${targetName} » prendra la place libérée : les deux repas sont échangés.` : 'Le repas sera placé à cet endroit.'
                : targetName ? `« ${targetName} » sera remplacé par la copie.` : 'Une copie sera placée à cet endroit.'}
            </p>
          )}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setMode('menu')}>Retour</Button>
            <Button className="flex-1" disabled={same} onClick={() => (mode === 'move' ? onMove({ day, slot }) : onCopy({ day, slot }))}>
              {mode === 'move' ? 'Déplacer ici' : 'Copier ici'}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
