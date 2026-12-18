import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wand2, RefreshCw, Save, Printer, Share2, ShoppingBasket, Trash2, FolderOpen, MessageCircle, Lock, AlertTriangle, Wallet } from 'lucide-react';
import { useApp, useContent, useToast } from '../state/AppProvider';
import { useBuildShoppingList, useGeneratorBase, usePlanActions } from '../state/hooks';
import { generatePlan, budgetReport, type BudgetReport } from '../lib/generator';
import { SLOTS, SLOT_LABEL } from '../data/reference';
import { addDays, formatDay, newSeed, todayISO } from '../lib/util';
import { MealCard } from '../components/MealCard';
import { RecipePicker } from '../components/RecipePicker';
import { Button, Card, Chip, EmptyState, Field, Input, Notice, PageHeader } from '../components/ui';
import { planToText, shareText, whatsappLink } from '../lib/share';
import { formatMoney } from '../lib/money';
import type { MealPlan, MealSlot } from '../lib/types';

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
  const app = useApp();
  const toast = useToast();
  const nav = useNavigate();
  const { recipeMap } = useContent();
  const base = useGeneratorBase();
  const actions = usePlanActions('currentPlan');
  const buildList = useBuildShoppingList();
  const [days, setDays] = useState(app.currentPlan?.days.length && [1, 7, 30].includes(app.currentPlan.days.length) ? app.currentPlan.days.length : 7);
  const [start, setStart] = useState(app.currentPlan?.days[0]?.date ?? todayISO());
  const [slots, setSlots] = useState<MealSlot[]>(['breakfast', 'lunch', 'dinner']);
  const [issues, setIssues] = useState<string[]>([]);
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

  const generate = (keepLocks: boolean) => {
    if (!allowed) return;
    const sameShape = plan && plan.days.length === days && plan.days[0]?.date === start;
    const res = generatePlan({ ...base, days, startDate: start, seed: newSeed(), slots, previous: keepLocks && sameShape ? plan : null });
    const next = keepLocks && sameShape ? res.plan : { ...res.plan, saved: false };
    app.update({ currentPlan: next });
    if (next.saved) app.savePlan(next);
    setIssues(res.issues);
    setVisibleWeeks(1);
    toast(keepLocks && lockedCount ? `Menu régénéré : ${lockedCount} repas verrouillé(s) conservé(s).` : 'Nouveau menu généré.', 'success');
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
    <div className="mx-auto max-w-6xl">
      <PageHeader eyebrow="Planification" title="Mes menus" subtitle="Générez un menu à partir du catalogue, verrouillez les plats qui vous plaisent et régénérez le reste." />

      <div className="mb-6 inline-flex rounded-full bg-white p-1 shadow-card print:hidden" role="tablist">
        <button role="tab" aria-selected={tab === 'current'} onClick={() => setTab('current')} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === 'current' ? 'bg-olive-500 text-white' : 'text-ink-700'}`}>Menu en cours</button>
        <button role="tab" aria-selected={tab === 'saved'} onClick={() => setTab('saved')} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === 'saved' ? 'bg-olive-500 text-white' : 'text-ink-700'}`}>
          Enregistrés ({app.savedPlans.length})
        </button>
      </div>

      {tab === 'saved' ? (
        <SavedPlans onOpen={(p) => { app.update({ currentPlan: p }); setDays(p.days.length); setStart(p.days[0].date); setTab('current'); }} />
      ) : (
        <>
          <Card className="mb-6 p-5 sm:p-6 print:hidden">
            <div className="grid gap-5 md:grid-cols-[auto_auto_1fr]">
              <Field label="Durée">
                <div className="flex gap-2">
                  {DURATIONS.map((d) => (
                    <Chip key={d.days} active={days === d.days} onClick={() => setDays(d.days)}>
                      {d.label} {!app.has(d.feature) && <Lock className="h-3.5 w-3.5" aria-label="Premium" />}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="À partir du" htmlFor="start">
                <div className="flex gap-2">
                  <Input id="start" type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} className="w-auto py-2" />
                  <Button variant="ghost" size="sm" className="whitespace-nowrap" onClick={() => setStart(nextMonday())}>Lundi prochain</Button>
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
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-ink/[.06] pt-5">
              {allowed ? (
                <>
                  <Button onClick={() => generate(false)}><Wand2 className="h-4 w-4" /> Générer un nouveau menu</Button>
                  {plan && lockedCount > 0 && (
                    <Button variant="accent" onClick={() => generate(true)}>
                      <RefreshCw className="h-4 w-4" /> Régénérer les repas non verrouillés
                    </Button>
                  )}
                </>
              ) : (
                <Link to="/app/offres" className="inline-flex items-center gap-2 rounded-full bg-terra-50 px-4 py-2.5 text-sm font-semibold text-terra-700 ring-1 ring-terra-100">
                  <Lock className="h-4 w-4" /> La génération sur {duration.label} est incluse dans l’offre Premium
                </Link>
              )}
              <p className="text-sm text-ink-500">
                Pour {app.prefs.householdSize} pers. · <Link to="/app/compte" className="font-semibold text-olive-600">modifier mes préférences</Link>
              </p>
            </div>
          </Card>

          {issues.length > 0 && (
            <div className="mb-6 space-y-2">
              {issues.map((i) => (
                <Notice key={i} tone="warn">{i}</Notice>
              ))}
            </div>
          )}

          {!plan ? (
            <EmptyState icon={<Wand2 className="h-6 w-6" />} title="Aucun menu pour le moment">
              Choisissez une durée puis touchez « Générer un nouveau menu ».
            </EmptyState>
          ) : (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold">{plan.name}</h2>
                  <p className="text-sm text-ink-500">
                    {plan.householdSize} personne(s) · {lockedCount} repas verrouillé(s){plan.saved ? ' · enregistré' : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 print:hidden">
                  <Button variant="secondary" size="sm" onClick={() => { app.savePlan(plan); app.update({ currentPlan: { ...plan, saved: true } }); toast('Menu enregistré.', 'success'); }}>
                    <Save className="h-4 w-4" /> {plan.saved ? 'Enregistré' : 'Enregistrer'}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => (app.has('pdf_export') ? nav('/imprimer/menu') : nav('/app/offres'))}>
                    <Printer className="h-4 w-4" /> Imprimer / PDF {!app.has('pdf_export') && <Lock className="h-3.5 w-3.5" />}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={share}><Share2 className="h-4 w-4" /> Partager</Button>
                  <a href={whatsappLink(planToText(plan, recipeMap))} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-sm font-semibold ring-1 ring-ink/10 hover:bg-cream-100">
                    <MessageCircle className="h-4 w-4" /> WhatsApp
                  </a>
                  <Button size="sm" onClick={makeList}><ShoppingBasket className="h-4 w-4" /> Liste de courses</Button>
                </div>
              </div>

              {report && <BudgetBanner report={report} />}

              <div className="space-y-6">
                {plan.days.slice(0, plan.days.length > 7 ? visibleWeeks * 7 : 7).map((d, i) => (
                  <section key={d.date} aria-label={formatDay(d.date)}>
                    <h3 className="mb-2.5 text-sm font-bold uppercase tracking-wider text-ink-500">{formatDay(d.date)}</h3>
                    <div className="grid gap-2.5 md:grid-cols-3">
                      {SLOTS.map((s) => (
                        <MealCard
                          key={s}
                          variant="row"
                          slot={s}
                          item={d.meals[s]}
                          recipe={d.meals[s].recipeId ? recipeMap.get(d.meals[s].recipeId!) : undefined}
                          onReplace={() => actions.replace(i, s)}
                          onToggleLock={() => actions.lock(i, s)}
                          onPick={() => setPicking({ day: i, slot: s })}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
              {plan.days.length > visibleWeeks * 7 && (
                <div className="mt-6 text-center">
                  <Button variant="secondary" onClick={() => setVisibleWeeks((w) => w + 1)}>
                    Afficher la semaine suivante ({Math.min(plan.days.length - visibleWeeks * 7, 7)} jours)
                  </Button>
                </div>
              )}
            </>
          )}
        </>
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
    <div className={`mb-6 flex flex-wrap items-center gap-3 rounded-2xl p-4 text-sm ring-1 ${report.over ? 'bg-terra-50 ring-terra-100' : 'bg-olive-50 ring-olive-200'}`}>
      {report.over ? <AlertTriangle className="h-5 w-5 text-terra-600" /> : <Wallet className="h-5 w-5 text-olive-600" />}
      <p className="flex-1">
        Budget de la période : <strong>{formatMoney(report.periodBudget, report.currency)}</strong>.{' '}
        {report.pricedMeals > 0 ? (
          <>Coût estimé des {report.pricedMeals} repas chiffrés : <strong>{formatMoney(report.estimated, report.currency)}</strong>{report.over ? ' — au-dessus du budget.' : '.'} </>
        ) : null}
        {report.unpricedMeals > 0 && <>{report.unpricedMeals} repas ne peuvent pas être chiffrés faute de prix renseignés. </>}
      </p>
      <Link to="/app/compte#prix" className="font-semibold text-olive-700 underline-offset-2 hover:underline">Mes prix</Link>
    </div>
  );
}

function SavedPlans({ onOpen }: { onOpen: (p: MealPlan) => void }) {
  const app = useApp();
  const toast = useToast();
  if (!app.savedPlans.length) {
    return (
      <EmptyState icon={<FolderOpen className="h-6 w-6" />} title="Aucun menu enregistré">
        Touchez « Enregistrer » sur un menu pour le retrouver ici.
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {app.savedPlans.map((p) => (
        <Card key={p.id} className="flex items-center gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{p.name}</p>
            <p className="text-sm text-ink-500">{p.days.length} jour(s) · {p.householdSize} pers.</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => onOpen(p)}>Ouvrir</Button>
          <button type="button" aria-label={`Supprimer ${p.name}`} className="rounded-full p-2 text-ink-500 hover:bg-terra-50 hover:text-terra-700" onClick={() => { app.deletePlan(p.id); toast('Menu supprimé.'); }}>
            <Trash2 className="h-4 w-4" />
          </button>
        </Card>
      ))}
    </div>
  );
}
