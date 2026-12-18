import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, HeartPulse, ShieldCheck, Activity, Scale, Leaf, BookOpen, PlayCircle } from 'lucide-react';
import { useContent } from '../state/AppProvider';
import { HEALTH_SECTIONS } from '../data/reference';
import { Badge, Card, EmptyState, Notice, PageHeader } from '../components/ui';
import type { HealthArticle, HealthSection } from '../lib/types';
import { HEALTH_STATUS_LABEL } from '../lib/permissions';

const ICONS: Record<HealthSection, typeof HeartPulse> = { diabete: Activity, hypertension: HeartPulse, equilibre: Scale, hygiene_de_vie: Leaf };
const KIND_LABEL = { article: 'Article', video: 'Vidéo', recette_revisitee: 'Recette revisitée' };
const fmt = (d: string | null) => (d ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(new Date(d)) : '—');

export function HealthDisclaimer() {
  return (
    <Notice tone="health" title="Information éducative">
      Les contenus de MonMenu Santé sont des informations générales de prévention. Ils ne remplacent pas une consultation, un diagnostic ou un
      traitement par un professionnel de santé. Ne modifiez jamais un traitement sans avis médical. En cas d’urgence, contactez les services de secours.
    </Notice>
  );
}

export default function Health() {
  const { health } = useContent();
  const published = health.filter((a) => a.status === 'published');
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="MonMenu Santé" title="Bien manger, au quotidien" subtitle="Des contenus éducatifs rédigés et relus par des professionnels de santé, avant toute publication." />
      <HealthDisclaimer />
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {HEALTH_SECTIONS.map((s) => {
          const Icon = ICONS[s.id];
          const items = published.filter((a) => a.section === s.id);
          return (
            <Card key={s.id} as="section" className="p-6">
              <div className="mb-3 flex items-center gap-3">
                <span className="rounded-2xl bg-terra-50 p-3 text-terra-600"><Icon className="h-6 w-6" /></span>
                <h2 className="text-lg font-extrabold leading-tight">{s.title}</h2>
              </div>
              <p className="text-ink-500">{s.intro}</p>
              {items.length ? (
                <ul className="mt-4 space-y-2">
                  {items.map((a) => (
                    <li key={a.id}>
                      <Link to={`/app/sante/${a.id}`} className="flex items-center gap-3 rounded-2xl bg-cream p-3 hover:bg-cream-100">
                        {a.kind === 'video' ? <PlayCircle className="h-5 w-5 text-terra-500" /> : <BookOpen className="h-5 w-5 text-olive-600" />}
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{a.title}</span>
                          <span className="text-xs text-ink-500">{KIND_LABEL[a.kind]} · {a.authorName}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 rounded-2xl bg-cream px-4 py-3 text-sm text-ink-500">
                  Contenus en cours de rédaction et de validation éditoriale. Ils seront publiés après relecture par un professionnel de santé.
                </p>
              )}
            </Card>
          );
        })}
      </div>
      <Card className="mt-8 flex gap-4 p-6">
        <ShieldCheck className="h-7 w-7 shrink-0 text-olive-600" />
        <div className="text-sm leading-relaxed text-ink-500">
          <p className="font-bold text-ink">Notre engagement éditorial</p>
          <p className="mt-1">
            Chaque contenu indique son auteur, sa qualification, ses sources, sa date de publication et de dernière révision. MonMenu ne propose
            ni prescription, ni régime thérapeutique individualisé, ni conseil sur les médicaments, et ne collecte aucune donnée médicale
            (diagnostic, glycémie, tension…).{' '}
            <Link to="/legal/sante" className="font-semibold text-olive-600">Lire la charte</Link>
          </p>
        </div>
      </Card>
    </div>
  );
}

export function HealthArticlePage() {
  const { id } = useParams();
  const { health, ready } = useContent();
  const a = health.find((x) => x.id === id && x.status === 'published');
  if (!ready) return null;
  if (!a) return <EmptyState title="Contenu indisponible">Ce contenu n’existe pas ou n’a pas encore été validé.</EmptyState>;
  return <ArticleView a={a} />;
}

export function ArticleView({ a, preview = false }: { a: HealthArticle; preview?: boolean }) {
  return (
    <article className="mx-auto max-w-3xl">
      {!preview && (
        <Link to="/app/sante" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> MonMenu Santé
        </Link>
      )}
      <div className="flex flex-wrap gap-2">
        <Badge tone="terra">{HEALTH_SECTIONS.find((s) => s.id === a.section)?.title}</Badge>
        <Badge>{KIND_LABEL[a.kind]}</Badge>
        <Badge tone={a.status === 'published' ? 'olive' : 'warn'}>{HEALTH_STATUS_LABEL[a.status]}</Badge>
      </div>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight">{a.title}</h1>
      {a.summary && <p className="mt-2 text-lg text-ink-500">{a.summary}</p>}
      <dl className="mt-5 grid gap-3 rounded-3xl bg-white p-5 text-sm shadow-card sm:grid-cols-2">
        <div><dt className="text-ink-500">Auteur</dt><dd className="font-semibold">{a.authorName || '—'}</dd></div>
        <div><dt className="text-ink-500">Qualification</dt><dd className="font-semibold">{a.authorQualification || '—'}</dd></div>
        <div><dt className="text-ink-500">Date de publication</dt><dd className="font-semibold">{fmt(a.publishedAt)}</dd></div>
        <div><dt className="text-ink-500">Dernière révision</dt><dd className="font-semibold">{fmt(a.reviewedAt)}{a.reviewerName ? ` · ${a.reviewerName}` : ''}</dd></div>
        <div className="sm:col-span-2"><dt className="text-ink-500">Statut de validation éditoriale</dt><dd className="font-semibold">{HEALTH_STATUS_LABEL[a.status]}</dd></div>
      </dl>
      {a.videoUrl && (
        <a href={a.videoUrl} target="_blank" rel="noreferrer" className="mt-5 flex items-center gap-3 rounded-3xl bg-ink p-5 text-cream">
          <PlayCircle className="h-8 w-8" /> Regarder la vidéo
        </a>
      )}
      <div className="prose-mm mt-6 whitespace-pre-line text-[17px] leading-relaxed text-ink-700">{a.body}</div>
      <section className="mt-8">
        <h2 className="text-lg font-extrabold">Sources</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-700">
          {a.sources.length ? a.sources.map((s) => <li key={s}>{s}</li>) : <li>Aucune source renseignée</li>}
        </ul>
      </section>
      <div className="mt-8"><HealthDisclaimer /></div>
    </article>
  );
}
