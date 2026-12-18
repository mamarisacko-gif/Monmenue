import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Share2, MessageCircle, ShoppingBasket, RefreshCw, Wallet, Printer, Check } from 'lucide-react';
import { useApp, useToast } from '../state/AppProvider';
import { useBuildShoppingList } from '../state/hooks';
import { estimateList, groupByShelf, listToText, sortItems } from '../lib/shopping';
import { formatQuantity, UNIT_INFO } from '../lib/units';
import { SHELF_LABEL, SHELF_ORDER } from '../data/reference';
import { INGREDIENT_MAP } from '../data/ingredients';
import { formatMoney, currencySymbol } from '../lib/money';
import { shareText, whatsappLink } from '../lib/share';
import { uid } from '../lib/util';
import { Button, EmptyState, Field, Input, LockedPanel, Notice, PageHeader, Select, Sheet } from '../components/ui';
import type { ShelfCategory, ShoppingItem, Unit } from '../lib/types';
import type { PriceUnit } from '../lib/prices';

const EDIT_UNITS: Unit[] = ['g', 'kg', 'ml', 'l', 'piece', 'botte', 'gousse', 'cas', 'cac'];
const PRICE_UNITS: { id: PriceUnit; label: string }[] = [
  { id: 'kg', label: 'le kg' }, { id: 'l', label: 'le litre' }, { id: 'piece', label: 'la pièce' }, { id: 'botte', label: 'la botte' }, { id: 'gousse', label: 'la gousse' },
];

export default function Shopping() {
  const app = useApp();
  const toast = useToast();
  const build = useBuildShoppingList();
  const [editing, setEditing] = useState<ShoppingItem | null>(null);
  const list = app.shoppingList;
  const items = list?.items ?? [];
  const groups = useMemo(() => groupByShelf(items), [items]);
  const budget = app.currency ? estimateList(items, app.prices, app.currency) : null;
  const done = items.filter((i) => i.checked).length;

  if (!app.has('shopping_list')) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader eyebrow="Courses" title="Liste de courses" />
        <LockedPanel title="La liste de courses intelligente est incluse dans Premium">
          Quantités adaptées à votre foyer, ingrédients fusionnés et classés par rayon, estimation du budget et partage.
        </LockedPanel>
      </div>
    );
  }

  const setItems = (next: ShoppingItem[], removedKey?: string) =>
    app.update({
      shoppingList: {
        ...(list ?? { id: uid(), planId: null, items: [] }),
        items: sortItems(next),
        updatedAt: new Date().toISOString(),
        removedKeys: removedKey ? [...(list?.removedKeys ?? []), removedKey] : list?.removedKeys ?? [],
      },
    });

  const share = async () => {
    const r = await shareText('Liste de courses', listToText(items));
    if (r === 'copied') toast('Liste copiée.', 'success');
    if (r === 'failed') toast('Partage indisponible sur cet appareil.', 'error');
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        eyebrow="Courses"
        title="Liste de courses"
        subtitle={list ? `${items.length} article(s) · ${done} dans le panier` : 'Générée automatiquement à partir de votre menu.'}
        actions={
          <>
            {app.currentPlan && (
              <Button variant="secondary" size="sm" onClick={() => { build(app.currentPlan!); toast('Liste mise à jour depuis votre menu.', 'success'); }}>
                <RefreshCw className="h-4 w-4" /> {list ? 'Mettre à jour' : 'Générer'} depuis le menu
              </Button>
            )}
            <Button size="sm" onClick={() => setEditing({ id: 'new', label: '', category: 'legumes', quantity: null, unit: null, checked: false, manual: true })}>
              <Plus className="h-4 w-4" /> Ajouter
            </Button>
          </>
        }
      />

      {!list || !items.length ? (
        <EmptyState
          icon={<ShoppingBasket className="h-6 w-6" />}
          title="Votre liste est vide"
          action={app.currentPlan ? <Button onClick={() => build(app.currentPlan!)}>Générer depuis « {app.currentPlan.name} »</Button> : <Link to="/app/menus" className="font-semibold text-olive-600">Créer d’abord un menu</Link>}
        >
          Les ingrédients de votre menu seront additionnés, adaptés à {app.prefs.householdSize} personne(s) et classés par rayon.
        </EmptyState>
      ) : (
        <>
          <div className="mb-5 h-2 overflow-hidden rounded-full bg-white shadow-inner print:hidden" aria-hidden>
            <div className="h-full rounded-full bg-olive-500 transition-all" style={{ width: `${(done / items.length) * 100}%` }} />
          </div>

          {budget && (
            <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 text-sm shadow-card">
              <Wallet className="h-5 w-5 text-olive-600" />
              {budget.priced > 0 ? (
                <p className="flex-1">
                  Estimation : <strong>{formatMoney(budget.total, app.currency!)}</strong> · reste à acheter <strong>{formatMoney(budget.remainingToBuy, app.currency!)}</strong>
                  {budget.unpriced > 0 && <span className="text-ink-500"> · {budget.unpriced} article(s) sans prix</span>}
                </p>
              ) : (
                <p className="flex-1 text-ink-500">Saisissez le prix d’un article (icône crayon) pour estimer le coût de vos courses. Aucun prix n’est fourni par défaut.</p>
              )}
            </div>
          )}
          {!app.currency && <Notice className="mb-5">L’estimation du budget est disponible en FCFA et en euros. Votre pays utilise une autre devise.</Notice>}

          <div className="space-y-6">
            {groups.map((g) => (
              <section key={g.category} aria-labelledby={`shelf-${g.category}`}>
                <h2 id={`shelf-${g.category}`} className="mb-2 text-xs font-bold uppercase tracking-[.12em] text-ink-500">{SHELF_LABEL[g.category]}</h2>
                <ul className="divide-y divide-ink/[.05] overflow-hidden rounded-3xl bg-white shadow-card">
                  {g.items.map((it) => (
                    <li key={it.id} className="flex items-center gap-3 px-4 py-3">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={it.checked}
                        aria-label={`${it.label} ${it.checked ? 'acheté' : 'à acheter'}`}
                        onClick={() => setItems(items.map((x) => (x.id === it.id ? { ...x, checked: !x.checked } : x)))}
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ring-2 transition ${it.checked ? 'bg-olive-500 ring-olive-500 text-white' : 'ring-ink/20'}`}
                      >
                        {it.checked && <Check className="h-4 w-4" strokeWidth={3} />}
                      </button>
                      <div className={`min-w-0 flex-1 ${it.checked ? 'text-ink-300 line-through' : ''}`}>
                        <p className="font-medium">{it.label}</p>
                        {it.quantity !== null && it.unit && (
                          <p className="text-sm text-ink-500">{formatQuantity(it.quantity, it.unit)}{it.edited ? ' · modifié' : ''}</p>
                        )}
                      </div>
                      <button type="button" onClick={() => setEditing(it)} className="rounded-full p-2 text-ink-500 hover:bg-ink/5 print:hidden" aria-label={`Modifier ${it.label}`}>
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => setItems(items.filter((x) => x.id !== it.id), it.key)} className="rounded-full p-2 text-ink-500 hover:bg-terra-50 hover:text-terra-700 print:hidden" aria-label={`Supprimer ${it.label}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-2 print:hidden">
            <Button variant="secondary" onClick={share}><Share2 className="h-4 w-4" /> Partager</Button>
            <a href={whatsappLink(listToText(items))} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 font-semibold ring-1 ring-ink/10 hover:bg-cream-100">
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </a>
            <Button variant="secondary" onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer</Button>
            {done > 0 && <Button variant="ghost" onClick={() => setItems(items.filter((i) => !i.checked))}>Retirer les articles achetés</Button>}
          </div>
        </>
      )}

      {editing && (
        <EditItem
          item={editing}
          onClose={() => setEditing(null)}
          onSave={(it) => {
            setItems(it.id === 'new' ? [...items, { ...it, id: uid('item') }] : items.map((x) => (x.id === it.id ? it : x)));
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function EditItem({ item, onClose, onSave }: { item: ShoppingItem; onClose: () => void; onSave: (it: ShoppingItem) => void }) {
  const app = useApp();
  const [label, setLabel] = useState(item.label);
  const [qty, setQty] = useState(item.quantity?.toString() ?? '');
  const [unit, setUnit] = useState<Unit | ''>(item.unit && item.unit !== 'qs' ? item.unit : '');
  const [category, setCategory] = useState<ShelfCategory>(item.category);
  const price = item.ingredientId ? app.prices[item.ingredientId] : undefined;
  const [priceAmount, setPriceAmount] = useState(price?.amount?.toString() ?? '');
  const [pricePer, setPricePer] = useState<PriceUnit>(price?.per ?? (unit === 'g' || unit === 'kg' ? 'kg' : unit === 'ml' || unit === 'l' ? 'l' : 'piece'));

  const save = () => {
    if (!label.trim()) return;
    const quantity = qty === '' ? null : Math.max(0, Number(qty.replace(',', '.')));
    if (item.ingredientId && app.currency) {
      app.setPrice(item.ingredientId, priceAmount === '' ? null : { per: pricePer, amount: Math.max(0, Number(priceAmount.replace(',', '.'))) });
    }
    const changedQty = quantity !== item.quantity || (unit || null) !== item.unit;
    onSave({ ...item, label: label.trim().slice(0, 120), quantity: Number.isFinite(quantity as number) ? quantity : null, unit: unit || null, category, edited: item.edited || (!item.manual && changedQty) });
  };

  return (
    <Sheet open onClose={onClose} title={item.id === 'new' ? 'Ajouter un article' : 'Modifier l’article'}>
      <div className="space-y-4">
        <Field label="Article" htmlFor="it-label">
          <Input id="it-label" value={label} onChange={(e) => setLabel(e.target.value)} disabled={Boolean(item.ingredientId) && !item.manual} maxLength={120} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantité" htmlFor="it-qty">
            <Input id="it-qty" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="—" />
          </Field>
          <Field label="Unité" htmlFor="it-unit">
            <Select id="it-unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
              <option value="">—</option>
              {EDIT_UNITS.map((u) => <option key={u} value={u}>{u === 'piece' ? 'pièce(s)' : UNIT_INFO[u].label}</option>)}
            </Select>
          </Field>
        </div>
        {item.manual && (
          <Field label="Rayon" htmlFor="it-cat">
            <Select id="it-cat" value={category} onChange={(e) => setCategory(e.target.value as ShelfCategory)}>
              {SHELF_ORDER.map((c) => <option key={c} value={c}>{SHELF_LABEL[c]}</option>)}
            </Select>
          </Field>
        )}
        {item.ingredientId && app.currency && (
          <Field label={`Mon prix (${currencySymbol(app.currency)})`} hint={`Prix que vous payez habituellement pour « ${INGREDIENT_MAP[item.ingredientId]?.name ?? item.label} ». Réutilisé pour tous vos menus.`}>
            <div className="flex gap-2">
              <Input inputMode="decimal" value={priceAmount} onChange={(e) => setPriceAmount(e.target.value)} placeholder="Non renseigné" />
              <Select value={pricePer} onChange={(e) => setPricePer(e.target.value as PriceUnit)} className="w-40" aria-label="Unité de prix">
                {PRICE_UNITS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </Select>
            </div>
          </Field>
        )}
        <Button className="w-full" onClick={save} disabled={!label.trim()}>Enregistrer</Button>
      </div>
    </Sheet>
  );
}
