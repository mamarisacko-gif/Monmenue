import { useState } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp, useContent } from '../state/AppProvider';
import { Button, EmptyState, LockedPanel, Logo, ButtonLink } from '../components/ui';
import { SLOT_LABEL, SLOTS, SHELF_LABEL, CUISINE_LABEL } from '../data/reference';
import { INGREDIENT_MAP } from '../data/ingredients';
import { formatDay, formatMinutes } from '../lib/util';
import { ingredientsToOmit, totalMinutes } from '../lib/recipeUtils';
import { formatQuantity, scaleForDisplay } from '../lib/units';
import { groupByShelf } from '../lib/shopping';
import type { MealSlot } from '../lib/types';
import { useSeo } from '../lib/seo';

/** Vue imprimable du menu (impression ou « Enregistrer au format PDF » du navigateur). */
export default function PrintMenu() {
  useSeo({ title: 'Menu à imprimer', description: 'Version imprimable de votre menu de la semaine.', noindex: true });
  const app = useApp();
  const { recipeMap } = useContent();
  const nav = useNavigate();
  const [withRecipes, setWithRecipes] = useState(true);
  const [withList, setWithList] = useState(Boolean(app.shoppingList?.items.length));
  const plan = app.currentPlan;

  if (!app.has('pdf_export')) return <div className="p-6"><LockedPanel title="Export PDF">L’export PDF est inclus dans les offres Premium et Famille.</LockedPanel></div>;
  if (!plan) {
    return (
      <div className="p-6">
        <EmptyState title="Aucun menu à imprimer" action={<ButtonLink to="/app/menus">Créer un menu</ButtonLink>}>Générez d’abord un menu.</EmptyState>
      </div>
    );
  }

  const slots = SLOTS.filter((s) => plan.days.some((d) => d.meals[s]?.recipeId));
  const usedIds = [...new Set(plan.days.flatMap((d) => slots.map((s) => d.meals[s].recipeId)).filter((x): x is string => Boolean(x)))];
  const factorFor = (servings: number) => plan.householdSize / servings;

  return (
    <div className="min-h-dvh bg-white text-ink">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-ink/10 bg-cream px-4 py-3 print:hidden">
        <Button variant="ghost" size="sm" onClick={() => nav(-1)}><ArrowLeft className="h-4 w-4" /> Retour</Button>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-olive-500" checked={withRecipes} onChange={(e) => setWithRecipes(e.target.checked)} /> Fiches recettes</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-olive-500" checked={withList} disabled={!app.shoppingList?.items.length} onChange={(e) => setWithList(e.target.checked)} /> Liste de courses</label>
        <Button size="sm" className="ml-auto" onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer / PDF</Button>
        <p className="w-full text-xs text-ink-500">Pour obtenir un PDF, choisissez « Enregistrer au format PDF » comme imprimante.</p>
      </div>

      <article className="mx-auto max-w-4xl px-6 py-8 print:max-w-none print:p-0">
        <header className="mb-6 flex items-end justify-between border-b-2 border-olive-500 pb-4">
          <div>
            <h1 className="text-2xl font-extrabold">{plan.name}</h1>
            <p className="text-sm text-ink-500">{plan.days.length} jour{plan.days.length > 1 ? 's' : ''}, {plan.householdSize} personne{plan.householdSize > 1 ? 's' : ''}</p>
          </div>
          <Logo />
        </header>

        <div className="overflow-x-auto print:overflow-visible" tabIndex={0} role="region" aria-label="Tableau du menu, faire défiler horizontalement sur petit écran">
        <table className="w-full min-w-[34rem] border-collapse text-sm print:min-w-0">
          <thead>
            <tr className="bg-olive-50 text-left">
              <th className="border border-ink/10 p-2">Jour</th>
              {slots.map((s) => <th key={s} className="border border-ink/10 p-2">{SLOT_LABEL[s]}</th>)}
            </tr>
          </thead>
          <tbody>
            {plan.days.map((d) => (
              <tr key={d.date} className="break-inside-avoid">
                <td className="border border-ink/10 p-2 font-semibold capitalize">{formatDay(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                {slots.map((s: MealSlot) => {
                  const r = d.meals[s].recipeId ? recipeMap.get(d.meals[s].recipeId!) : undefined;
                  return <td key={s} className="border border-ink/10 p-2">{r ? r.name : <span className="text-ink-300">—</span>}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
        </div>

        {withList && app.shoppingList && (
          <section className="mt-10 break-before-page">
            <h2 className="mb-3 text-xl font-extrabold">Liste de courses</h2>
            <div className="columns-2 gap-8 text-sm">
              {groupByShelf(app.shoppingList.items).map((g) => (
                <div key={g.category} className="mb-4 break-inside-avoid">
                  <h3 className="mb-1 font-bold text-olive-700">{SHELF_LABEL[g.category]}</h3>
                  <ul>
                    {g.items.map((i) => (
                      <li key={i.id} className="flex gap-2 py-0.5"><span className="inline-block h-3.5 w-3.5 shrink-0 translate-y-0.5 rounded-sm border border-ink/40" />{i.label} — {formatQuantity(i.quantity, i.unit)}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {withRecipes && (
          <section className="mt-10">
            <h2 className="mb-1 text-xl font-extrabold break-before-page">Fiches recettes</h2>
            <p className="mb-4 text-xs text-ink-500">Quantités calculées pour {plan.householdSize} personne{plan.householdSize > 1 ? 's' : ''}. Recettes de démonstration en attente de validation éditoriale.</p>
            {usedIds.map((id) => {
              const r = recipeMap.get(id);
              if (!r) return null;
              const omit = new Set(ingredientsToOmit(r, app.prefs));
              const f = factorFor(r.servings);
              return (
                <div key={id} className="mb-6 break-inside-avoid border-t border-ink/10 pt-4">
                  <h3 className="text-lg font-bold">{r.name}</h3>
                  <p className="text-xs text-ink-500">{CUISINE_LABEL[r.cuisine]}, {formatMinutes(totalMinutes(r))}</p>
                  <div className="mt-2 grid gap-4 text-sm sm:grid-cols-[1fr_2fr] print:grid-cols-[1fr_2fr]">
                    <ul>
                      {r.ingredients.filter((i) => !omit.has(i.ingredientId)).map((i) => (
                        <li key={i.ingredientId}>{INGREDIENT_MAP[i.ingredientId]?.name ?? i.ingredientId} : {scaleForDisplay(i.quantity, i.unit, f)}{i.optional ? ' (facultatif)' : ''}</li>
                      ))}
                    </ul>
                    <ol className="list-decimal space-y-1 pl-5">{r.steps.map((s, k) => <li key={k}>{s}</li>)}</ol>
                  </div>
                  {omit.size > 0 && <p className="mt-1 text-xs text-ink-500">Ingrédients retirés selon vos préférences : {[...omit].map((o) => INGREDIENT_MAP[o]?.name ?? o).join(', ')}.</p>}
                </div>
              );
            })}
          </section>
        )}
        <footer className="mt-10 border-t border-ink/10 pt-3 text-xs text-ink-500">MonMenu — Ne vous demandez plus ce que vous allez cuisiner aujourd’hui.</footer>
      </article>
    </div>
  );
}
