import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Upload, X, Search } from 'lucide-react';
import { useAuth, useContent } from '../../state/AppProvider';
import { can } from '../../lib/permissions';
import { Badge, Button, Card, Chip, Field, Input, Notice, Select, Sheet, Textarea, Toggle } from '../../components/ui';
import { RecipeVisual } from '../../components/RecipeVisual';
import { AdminSection, ReadOnlyNote, useAdminAction } from './kit';
import { CUISINES, CUISINE_LABEL, CATEGORY_LABEL, SLOTS, SLOT_LABEL, SHELF_LABEL, SHELF_ORDER, ALLERGEN_LABEL, COUNTRIES } from '../../data/reference';
import { UNIT_INFO } from '../../lib/units';
import { formatMoney } from '../../lib/money';
import { normalize, slugify } from '../../lib/util';
import { isSupabaseConfigured } from '../../lib/supabase';
import type { Allergen, Difficulty, EditorialStatus, Guide, Ingredient, IngredientKind, Recipe, RecipeCategory, ShelfCategory, Unit } from '../../lib/types';

const STATUS_LABEL: Record<EditorialStatus, string> = { demo: 'Démonstration', draft: 'Brouillon', in_review: 'En relecture', validated: 'Validée' };
const DIFF_LABEL: Record<Difficulty, string> = { facile: 'Facile', moyen: 'Moyen', avance: 'Avancé' };
const KIND_LABEL: Record<IngredientKind, string> = {
  vegetal: 'Végétal', boeuf: 'Bœuf', agneau: 'Agneau / mouton', volaille: 'Volaille', porc: 'Porc', poisson: 'Poisson',
  fruits_de_mer: 'Fruits de mer', oeuf: 'Œuf', lait: 'Produit laitier', miel: 'Miel',
};
const UNITS = Object.keys(UNIT_INFO) as Unit[];

// ═══════════════════════════════ Recettes ═══════════════════════════════
const emptyRecipe = (): Recipe => ({
  id: '', name: '', country: 'Mali', cuisine: 'mali', category: 'plat', slots: ['lunch', 'dinner'], description: '', servings: 4, prepMinutes: 15,
  cookMinutes: 30, difficulty: 'facile', costLevel: 2, ingredients: [], steps: [], tags: [], free: false, editorialStatus: 'draft', published: false,
});

export function RecipesAdmin() {
  const { recipes, repo } = useContent();
  const { roles } = useAuth();
  const write = can(roles, 'recipes', 'write');
  const run = useAdminAction();
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<{ recipe: Recipe; isNew: boolean } | null>(null);
  const [confirmDel, setConfirmDel] = useState<Recipe | null>(null);
  const shown = useMemo(() => recipes.filter((r) => !q || normalize(r.name).includes(normalize(q))).sort((a, b) => a.cuisine.localeCompare(b.cuisine) || a.name.localeCompare(b.name)), [recipes, q]);

  return (
    <AdminSection
      title={`Recettes (${recipes.length})`}
      subtitle="Les recettes au statut « Démonstration » restent signalées comme telles aux utilisateurs jusqu’à validation éditoriale."
      actions={write && <Button onClick={() => setEdit({ recipe: emptyRecipe(), isNew: true })}><Plus className="h-4 w-4" /> Nouvelle recette</Button>}
    >
      {!write && <ReadOnlyNote />}
      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-ink-300" />
        <Input className="pl-10" placeholder="Rechercher une recette" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher une recette" />
      </div>
      <Card className="divide-y divide-ink/[.06]">
        {shown.map((r) => (
          <div key={r.id} className="flex items-center gap-3 p-3">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl"><RecipeVisual recipe={r} /></div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{r.name}</p>
              <p className="text-xs text-ink-500">{CUISINE_LABEL[r.cuisine]}, {CATEGORY_LABEL[r.category].toLowerCase()}, {r.ingredients.length} ingrédient{r.ingredients.length > 1 ? 's' : ''}</p>
            </div>
            <div className="hidden flex-wrap justify-end gap-1 sm:flex">
              <Badge tone={r.editorialStatus === 'validated' ? 'olive' : 'warn'}>{STATUS_LABEL[r.editorialStatus]}</Badge>
              {!r.published && <Badge>Non publiée</Badge>}
              {r.free && <Badge tone="olive">Gratuite</Badge>}
            </div>
            <Button size="sm" variant="ghost" onClick={() => setEdit({ recipe: structuredClone(r), isNew: false })} aria-label={`${write ? 'Modifier' : 'Voir'} ${r.name}`}><Pencil className="h-4 w-4" /></Button>
            {write && <Button size="sm" variant="ghost" onClick={() => setConfirmDel(r)} aria-label={`Supprimer ${r.name}`}><Trash2 className="h-4 w-4" /></Button>}
          </div>
        ))}
      </Card>
      {edit && <RecipeEditor initial={edit.recipe} isNew={edit.isNew} readOnly={!write} existingIds={recipes.map((r) => r.id)} onClose={() => setEdit(null)} />}
      <Sheet open={Boolean(confirmDel)} onClose={() => setConfirmDel(null)} title="Supprimer la recette ?">
        <p className="text-sm text-ink-700">« {confirmDel?.name} » sera retirée du catalogue. Les menus déjà générés qui la contiennent afficheront un emplacement vide. Pour la masquer sans la supprimer, décochez plutôt « Publiée ».</p>
        <Button variant="danger" className="mt-4 w-full" onClick={async () => { if (confirmDel && (await run(() => repo.deleteRecipe(confirmDel.id), 'Recette supprimée.'))) setConfirmDel(null); }}>Supprimer définitivement</Button>
      </Sheet>
    </AdminSection>
  );
}

function RecipeEditor({ initial, isNew, readOnly, existingIds, onClose }: { initial: Recipe; isNew: boolean; readOnly: boolean; existingIds: string[]; onClose: () => void }) {
  const { repo, ingredients } = useContent();
  const run = useAdminAction();
  const [r, setR] = useState<Recipe>(initial);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const set = (p: Partial<Recipe>) => setR((x) => ({ ...x, ...p }));
  const id = isNew ? slugify(r.name) : r.id;
  const sortedIngredients = useMemo(() => [...ingredients].sort((a, b) => a.name.localeCompare(b.name, 'fr')), [ingredients]);

  const errors: string[] = [];
  if (!r.name.trim()) errors.push('nom');
  if (isNew && (!id || existingIds.includes(id))) errors.push('nom déjà utilisé');
  if (!r.ingredients.length) errors.push('au moins un ingrédient');
  if (r.ingredients.some((i) => !(i.quantity > 0) && i.unit !== 'qs')) errors.push('quantités positives');
  if (!r.steps.filter((s) => s.trim()).length) errors.push('au moins une étape');
  if (!(r.servings >= 1)) errors.push('nombre de portions');

  const save = async () => {
    const clean: Recipe = { ...r, id, name: r.name.trim(), steps: r.steps.map((s) => s.trim()).filter(Boolean), tags: r.tags.map((t) => t.trim()).filter(Boolean) };
    if (await run(() => repo.saveRecipe(clean), 'Recette enregistrée.')) onClose();
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true); setPhotoError(null);
    try { set({ photoUrl: await repo.uploadPhoto(file, id || 'nouvelle') }); }
    catch (e) { setPhotoError((e as Error).message); }
    finally { setUploading(false); }
  };

  return (
    <Sheet open onClose={onClose} title={isNew ? 'Nouvelle recette' : r.name} wide>
      <fieldset disabled={readOnly} className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom" htmlFor="rc-name"><Input id="rc-name" value={r.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label="Pays d’origine" htmlFor="rc-country">
            <Input id="rc-country" list="rc-countries" value={r.country} onChange={(e) => set({ country: e.target.value })} />
            <datalist id="rc-countries">{COUNTRIES.map((c) => <option key={c.code} value={c.name} />)}</datalist>
          </Field>
          <Field label="Cuisine" htmlFor="rc-cuisine">
            <Select id="rc-cuisine" value={r.cuisine} onChange={(e) => set({ cuisine: e.target.value as Recipe['cuisine'] })}>{CUISINES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>
          </Field>
          <Field label="Catégorie" htmlFor="rc-cat">
            <Select id="rc-cat" value={r.category} onChange={(e) => set({ category: e.target.value as RecipeCategory })}>{Object.entries(CATEGORY_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
          </Field>
        </div>
        {isNew && id && <p className="-mt-3 text-xs text-ink-500">Identifiant : <code>{id}</code></p>}
        <Field label="Description" htmlFor="rc-desc"><Textarea id="rc-desc" rows={2} value={r.description} onChange={(e) => set({ description: e.target.value })} /></Field>

        <div>
          <p className="mb-2 text-sm font-semibold">Proposée par le générateur pour</p>
          <div className="flex flex-wrap gap-2">
            {SLOTS.map((s) => <Chip key={s} active={r.slots.includes(s)} onClick={() => set({ slots: r.slots.includes(s) ? r.slots.filter((x) => x !== s) : [...r.slots, s] })}>{SLOT_LABEL[s]}</Chip>)}
          </div>
          {!r.slots.length && <p className="mt-1 text-xs text-ink-500">Aucun créneau : la recette reste consultable mais n’est jamais proposée automatiquement.</p>}
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          <Field label="Portions" htmlFor="rc-serv"><Input id="rc-serv" type="number" min={1} value={r.servings} onChange={(e) => set({ servings: Math.max(1, Math.round(Number(e.target.value))) })} /></Field>
          <Field label="Préparation (min)" htmlFor="rc-prep"><Input id="rc-prep" type="number" min={0} value={r.prepMinutes} onChange={(e) => set({ prepMinutes: Math.max(0, Math.round(Number(e.target.value))) })} /></Field>
          <Field label="Cuisson (min)" htmlFor="rc-cook"><Input id="rc-cook" type="number" min={0} value={r.cookMinutes} onChange={(e) => set({ cookMinutes: Math.max(0, Math.round(Number(e.target.value))) })} /></Field>
          <Field label="Difficulté" htmlFor="rc-diff"><Select id="rc-diff" value={r.difficulty} onChange={(e) => set({ difficulty: e.target.value as Difficulty })}>{Object.entries(DIFF_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          <Field label="Coût relatif" htmlFor="rc-cost"><Select id="rc-cost" value={r.costLevel} onChange={(e) => set({ costLevel: Number(e.target.value) as 1 | 2 | 3 })}><option value={1}>Économique</option><option value={2}>Moyen</option><option value={3}>Plus coûteux</option></Select></Field>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold">Ingrédients (pour {r.servings} portion{r.servings > 1 ? 's' : ''})</p>
          <div className="space-y-2">
            {r.ingredients.map((ing, k) => (
              <div key={k} className="grid grid-cols-[1fr_80px_110px_auto_auto] items-center gap-2">
                <Select aria-label="Ingrédient" value={ing.ingredientId} onChange={(e) => set({ ingredients: r.ingredients.map((x, j) => (j === k ? { ...x, ingredientId: e.target.value } : x)) })}>
                  {sortedIngredients.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                </Select>
                <Input aria-label="Quantité" type="number" min={0} step="any" value={ing.quantity} onChange={(e) => set({ ingredients: r.ingredients.map((x, j) => (j === k ? { ...x, quantity: Number(e.target.value) } : x)) })} />
                <Select aria-label="Unité" value={ing.unit} onChange={(e) => set({ ingredients: r.ingredients.map((x, j) => (j === k ? { ...x, unit: e.target.value as Unit } : x)) })}>
                  {UNITS.map((u) => <option key={u} value={u}>{u === 'piece' ? 'pièce' : u === 'qs' ? 'selon goût' : UNIT_INFO[u].label}</option>)}
                </Select>
                <label className="flex items-center gap-1 text-xs"><input type="checkbox" className="accent-olive-500" checked={Boolean(ing.optional)} onChange={(e) => set({ ingredients: r.ingredients.map((x, j) => (j === k ? { ...x, optional: e.target.checked || undefined } : x)) })} /> facultatif</label>
                <button type="button" className="rounded-full p-2 text-ink-500 hover:bg-terra-50" aria-label="Retirer l’ingrédient" onClick={() => set({ ingredients: r.ingredients.filter((_, j) => j !== k) })}><X className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => set({ ingredients: [...r.ingredients, { ingredientId: sortedIngredients[0]?.id ?? 'sel', quantity: 100, unit: 'g' }] })}>
            <Plus className="h-4 w-4" /> Ajouter un ingrédient
          </Button>
        </div>

        <Field label="Étapes (une par ligne)" htmlFor="rc-steps"><Textarea id="rc-steps" rows={6} value={r.steps.join('\n')} onChange={(e) => set({ steps: e.target.value.split('\n') })} /></Field>
        <Field label="Mots-clés (séparés par des virgules)" htmlFor="rc-tags"><Input id="rc-tags" value={r.tags.join(', ')} onChange={(e) => set({ tags: e.target.value.split(',') })} /></Field>

        <div className="flex flex-wrap items-center gap-4">
          <div className="h-24 w-32 overflow-hidden rounded-2xl"><RecipeVisual recipe={r} /></div>
          <div className="space-y-2">
            <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-ink/10 ${readOnly ? 'pointer-events-none opacity-50' : ''}`}>
              <Upload className="h-4 w-4" /> {uploading ? 'Envoi…' : 'Choisir une photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
            </label>
            {r.photoUrl && <button type="button" className="block text-xs font-semibold text-terra-700" onClick={() => set({ photoUrl: undefined })}>Retirer la photo</button>}
            {photoError && <p className="text-xs text-terra-700">{photoError}</p>}
            <p className="text-xs text-ink-500">JPEG, PNG ou WebP. Utilisez uniquement des photos dont vous détenez les droits.</p>
          </div>
        </div>

        <div className="grid gap-3 rounded-2xl bg-cream p-4 sm:grid-cols-3">
          <Field label="Statut éditorial" htmlFor="rc-status">
            <Select id="rc-status" value={r.editorialStatus} onChange={(e) => set({ editorialStatus: e.target.value as EditorialStatus })}>{Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
          </Field>
          <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">Publiée</span><Toggle label="Publiée" checked={r.published} onChange={(v) => set({ published: v })} /></div>
          <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">Offre gratuite</span><Toggle label="Offre gratuite" checked={r.free} onChange={(v) => set({ free: v })} /></div>
        </div>
      </fieldset>
      {!readOnly && (
        <div className="sticky bottom-0 -mx-6 mt-6 border-t border-ink/[.06] bg-white px-6 pt-4">
          {errors.length > 0 && <p className="mb-2 text-sm text-terra-700">À compléter : {errors.join(', ')}.</p>}
          <Button className="w-full" disabled={errors.length > 0} onClick={save}>Enregistrer la recette</Button>
        </div>
      )}
    </Sheet>
  );
}

// ═══════════════════════════════ Ingrédients ═══════════════════════════════
export function IngredientsAdmin() {
  const { ingredients, recipes, repo } = useContent();
  const { roles } = useAuth();
  const write = can(roles, 'ingredients', 'write');
  const run = useAdminAction();
  const [q, setQ] = useState('');
  const [shelf, setShelf] = useState<ShelfCategory | 'all'>('all');
  const [edit, setEdit] = useState<{ ing: Ingredient; isNew: boolean } | null>(null);
  const usage = useMemo(() => {
    const m = new Map<string, number>();
    recipes.forEach((r) => r.ingredients.forEach((i) => m.set(i.ingredientId, (m.get(i.ingredientId) ?? 0) + 1)));
    return m;
  }, [recipes]);
  const shown = ingredients.filter((i) => (shelf === 'all' || i.category === shelf) && (!q || normalize(i.name).includes(normalize(q)))).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const id = edit?.isNew ? slugify(edit.ing.name, '_') : edit?.ing.id ?? '';
  const invalid = !edit || !edit.ing.name.trim() || (edit.isNew && (!id || ingredients.some((i) => i.id === id)));

  const toggleAllergen = (field: 'allergens' | 'mayContain', a: Allergen) => {
    if (!edit) return;
    const cur = edit.ing[field] ?? [];
    setEdit({ ...edit, ing: { ...edit.ing, [field]: cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a] } });
  };

  return (
    <AdminSection
      title={`Ingrédients (${ingredients.length})`}
      subtitle="Le rayon détermine le classement dans la liste de courses ; la nature sert aux préférences alimentaires ; les allergènes alimentent les fiches recettes."
      actions={write && <Button onClick={() => setEdit({ ing: { id: '', name: '', category: 'legumes', kind: 'vegetal' }, isNew: true })}><Plus className="h-4 w-4" /> Nouvel ingrédient</Button>}
    >
      {!write && <ReadOnlyNote />}
      <div className="mb-4 flex flex-wrap gap-2">
        <Input className="max-w-xs" placeholder="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un ingrédient" />
        <Select className="max-w-xs" value={shelf} onChange={(e) => setShelf(e.target.value as ShelfCategory | 'all')} aria-label="Rayon">
          <option value="all">Tous les rayons</option>
          {SHELF_ORDER.map((s) => <option key={s} value={s}>{SHELF_LABEL[s]}</option>)}
        </Select>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-cream-100 text-left text-ink-500"><tr><th className="p-3">Nom</th><th className="p-3">Rayon</th><th className="p-3">Nature</th><th className="p-3">Allergènes</th><th className="p-3">Recettes</th><th className="p-3" /></tr></thead>
          <tbody className="divide-y divide-ink/[.06]">
            {shown.map((i) => (
              <tr key={i.id}>
                <td className="p-3 font-medium">{i.name}{i.staple && <Badge className="ml-2">De base</Badge>}</td>
                <td className="p-3">{SHELF_LABEL[i.category]}</td>
                <td className="p-3">{KIND_LABEL[i.kind]}</td>
                <td className="p-3 text-xs">{[...(i.allergens ?? []).map((a) => ALLERGEN_LABEL[a]), ...(i.mayContain ?? []).map((a) => `traces : ${ALLERGEN_LABEL[a]}`)].join(', ') || '—'}</td>
                <td className="p-3">{usage.get(i.id) ?? 0}</td>
                <td className="p-3 text-right">{write && <Button size="sm" variant="ghost" onClick={() => setEdit({ ing: structuredClone(i), isNew: false })} aria-label={`Modifier ${i.name}`}><Pencil className="h-4 w-4" /></Button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {edit && (
        <Sheet open onClose={() => setEdit(null)} title={edit.isNew ? 'Nouvel ingrédient' : edit.ing.name}>
          <div className="space-y-4">
            <Field label="Nom" htmlFor="ig-name"><Input id="ig-name" value={edit.ing.name} onChange={(e) => setEdit({ ...edit, ing: { ...edit.ing, name: e.target.value } })} /></Field>
            {edit.isNew && id && <p className="-mt-2 text-xs text-ink-500">Identifiant : <code>{id}</code></p>}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Rayon" htmlFor="ig-shelf"><Select id="ig-shelf" value={edit.ing.category} onChange={(e) => setEdit({ ...edit, ing: { ...edit.ing, category: e.target.value as ShelfCategory } })}>{SHELF_ORDER.map((s) => <option key={s} value={s}>{SHELF_LABEL[s]}</option>)}</Select></Field>
              <Field label="Nature" htmlFor="ig-kind"><Select id="ig-kind" value={edit.ing.kind} onChange={(e) => setEdit({ ...edit, ing: { ...edit.ing, kind: e.target.value as IngredientKind } })}>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold">Allergènes certains</p>
              <div className="flex flex-wrap gap-1.5">{(Object.keys(ALLERGEN_LABEL) as Allergen[]).map((a) => <Chip key={a} active={edit.ing.allergens?.includes(a)} onClick={() => toggleAllergen('allergens', a)}>{ALLERGEN_LABEL[a]}</Chip>)}</div>
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold">Peut contenir (selon la marque)</p>
              <div className="flex flex-wrap gap-1.5">{(Object.keys(ALLERGEN_LABEL) as Allergen[]).map((a) => <Chip key={a} active={edit.ing.mayContain?.includes(a)} onClick={() => toggleAllergen('mayContain', a)}>{ALLERGEN_LABEL[a]}</Chip>)}</div>
            </div>
            <div className="flex items-center justify-between"><span className="text-sm font-medium">Ingrédient de base (sel, huile…)</span><Toggle label="Ingrédient de base" checked={Boolean(edit.ing.staple)} onChange={(v) => setEdit({ ...edit, ing: { ...edit.ing, staple: v || undefined } })} /></div>
            <Button className="w-full" disabled={invalid} onClick={async () => { if (await run(() => repo.saveIngredient({ ...edit.ing, id, name: edit.ing.name.trim() }))) setEdit(null); }}>Enregistrer</Button>
          </div>
        </Sheet>
      )}
    </AdminSection>
  );
}

// ═══════════════════════════════ Guides ═══════════════════════════════
export function GuidesAdmin() {
  const { guides, repo } = useContent();
  const { roles } = useAuth();
  const write = can(roles, 'guides', 'write');
  const run = useAdminAction();
  const [edit, setEdit] = useState<{ g: Guide; isNew: boolean } | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const id = edit?.isNew ? slugify(edit.g.title) : edit?.g.id ?? '';

  const uploadPdf = async (file: File | undefined) => {
    if (!file || !edit) return;
    if (file.type !== 'application/pdf') return setPdfError('Le fichier doit être un PDF.');
    setPdfBusy(true); setPdfError(null);
    try { const path = await repo.uploadGuidePdf(file, id); setEdit({ ...edit, g: { ...edit.g, storagePath: path } }); }
    catch (e) { setPdfError((e as Error).message); }
    finally { setPdfBusy(false); }
  };

  const newGuide = (): Guide => ({
    id: '', title: '', subtitle: '', description: '', highlights: [], extract: { title: 'Extrait', body: '', isDemo: true },
    benefit: '', contents: [], audience: '', pages: null, faq: [], priceFcfa: 0, priceEur: null,
    cover: { from: '#526B45', to: '#2B3725', accent: '#CF7849' }, storagePath: null, published: false, exclusiveFamily: false,
  });

  return (
    <AdminSection
      title="Guides PDF"
      subtitle="Le fichier PDF est stocké dans un espace privé ; il n’est accessible qu’après confirmation serveur d’un paiement réel (lien temporaire de 2 minutes)."
      actions={write && <Button onClick={() => setEdit({ g: newGuide(), isNew: true })}><Plus className="h-4 w-4" /> Nouveau guide</Button>}
    >
      {!write && <ReadOnlyNote />}
      <div className="grid gap-4 md:grid-cols-2">
        {guides.map((g) => (
          <Card key={g.id} className="flex gap-4 p-4">
            <div className="h-28 w-20 shrink-0 rounded-lg" style={{ background: `linear-gradient(150deg, ${g.cover.from}, ${g.cover.to})` }} />
            <div className="min-w-0 flex-1">
              <p className="font-bold">{g.title}</p>
              <p className="text-sm text-ink-500">{formatMoney(g.priceFcfa, 'XOF')}{g.priceEur !== null && ` ou ${formatMoney(g.priceEur, 'EUR')}`}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone={g.published ? 'olive' : 'neutral'}>{g.published ? 'En vente' : 'Masqué'}</Badge>
                <Badge tone={g.storagePath ? 'olive' : 'warn'}>{g.storagePath ? 'PDF déposé' : 'PDF manquant'}</Badge>
                {g.exclusiveFamily && <Badge>Inclus offre Famille</Badge>}
                {g.extract.isDemo && <Badge tone="warn">Extrait de démonstration</Badge>}
              </div>
            </div>
            {write && <Button size="sm" variant="ghost" onClick={() => setEdit({ g: structuredClone(g), isNew: false })} aria-label={`Modifier ${g.title}`}><Pencil className="h-4 w-4" /></Button>}
          </Card>
        ))}
      </div>
      {edit && (
        <Sheet open onClose={() => setEdit(null)} title={edit.isNew ? 'Nouveau guide' : edit.g.title} wide>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Titre" htmlFor="gd-title"><Input id="gd-title" value={edit.g.title} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, title: e.target.value } })} /></Field>
              <Field label="Sous-titre" htmlFor="gd-sub"><Input id="gd-sub" value={edit.g.subtitle} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, subtitle: e.target.value } })} /></Field>
            </div>
            <Field label="Présentation" htmlFor="gd-desc"><Textarea id="gd-desc" rows={3} value={edit.g.description} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, description: e.target.value } })} /></Field>
            <Field label="Points forts (un par ligne)" htmlFor="gd-hl"><Textarea id="gd-hl" rows={4} value={edit.g.highlights.join('\n')} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, highlights: e.target.value.split('\n') } })} /></Field>
            <Field label="Bénéfice principal" hint="Une phrase : ce que l’acheteur y gagne concrètement." htmlFor="gd-ben"><Input id="gd-ben" maxLength={200} value={edit.g.benefit} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, benefit: e.target.value } })} /></Field>
            <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
              <Field label="Public visé" htmlFor="gd-aud"><Textarea id="gd-aud" rows={2} maxLength={400} value={edit.g.audience} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, audience: e.target.value } })} /></Field>
              <Field label="Nombre de pages" hint="Vide tant que le PDF final n’existe pas." htmlFor="gd-pages"><Input id="gd-pages" type="number" inputMode="numeric" min={1} value={edit.g.pages ?? ''} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, pages: e.target.value === '' ? null : Math.max(1, Math.round(Number(e.target.value))) } })} /></Field>
            </div>
            <Field label="Contenu du guide (un chapitre par ligne)" htmlFor="gd-cnt"><Textarea id="gd-cnt" rows={5} value={edit.g.contents.join('\n')} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, contents: e.target.value.split('\n') } })} /></Field>
            <fieldset className="space-y-3 rounded-2xl bg-cream p-4">
              <legend className="px-1 text-sm font-semibold">Questions fréquentes</legend>
              <p className="text-xs text-ink-500">Affichées sur la fiche du guide, dans cet ordre. Gardez les réponses sur la réception du PDF et le paiement non confirmé.</p>
              {edit.g.faq.map((f, i) => (
                <div key={i} className="space-y-2 rounded-xl bg-white p-3 ring-1 ring-ink/[.06]">
                  <Input aria-label={`Question ${i + 1}`} placeholder="Question" value={f.q} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, faq: edit.g.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) } })} />
                  <Textarea aria-label={`Réponse ${i + 1}`} placeholder="Réponse" rows={2} value={f.a} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, faq: edit.g.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) } })} />
                  <Button size="sm" variant="ghost" onClick={() => setEdit({ ...edit, g: { ...edit.g, faq: edit.g.faq.filter((_, j) => j !== i) } })}><Trash2 className="h-4 w-4" aria-hidden /> Retirer cette question</Button>
                </div>
              ))}
              <Button size="sm" variant="secondary" onClick={() => setEdit({ ...edit, g: { ...edit.g, faq: [...edit.g.faq, { q: '', a: '' }] } })}><Plus className="h-4 w-4" aria-hidden /> Ajouter une question</Button>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Prix FCFA" htmlFor="gd-fcfa"><Input id="gd-fcfa" type="number" min={0} step={50} value={edit.g.priceFcfa} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, priceFcfa: Math.max(0, Math.round(Number(e.target.value))) } })} /></Field>
              <Field label="Prix EUR" hint="Vide = non vendu en Europe" htmlFor="gd-eur"><Input id="gd-eur" type="number" min={0} step={0.01} value={edit.g.priceEur ?? ''} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, priceEur: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) } })} /></Field>
            </div>
            <Field label="Titre de l’extrait gratuit" htmlFor="gd-xt"><Input id="gd-xt" value={edit.g.extract.title} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, extract: { ...edit.g.extract, title: e.target.value } } })} /></Field>
            <Field label="Extrait gratuit" htmlFor="gd-xb"><Textarea id="gd-xb" rows={5} value={edit.g.extract.body} onChange={(e) => setEdit({ ...edit, g: { ...edit.g, extract: { ...edit.g.extract, body: e.target.value } } })} /></Field>
            <div className="grid gap-3 rounded-2xl bg-cream p-4 sm:grid-cols-3">
              <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">Extrait de démonstration</span><Toggle label="Extrait de démonstration" checked={edit.g.extract.isDemo} onChange={(v) => setEdit({ ...edit, g: { ...edit.g, extract: { ...edit.g.extract, isDemo: v } } })} /></div>
              <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">Inclus offre Famille</span><Toggle label="Inclus offre Famille" checked={edit.g.exclusiveFamily} onChange={(v) => setEdit({ ...edit, g: { ...edit.g, exclusiveFamily: v } })} /></div>
              <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">En vente</span><Toggle label="En vente" checked={edit.g.published} onChange={(v) => setEdit({ ...edit, g: { ...edit.g, published: v } })} /></div>
            </div>
            <div className="rounded-2xl border border-dashed border-ink/15 p-4">
              <p className="text-sm font-semibold">Fichier PDF {edit.g.storagePath && <Badge tone="olive" className="ml-2">{edit.g.storagePath}</Badge>}</p>
              {isSupabaseConfigured ? (
                <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-ink/10">
                  <Upload className="h-4 w-4" /> {pdfBusy ? 'Envoi…' : 'Déposer le PDF'}
                  <input type="file" accept="application/pdf" className="sr-only" disabled={!id} onChange={(e) => uploadPdf(e.target.files?.[0])} />
                </label>
              ) : (
                <p className="mt-1 text-sm text-ink-500">Le dépôt des PDF nécessite le stockage privé Supabase (non configuré).</p>
              )}
              {pdfError && <p className="mt-1 text-sm text-terra-700">{pdfError}</p>}
            </div>
            <Button className="w-full" disabled={!edit.g.title.trim() || (edit.isNew && (!id || guides.some((g) => g.id === id)))} onClick={async () => {
              const g = { ...edit.g, id, highlights: edit.g.highlights.map((h) => h.trim()).filter(Boolean), contents: edit.g.contents.map((c) => c.trim()).filter(Boolean), faq: edit.g.faq.map((f) => ({ q: f.q.trim(), a: f.a.trim() })).filter((f) => f.q && f.a) };
              if (await run(() => repo.saveGuide(g))) setEdit(null);
            }}>Enregistrer</Button>
          </div>
        </Sheet>
      )}
      {!guides.some((g) => g.storagePath) && <Notice tone="warn" className="mt-6">Aucun PDF n’est encore déposé : les guides restent achetables seulement lorsque leur fichier est disponible.</Notice>}
    </AdminSection>
  );
}
