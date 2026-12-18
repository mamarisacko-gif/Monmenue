import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, History } from 'lucide-react';
import { useAuth, useContent } from '../../state/AppProvider';
import { can, canTransition, HEALTH_STATUS_LABEL, missingForPublication } from '../../lib/permissions';
import { Badge, Button, Card, Field, Input, Notice, Select, Sheet, Textarea } from '../../components/ui';
import { AdminSection, ReadOnlyNote, useAdminAction } from './kit';
import { HEALTH_SECTIONS } from '../../data/reference';
import type { EditorialReview, HealthArticle, HealthSection, HealthStatus } from '../../lib/types';

const KIND_LABEL: Record<HealthArticle['kind'], string> = { article: 'Article', video: 'Vidéo', recette_revisitee: 'Recette revisitée' };
const STATUS_TONE: Record<HealthStatus, 'neutral' | 'olive' | 'terra' | 'warn'> = { draft: 'neutral', in_review: 'warn', approved: 'olive', published: 'olive', archived: 'neutral' };
const ACTIONS: { to: HealthStatus; label: string }[] = [
  { to: 'in_review', label: 'Soumettre à relecture' },
  { to: 'approved', label: 'Approuver' },
  { to: 'published', label: 'Publier' },
  { to: 'draft', label: 'Renvoyer en brouillon' },
  { to: 'archived', label: 'Archiver' },
];

export function HealthAdmin() {
  const { health, repo } = useContent();
  const { roles, actor } = useAuth();
  const write = can(roles, 'health', 'write');
  const run = useAdminAction();
  const [edit, setEdit] = useState<HealthArticle | null>(null);
  const [workflow, setWorkflow] = useState<HealthArticle | null>(null);
  const [filter, setFilter] = useState<HealthStatus | 'all'>('all');
  const shown = health.filter((a) => filter === 'all' || a.status === filter);

  const blank = (): HealthArticle => ({
    id: 'new', section: 'equilibre', kind: 'article', title: '', summary: '', body: '', authorId: actor.id, authorName: '', authorQualification: '',
    sources: [], publishedAt: null, reviewedAt: null, status: 'draft',
  });

  return (
    <AdminSection
      title="Contenus santé"
      subtitle="Circuit obligatoire : brouillon → en révision → approuvé (par un relecteur santé distinct de l’auteur) → publié. Seuls les contenus publiés sont visibles des utilisateurs."
      actions={write && <Button onClick={() => setEdit(blank())}><Plus className="h-4 w-4" /> Nouveau contenu</Button>}
    >
      {!write && <ReadOnlyNote />}
      <Notice tone="health" className="mb-5" title="Règles de rédaction">
        Contenus éducatifs et généraux uniquement : pas de prescription, de régime thérapeutique individualisé, de conseil de modification de traitement,
        de recommandation restrictive dangereuse ni de promesse de guérison. Chaque contenu cite au moins une source.
      </Notice>
      <div className="mb-4 flex flex-wrap gap-2">
        {(['all', 'draft', 'in_review', 'approved', 'published', 'archived'] as const).map((s) => (
          <button key={s} type="button" onClick={() => setFilter(s)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${filter === s ? 'bg-ink text-white' : 'bg-white ring-1 ring-ink/10'}`}>
            {s === 'all' ? 'Tous' : HEALTH_STATUS_LABEL[s]} ({s === 'all' ? health.length : health.filter((a) => a.status === s).length})
          </button>
        ))}
      </div>
      {shown.length === 0 ? <p className="text-ink-500">Aucun contenu.</p> : (
        <div className="space-y-3">
          {shown.map((a) => (
            <Card key={a.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap gap-1.5">
                  <Badge tone={STATUS_TONE[a.status]}>{HEALTH_STATUS_LABEL[a.status]}</Badge>
                  <Badge>{HEALTH_SECTIONS.find((s) => s.id === a.section)?.title}</Badge>
                  <Badge>{KIND_LABEL[a.kind]}</Badge>
                </div>
                <p className="font-bold">{a.title || 'Sans titre'}</p>
                <p className="text-xs text-ink-500">
                  {a.authorName || 'Auteur non renseigné'}{a.authorQualification && `, ${a.authorQualification}`}
                  {a.reviewerName && `, relu par ${a.reviewerName}`}
                </p>
              </div>
              <div className="flex gap-1">
                {write && a.status === 'draft' && <Button size="sm" variant="ghost" onClick={() => setEdit(structuredClone(a))} aria-label={`Modifier ${a.title}`}><Pencil className="h-4 w-4" /></Button>}
                <Button size="sm" variant="secondary" onClick={() => setWorkflow(a)}><History className="h-4 w-4" /> Circuit</Button>
                {write && a.status === 'draft' && <Button size="sm" variant="ghost" onClick={() => run(() => repo.deleteHealth(a.id), 'Brouillon supprimé.')} aria-label={`Supprimer ${a.title}`}><Trash2 className="h-4 w-4" /></Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
      {edit && <HealthEditor initial={edit} onClose={() => setEdit(null)} />}
      {workflow && <WorkflowSheet article={health.find((a) => a.id === workflow.id) ?? workflow} write={write} onClose={() => setWorkflow(null)} />}
    </AdminSection>
  );
}

function HealthEditor({ initial, onClose }: { initial: HealthArticle; onClose: () => void }) {
  const { repo } = useContent();
  const { actor } = useAuth();
  const run = useAdminAction();
  const [a, setA] = useState(initial);
  const set = (p: Partial<HealthArticle>) => setA((x) => ({ ...x, ...p }));
  const missing = missingForPublication(a);
  return (
    <Sheet open onClose={onClose} title={initial.id === 'new' ? 'Nouveau contenu santé' : 'Modifier le brouillon'} wide>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Rubrique" htmlFor="ha-sec"><Select id="ha-sec" value={a.section} onChange={(e) => set({ section: e.target.value as HealthSection })}>{HEALTH_SECTIONS.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</Select></Field>
          <Field label="Type" htmlFor="ha-kind"><Select id="ha-kind" value={a.kind} onChange={(e) => set({ kind: e.target.value as HealthArticle['kind'] })}>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        </div>
        <Field label="Titre" htmlFor="ha-title"><Input id="ha-title" value={a.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Résumé" htmlFor="ha-sum"><Textarea id="ha-sum" rows={2} value={a.summary} onChange={(e) => set({ summary: e.target.value })} /></Field>
        <Field label="Contenu" hint="Paragraphes séparés par une ligne vide" htmlFor="ha-body"><Textarea id="ha-body" rows={10} value={a.body} onChange={(e) => set({ body: e.target.value })} /></Field>
        {a.kind === 'video' && (
          <Field label="Lien de la vidéo (YouTube, Vimeo…)" htmlFor="ha-video"><Input id="ha-video" type="url" value={a.videoUrl ?? ''} onChange={(e) => set({ videoUrl: e.target.value })} /></Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Auteur" htmlFor="ha-author"><Input id="ha-author" value={a.authorName} onChange={(e) => set({ authorName: e.target.value })} /></Field>
          <Field label="Qualification professionnelle" htmlFor="ha-qual"><Input id="ha-qual" value={a.authorQualification} onChange={(e) => set({ authorQualification: e.target.value })} placeholder="ex. Pharmacien" /></Field>
        </div>
        <Field label="Sources scientifiques (une par ligne)" hint="Organisme, titre, année et lien si disponible" htmlFor="ha-src">
          <Textarea id="ha-src" rows={4} value={a.sources.join('\n')} onChange={(e) => set({ sources: e.target.value.split('\n') })} />
        </Field>
        {missing.length > 0 && <p className="text-sm text-ink-500">Requis avant relecture : {missing.join(', ')}.</p>}
        <Button className="w-full" disabled={!a.title.trim()} onClick={async () => {
          if (await run(() => repo.saveHealth({ ...a, sources: a.sources.map((s) => s.trim()).filter(Boolean) }, actor), 'Brouillon enregistré.')) onClose();
        }}>Enregistrer le brouillon</Button>
      </div>
    </Sheet>
  );
}

function WorkflowSheet({ article, write, onClose }: { article: HealthArticle; write: boolean; onClose: () => void }) {
  const { repo } = useContent();
  const { actor } = useAuth();
  const run = useAdminAction();
  const [reviews, setReviews] = useState<EditorialReview[]>([]);
  const [comment, setComment] = useState('');
  useEffect(() => { repo.listReviews(article.id).then(setReviews, () => setReviews([])); }, [repo, article.id, article.status]);

  const possible = ACTIONS.map((x) => ({ ...x, check: canTransition(article, x.to, actor) }))
    .filter((x) => x.check.ok || !/Transition impossible/.test(x.check.reason ?? ''));

  return (
    <Sheet open onClose={onClose} title={article.title || 'Contenu santé'} wide>
      <div className="space-y-5">
        <div className="grid gap-2 rounded-2xl bg-cream p-4 text-sm sm:grid-cols-2">
          <p><span className="text-ink-500">Statut : </span><strong>{HEALTH_STATUS_LABEL[article.status]}</strong></p>
          <p><span className="text-ink-500">Auteur : </span>{article.authorName || '—'}{article.authorQualification && `, ${article.authorQualification}`}</p>
          <p><span className="text-ink-500">Relu par : </span>{article.reviewerName ?? '—'}</p>
          <p><span className="text-ink-500">Publication : </span>{article.publishedAt ? new Date(article.publishedAt).toLocaleDateString('fr-FR') : '—'}</p>
          <p className="sm:col-span-2"><span className="text-ink-500">Sources : </span>{article.sources.length ? article.sources.join(' ; ') : '—'}</p>
        </div>
        <details className="rounded-2xl ring-1 ring-ink/10">
          <summary className="cursor-pointer p-4 font-semibold">Lire le contenu</summary>
          <div className="space-y-3 px-4 pb-4 text-sm leading-relaxed text-ink-700">
            {article.summary && <p className="font-semibold">{article.summary}</p>}
            {article.body.split(/\n{2,}/).map((p, k) => <p key={k}>{p}</p>)}
          </div>
        </details>

        {write && (
          <div>
            <Field label="Commentaire de relecture" htmlFor="wf-comment"><Textarea id="wf-comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
            <div className="mt-3 flex flex-wrap gap-2">
              {possible.map((x) => (
                <Button
                  key={x.to}
                  variant={x.to === 'draft' || x.to === 'archived' ? 'secondary' : 'primary'}
                  disabled={!x.check.ok || ((x.to === 'draft') && !comment.trim())}
                  title={x.check.reason}
                  onClick={async () => { if (await run(() => repo.transitionHealth(article.id, x.to, comment.trim(), actor), `Statut : ${HEALTH_STATUS_LABEL[x.to]}.`)) setComment(''); }}
                >
                  {x.label}
                </Button>
              ))}
            </div>
            {possible.filter((x) => !x.check.ok).map((x) => <p key={x.to} className="mt-2 text-xs text-ink-500">{x.label} : {x.check.reason}</p>)}
            {possible.some((x) => x.to === 'draft') && !comment.trim() && <p className="mt-2 text-xs text-ink-500">Un commentaire est demandé pour renvoyer en brouillon.</p>}
          </div>
        )}

        <div>
          <h3 className="mb-2 font-bold">Historique</h3>
          {reviews.length === 0 ? <p className="text-sm text-ink-500">Aucune transition enregistrée.</p> : (
            <ol className="space-y-2 text-sm">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-xl bg-cream p-3">
                  <p><strong>{HEALTH_STATUS_LABEL[r.fromStatus]} → {HEALTH_STATUS_LABEL[r.toStatus]}</strong>, par {r.actorName}</p>
                  <p className="text-xs text-ink-500">{new Date(r.createdAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                  {r.comment && <p className="mt-1">{r.comment}</p>}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </Sheet>
  );
}
