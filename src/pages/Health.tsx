import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, HeartPulse, ShieldCheck, Activity, Scale, Leaf, BookOpen, PlayCircle } from 'lucide-react';
import { useContent } from '../state/AppProvider';
import { HEALTH_SECTIONS } from '../data/reference';
import { Badge, Card, EmptyState, Notice, PageHeader, btn } from '../components/ui';
import type { HealthArticle, HealthSection } from '../lib/types';
import { HEALTH_STATUS_LABEL } from '../lib/permissions';
import { useSeo } from '../lib/seo';

const ICONS: Record<HealthSection, typeof HeartPulse> = { diabete: Activity, hypertension: HeartPulse, equilibre: Scale, hygiene_de_vie: Leaf };
const KIND_LABEL = { article: 'Article', video: 'Vidéo', recette_revisitee: 'Recette revisitée' };
const fmt = (d: string | null) => (d ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(new Date(d)) : 'Non renseignée');

export function HealthDisclaimer() {
  return (
    <Notice tone="health" title="Information éducative">
      Les contenus de MonMenu Santé sont des informations générales de prévention. Ils ne remplacent pas une consultation, un diagnostic ou un
      traitement par un professionnel de santé. Ne modifiez jamais un traitement sans avis médical. En cas d’urgence, contactez les services de secours.
    </Notice>
  );
}

export default function Health() {
  useSeo({ title: 'Santé et alimentation', description: 'Informations générales et éducatives sur l’alimentation, en cours de validation éditoriale et professionnelle.', noindex: true });
  const { health } = useContent();
  const published = health.filter((a) => a.status === 'published');
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Santé" subtitle="Des repères pour bien manger au quotidien. Chaque contenu est relu par un professionnel de santé avant d’être publié." />
      <HealthDisclaimer />
      <div className="mt-8 grid gap-x-8 gap-y-10 sm:grid-cols-2">
        {HEALTH_SECTIONS.map((s) => {
          const Icon = ICONS[s.id];
          const items = published.filter((a) => a.section === s.id);
          return (
            <section key={s.id} className="border-t-2 border-olive-800 pt-4">
              <div className="mb-2 flex items-center gap-3">
                <Icon className="h-5 w-5 shrink-0 text-terra-700" aria-hidden />
                <h2 className="text-xl font-extrabold leading-tight text-olive-800">{s.title}</h2>
              </div>
              <p className="text-ink-700">{s.intro}</p>
              {items.length ? (
                <ul className="mt-4 space-y-2">
                  {items.map((a) => (
                    <li key={a.id}>
                      <Link to={`/app/sante/${a.id}`} className="press flex min-h-12 items-center gap-3 rounded-panel bg-sand p-3 hover:bg-sand-300">
                        {a.kind === 'video' ? <PlayCircle className="h-5 w-5 shrink-0 text-terra-700" aria-hidden /> : <BookOpen className="h-5 w-5 shrink-0 text-olive-600" aria-hidden />}
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{a.title}</span>
                          <span className="text-[13px] text-ink-500">{KIND_LABEL[a.kind]}, par {a.authorName}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 rounded-panel bg-sand px-4 py-3 text-sm text-ink-700">
                  Aucun contenu publié pour l’instant : les textes sont en cours de rédaction et seront publiés après relecture par un professionnel de santé.
                </p>
              )}
            </section>
          );
        })}
      </div>
      <Card tone="sand" className="mt-12 flex gap-4 p-6">
        <ShieldCheck className="h-6 w-6 shrink-0 text-olive-600" aria-hidden />
        <div className="text-sm leading-relaxed text-ink-700">
          <p className="font-bold text-ink">Notre engagement éditorial</p>
          <p className="mt-1">
            Chaque contenu indique son auteur, sa qualification, ses sources, sa date de publication et de dernière révision. MonMenu ne propose
            ni prescription, ni régime thérapeutique individualisé, ni conseil sur les médicaments, et ne collecte aucune donnée médicale
            (ni diagnostic, ni glycémie, ni tension).{' '}
            <Link to="/legal/sante" className="font-semibold text-olive-700 underline underline-offset-2">Lire la charte santé</Link>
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
  // Contenus santé non indexés tant que la validation éditoriale et professionnelle n'est pas terminée.
  useSeo({ title: a?.title ?? 'Santé et alimentation', description: a?.summary ?? 'Informations générales et éducatives sur l’alimentation.', noindex: true, type: 'article' });
  if (!ready) return null;
  if (!a) return <EmptyState title="Contenu indisponible" action={<Link to="/app/sante" className={btn('primary')}>Voir les contenus publiés</Link>}>Ce contenu n’existe pas, ou il n’a pas encore été validé par un relecteur santé.</EmptyState>;
  return <ArticleView a={a} />;
}

export function ArticleView({ a, preview = false }: { a: HealthArticle; preview?: boolean }) {
  return (
    <article className="mx-auto max-w-3xl">
      {!preview && (
        <Link to="/app/sante" className="press -ml-2 mb-3 inline-flex h-11 items-center gap-1 rounded-full px-2 text-sm font-semibold text-ink-500 hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Santé
        </Link>
      )}
      <div className="flex flex-wrap gap-2">
        <Badge tone="terra">{HEALTH_SECTIONS.find((s) => s.id === a.section)?.title}</Badge>
        <Badge>{KIND_LABEL[a.kind]}</Badge>
        <Badge tone={a.status === 'published' ? 'olive' : 'warn'}>{HEALTH_STATUS_LABEL[a.status]}</Badge>
      </div>
      <h1 className="mt-3 text-title font-extrabold text-olive-800">{a.title}</h1>
      {a.summary && <p className="mt-3 text-lg text-ink-700">{a.summary}</p>}
      <dl className="mt-6 grid gap-3 rounded-panel bg-sand p-5 text-sm sm:grid-cols-2">
        <div><dt className="text-ink-500">Auteur</dt><dd className="font-semibold">{a.authorName || 'Non renseigné'}</dd></div>
        <div><dt className="text-ink-500">Qualification</dt><dd className="font-semibold">{a.authorQualification || 'Non renseignée'}</dd></div>
        <div><dt className="text-ink-500">Date de publication</dt><dd className="font-semibold">{fmt(a.publishedAt)}</dd></div>
        <div><dt className="text-ink-500">Dernière révision</dt><dd className="font-semibold">{fmt(a.reviewedAt)}{a.reviewerName ? `, par ${a.reviewerName}` : ''}</dd></div>
        <div className="sm:col-span-2"><dt className="text-ink-500">Statut de validation éditoriale</dt><dd className="font-semibold">{HEALTH_STATUS_LABEL[a.status]}</dd></div>
      </dl>
      {a.videoUrl && (
        <a href={a.videoUrl} target="_blank" rel="noreferrer" className="press mt-6 flex items-center gap-3 rounded-panel bg-olive-800 p-5 font-semibold text-cream">
          <PlayCircle className="h-8 w-8" aria-hidden /> Regarder la vidéo (s’ouvre dans un nouvel onglet)
        </a>
      )}
      <div className="prose-mm mt-8 max-w-prose whitespace-pre-line text-[17px] leading-relaxed text-ink-700">{a.body}</div>
      <section className="mt-8">
        <h2 className="text-lg font-extrabold text-olive-800">Sources</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-700">
          {a.sources.length ? a.sources.map((s) => <li key={s}>{s}</li>) : <li>Aucune source renseignée</li>}
        </ul>
      </section>
      <div className="mt-8"><HealthDisclaimer /></div>
    </article>
  );
}
