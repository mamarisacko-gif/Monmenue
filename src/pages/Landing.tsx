import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Refrigerator, Lock, RefreshCw, Wallet, HeartPulse, Store, Clock, Check, ChevronDown, Smartphone } from 'lucide-react';
import { Logo, btn, ButtonLink, Chip } from '../components/ui';
import { RecipeVisual } from '../components/RecipeVisual';
import { useApp, useContent } from '../state/AppProvider';
import { generatePlan, replaceMeal } from '../lib/generator';
import { SLOT_LABEL, CUISINES } from '../data/reference';
import { formatMinutes, newSeed, todayISO } from '../lib/util';
import { totalMinutes } from '../lib/recipeUtils';
import type { CuisineId, MealPlan, MealSlot } from '../lib/types';
import { formatMoney } from '../lib/money';
import { asset } from '../lib/site';
import { DEFAULT_DESCRIPTION, organizationJsonLd, useSeo } from '../lib/seo';
import { resolveContact, whatsappUrl } from '../lib/contact';

const CUISINE_PHOTO: Record<CuisineId, string> = {
  mali: 'tiguadeguena',
  senegal: 'yassa-poulet',
  cote_ivoire: 'attieke-poisson-braise',
  afrique_centrale: 'ndole',
  maghreb: 'couscous-legumes',
  europe: 'ratatouille',
};

/** Ancre interne : défilement doux et focus sur la section, sans changer l'adresse. */
const jump = (id: string) => (e: { preventDefault(): void }) => {
  e.preventDefault();
  const el = document.getElementById(id);
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el?.focus({ preventScroll: true });
};

const STEPS = [
  { title: 'Dites-nous qui mange', text: 'Nombre de personnes, cuisines préférées, temps disponible, ingrédients à éviter. Deux minutes, sans compte.' },
  { title: 'Recevez votre menu', text: 'Pour la journée, la semaine ou le mois. Changez un plat d’un geste, gardez ceux qui vous plaisent.' },
  { title: 'Faites vos courses', text: 'Une liste regroupée par rayon, avec les quantités pour votre foyer. Ajoutez vos prix pour suivre la dépense.' },
];

export default function Landing() {
  const { recipeMap, published, offers, ready } = useContent();
  const { prefs } = useApp();
  useSeo({ title: 'Menus de la semaine, recettes et liste de courses', description: DEFAULT_DESCRIPTION, jsonLd: organizationJsonLd() });
  const startHref = prefs.onboarded ? '/app' : '/demarrer';
  const startLabel = prefs.onboarded ? 'Ouvrir mon menu' : 'Composer mon menu';
  const counts = useMemo(() => {
    const m = new Map<CuisineId, number>();
    published.forEach((r) => m.set(r.cuisine, (m.get(r.cuisine) ?? 0) + 1));
    return m;
  }, [published]);

  return (
    <div className="min-h-dvh bg-cream text-ink">
      <header className="material sticky top-0 z-40" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 lg:px-10">
          <Link to="/" aria-label="MonMenu, accueil" className="flex h-11 items-center"><Logo /></Link>
          <nav className="hidden items-center gap-8 text-[15px] font-semibold text-ink-700 lg:flex" aria-label="Sections">
            <a href="#essai" onClick={jump('essai')} className="inline-flex min-h-11 items-center hover:text-olive-700">Essayer</a>
            <a href="#cuisines" onClick={jump('cuisines')} className="inline-flex min-h-11 items-center hover:text-olive-700">Recettes</a>
            <a href="#tarifs" onClick={jump('tarifs')} className="inline-flex min-h-11 items-center hover:text-olive-700">Tarifs</a>
            <a href="#questions" onClick={jump('questions')} className="inline-flex min-h-11 items-center hover:text-olive-700">Questions</a>
          </nav>
          <div className="flex items-center gap-1 sm:gap-2">
            <Link to="/connexion" className="press hidden h-11 items-center rounded-full px-4 text-[15px] font-semibold text-ink-700 hover:bg-ink/5 sm:inline-flex">Se connecter</Link>
            <ButtonLink to={startHref} size="sm">{prefs.onboarded ? 'Ouvrir mon menu' : 'Commencer'}</ButtonLink>
          </div>
        </div>
      </header>

      {/* Accueil : la promesse en titre, la table en photo. Une seule entrée orchestrée, au chargement. */}
      <section id="haut" tabIndex={-1} className="relative outline-none">
        <div className="mx-auto grid max-w-7xl gap-7 px-5 pb-12 pt-2 md:min-h-[min(84svh,760px)] md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-center md:gap-12 md:pb-16 md:pt-6 lg:px-10">
          <div className="stage max-w-xl">
            <h1 className="text-display text-olive-800" style={{ ['--d' as string]: '0ms', ['--rise' as string]: '20px' }}>
              Ne vous demandez plus ce que vous allez cuisiner aujourd’hui.
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-ink-700" style={{ ['--d' as string]: '110ms', ['--rise' as string]: '12px' }}>
              MonMenu prépare vos idées de repas, votre semaine et votre liste de courses selon votre foyer, vos goûts et votre budget.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3" style={{ ['--d' as string]: '180ms', ['--rise' as string]: '8px' }}>
              <Link to={startHref} className={btn('accent', 'lg')}>{startLabel}</Link>
              <a href="#essai" onClick={jump('essai')} className={btn('secondary', 'lg')}>Essayer sans compte</a>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-500" style={{ ['--d' as string]: '180ms', ['--rise' as string]: '0px' }}>Plats du Mali, du Sénégal, de Côte d’Ivoire, d’Afrique centrale, du Maghreb et d’Europe. Gratuit pour commencer.</p>
          </div>
          <figure className="relative -mx-5 order-first md:order-none md:mx-0">
            <picture>
              <img
                src={asset('photos/hero-table-1280.webp')}
                srcSet={`${asset('photos/hero-table-640.webp')} 640w, ${asset('photos/hero-table-1280.webp')} 1280w`}
                sizes="(min-width: 768px) 55vw, 100vw"
                width={1280}
                height={720}
                alt="Une table de déjeuner familial : thiéboudienne, poulet yassa, ratatouille, pain et jus de bissap."
                {...({ fetchpriority: 'high' } as Record<string, string>)}
                decoding="async"
                className="aspect-[16/10] w-full bg-sand object-cover md:aspect-[5/6] md:rounded-photo lg:aspect-[4/5]"
                style={{ animation: 'fade-only 700ms ease both' }}
              />
            </picture>
            <figcaption className="px-5 pt-2 text-xs text-ink-500 md:px-0">Image d’illustration générée.</figcaption>
          </figure>
        </div>
      </section>

      {/* Essai en direct, sur le vrai catalogue */}
      <section id="essai" tabIndex={-1} className="scroll-mt-20 bg-sand py-16 outline-none md:py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-10">
          <SectionTitle title="Votre menu du jour, tout de suite">
            Choisissez une cuisine et le nombre de personnes. Le menu est composé à partir du catalogue de MonMenu. Changez un plat si vous voulez.
          </SectionTitle>
          {ready ? <LiveDemo /> : <div className="aspect-[16/7] rounded-photo bg-cream" />}
        </div>
      </section>

      {/* Comment ça marche : une vraie séquence, donc numérotée */}
      <section className="py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-10">
          <SectionTitle title="Comment ça marche" />
          <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
            {STEPS.map((st, i) => (
              <li key={st.title} className="border-t-2 border-olive-800 pt-5">
                <span className="tnum text-sm font-bold text-terra-700">Étape {i + 1}</span>
                <h3 className="mt-2 text-xl font-bold tracking-tight">{st.title}</h3>
                <p className="mt-2 max-w-sm leading-relaxed text-ink-500">{st.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Les cuisines : la grande surface olive de la page */}
      <section id="cuisines" tabIndex={-1} className="scroll-mt-20 bg-olive-800 py-16 text-cream outline-none md:py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-10">
          <div className="mb-10 max-w-2xl">
            <h2 className="text-title">Six cuisines, {published.length} recettes pour commencer</h2>
            <p className="mt-3 text-lg text-cream/75">Des plats de tous les jours et des plats de fête, avec des ingrédients qu’on trouve au marché.</p>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {CUISINES.map((c) => {
              const r = recipeMap.get(CUISINE_PHOTO[c.id]);
              const n = counts.get(c.id) ?? 0;
              return (
                <li key={c.id}>
                  <Link to={`/app/recettes?cuisine=${c.id}`} className="press group relative block aspect-[4/5] overflow-hidden rounded-photo bg-olive-700 sm:aspect-[4/3]">
                    {r && <RecipeVisual recipe={r} alt="" sizes="(min-width: 1024px) 33vw, 50vw" className="transition-transform duration-700 ease-out group-hover:scale-[1.03]" />}
                    <span className="scrim-bottom absolute inset-0" aria-hidden />
                    <span className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                      <span className="block text-lg font-bold text-white sm:text-xl">{c.label}</span>
                      <span className="tnum block text-sm text-cream/80">{n} recette{n > 1 ? 's' : ''}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="mt-6 max-w-2xl text-sm text-cream/65">
            Recettes de démonstration : quantités, durées et allergènes sont en cours de validation par l’équipe éditoriale. Les photos sont des images d’illustration générées.
          </p>
        </div>
      </section>

      {/* Ce que MonMenu fait en plus : liste éditoriale, pas une grille de cartes identiques */}
      <section className="py-16 md:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center lg:px-10">
          <div>
            <SectionTitle title="Le reste, MonMenu s’en occupe" />
            <dl className="space-y-7">
              {[
                { icon: Refrigerator, t: 'Avec ce que vous avez', d: 'Cochez ce qu’il reste au frigo : MonMenu propose les recettes possibles et dit ce qui manque.' },
                { icon: Wallet, t: 'Vos prix, en FCFA ou en euros', d: 'Notez ce que vous payez au marché pour suivre le coût des courses. Aucun prix n’est inventé, aucune conversion n’est faite.' },
                { icon: Lock, t: 'Les plats que vous aimez restent', d: 'Gardez un repas, refaites le reste du menu.' },
                { icon: Smartphone, t: 'Sur le téléphone, même avec peu de réseau', d: 'S’installe comme une application, reste léger, et garde vos menus quand la connexion coupe.' },
              ].map(({ icon: Icon, t, d }) => (
                <div key={t} className="flex gap-4">
                  <dt className="sr-only">{t}</dt>
                  <Icon className="mt-1 h-6 w-6 shrink-0 text-olive-600" aria-hidden />
                  <dd>
                    <p className="font-bold">{t}</p>
                    <p className="mt-1 leading-relaxed text-ink-500">{d}</p>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="grid grid-cols-5 gap-3">
            {['garba', 'mafe', 'chakchouka'].map((id, i) => {
              const r = recipeMap.get(id);
              return r ? (
                <Link key={id} to={`/app/recettes/${id}`} className={`press relative overflow-hidden rounded-photo ${['col-span-5 aspect-[16/9]', 'col-span-5 aspect-[4/3] sm:col-span-3 sm:aspect-auto sm:h-48', 'col-span-5 aspect-[4/3] sm:col-span-2 sm:aspect-auto sm:h-48'][i]}`}>
                  <RecipeVisual recipe={r} sizes="(min-width: 768px) 45vw, 100vw" />
                  <span className="absolute bottom-3 left-3 rounded-full bg-cream/95 px-3 py-1 text-[13px] font-semibold text-ink">{r.name}</span>
                </Link>
              ) : null;
            })}
          </div>
        </div>
      </section>

      {/* Santé : note honnête */}
      <section className="px-5 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 rounded-photo bg-terra-50 p-6 sm:flex-row sm:items-center sm:gap-6 sm:p-8">
          <HeartPulse className="h-8 w-8 shrink-0 text-terra-700" aria-hidden />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">Un espace santé relu par des professionnels</h2>
            <p className="mt-1 max-w-3xl text-[15px] leading-relaxed text-ink-700">
              Des contenus éducatifs généraux sur l’alimentation, publiés seulement après relecture par un professionnel de santé. Ils ne remplacent pas une consultation.
              MonMenu ne demande aucune donnée médicale.
            </p>
          </div>
        </div>
      </section>

      {/* Tarifs */}
      <section id="tarifs" tabIndex={-1} className="scroll-mt-20 py-16 outline-none md:py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-10">
          <SectionTitle title="Gratuit pour commencer">Payez au mois, sans engagement, si vous voulez aller plus loin.</SectionTitle>
          <div className="grid gap-4 md:grid-cols-3">
            {offers.map((o) => {
              const featured = o.id === 'premium';
              return (
                <div key={o.id} className={`flex flex-col rounded-photo p-6 sm:p-7 ${featured ? 'bg-olive-800 text-cream' : 'bg-white ring-1 ring-ink/[.06]'}`}>
                  <h3 className="text-lg font-bold">{o.name}</h3>
                  <p className="tnum mt-3 text-[2.2rem] font-extrabold leading-none tracking-tight">
                    {o.priceFcfa === 0 ? '0 FCFA' : formatMoney(o.priceFcfa, 'XOF')}
                    {o.priceFcfa > 0 && <span className={`text-base font-semibold ${featured ? 'text-cream/70' : 'text-ink-500'}`}> par mois</span>}
                  </p>
                  <p className={`mt-2 text-sm ${featured ? 'text-cream/70' : 'text-ink-500'}`}>
                    En Europe : {o.priceEur === null ? 'tarif bientôt disponible' : o.priceEur === 0 ? 'gratuit' : `${formatMoney(o.priceEur, 'EUR')} par mois`}
                  </p>
                  <p className={`mt-4 text-[15px] ${featured ? 'text-cream/90' : 'text-ink-700'}`}>{o.tagline}</p>
                  <ul className="mt-5 flex-1 space-y-2.5">
                    {o.features.map((f) => (
                      <li key={f} className="flex gap-2.5 text-[15px]">
                        <Check className={`mt-0.5 h-5 w-5 shrink-0 ${featured ? 'text-terra-300' : 'text-olive-600'}`} aria-hidden /> {f}
                      </li>
                    ))}
                  </ul>
                  <Link to={o.id === 'free' ? startHref : '/app/offres'} className={btn(featured ? 'accent' : 'secondary', 'md', 'mt-7 w-full')}>
                    {o.id === 'free' ? 'Commencer gratuitement' : `Choisir ${o.name}`}
                  </Link>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-sm text-ink-500">Le paiement en ligne sera ouvert dès la connexion des prestataires de paiement.</p>
          <div className="mt-10 flex flex-col gap-4 border-t border-ink/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Store className="mt-0.5 h-6 w-6 shrink-0 text-terra-700" aria-hidden />
              <p className="max-w-2xl text-[15px]">
                <strong>Guides PDF.</strong> Trente jours de menus africains ou européens, l’organisation des repas en famille… à partir de 2 500 FCFA.
              </p>
            </div>
            <ButtonLink to="/app/boutique" variant="secondary" size="sm">Voir les guides</ButtonLink>
          </div>
        </div>
      </section>

      {/* Questions */}
      <section id="questions" tabIndex={-1} className="scroll-mt-20 bg-sand py-16 outline-none md:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:px-10">
          <div>
            <SectionTitle title="Vos questions" />
            <p className="-mt-4 max-w-sm text-[15px] text-ink-500">MonMenu est une initiative du Dr Mamari Sacko, pharmacien à Bamako, au Mali.</p>
          </div>
          <div className="divide-y divide-ink/10 border-y border-ink/10">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown className="h-5 w-5 shrink-0 text-ink-500 transition-transform duration-200 group-open:rotate-180" aria-hidden />
                </summary>
                <p className="-mt-1 pb-5 leading-relaxed text-ink-700">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-olive-800 px-5 py-16 text-cream md:py-24 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <h2 className="text-title max-w-2xl">Ce soir, vous savez déjà ce que vous mangez.</h2>
          <Link to={startHref} className={btn('accent', 'lg', 'self-start md:self-auto')}>{startLabel}</Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

const FAQ: [string, string][] = [
  ['Faut-il créer un compte pour essayer ?', 'Non. Vous pouvez générer votre menu et explorer les recettes en mode invité. Créez un compte gratuit pour retrouver vos menus sur tous vos appareils.'],
  ['D’où viennent les recettes ?', 'Le catalogue de lancement compte 60 recettes de démonstration (Mali, Sénégal, Côte d’Ivoire, Afrique centrale, Maghreb, Europe). Elles sont identifiées comme telles jusqu’à leur validation par l’équipe éditoriale. Les photos sont des images d’illustration générées, en attendant les photos des plats réalisés.'],
  ['Les prix des ingrédients sont-ils fournis ?', 'Non. Les prix varient selon les marchés et les saisons. Vous saisissez vos propres prix, en FCFA ou en euros, et MonMenu calcule le coût estimé de vos menus et de vos courses. Aucune conversion de devise n’est appliquée.'],
  ['Les contenus santé remplacent-ils un avis médical ?', 'Non. L’espace santé propose uniquement des contenus éducatifs généraux, relus et validés par des professionnels de santé. Il ne remplace jamais une consultation. MonMenu ne collecte aucune donnée médicale.'],
  ['Comment fonctionne le paiement ?', 'Les abonnements et les guides se paient en ligne via des prestataires de paiement sécurisés. Un guide n’est téléchargeable qu’après confirmation du paiement par le serveur.'],
  ['Puis-je supprimer mon compte ?', 'Oui, à tout moment depuis « Mon compte ». Vous pouvez aussi exporter toutes vos données.'],
];

function SectionTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-10 max-w-2xl">
      <h2 className="text-title">{title}</h2>
      {children && <p className="mt-3 text-lg leading-relaxed text-ink-500">{children}</p>}
    </div>
  );
}

function LiveDemo() {
  const { published } = useContent();
  const [mode, setMode] = useState<'afrique' | 'europe' | 'mix'>('mix');
  const [people, setPeople] = useState(4);
  const [seed, setSeed] = useState(() => newSeed());
  const cuisines: CuisineId[] = mode === 'afrique' ? ['mali', 'senegal', 'cote_ivoire', 'afrique_centrale'] : mode === 'europe' ? ['europe'] : [];
  const prefs = useMemo(
    () => ({ country: 'ML', language: 'fr' as const, householdSize: people, cuisines, weeklyBudget: null, maxMinutes: 180, avoidIngredients: [], diets: [], onboarded: true }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, people],
  );
  const base = useMemo(() => generatePlan({ recipes: published, prefs, days: 1, startDate: todayISO(), seed }).plan, [published, prefs, seed]);
  const [override, setOverride] = useState<MealPlan | null>(null);
  const plan = override && override.seed === base.seed && override.householdSize === base.householdSize ? override : base;
  const byId = new Map(published.map((r) => [r.id, r]));

  const swap = (slot: MealSlot) => {
    const res = replaceMeal(plan, 0, slot, { recipes: published, prefs, seed: newSeed() });
    setOverride({ ...res.plan, seed: base.seed });
  };

  const meal = (slot: MealSlot) => {
    const id = plan.days[0].meals[slot].recipeId;
    return id ? byId.get(id) : undefined;
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Cuisine">
          {([['mix', 'Un peu de tout'], ['afrique', 'Afrique'], ['europe', 'Europe']] as const).map(([k, label]) => (
            <Chip key={k} active={mode === k} onClick={() => { setMode(k); setOverride(null); }} className={mode === k ? '' : 'bg-cream'}>
              {label}
            </Chip>
          ))}
        </div>
        <div className="flex items-center rounded-full bg-cream" role="group" aria-label="Nombre de personnes">
          <button type="button" className="press grid h-11 w-11 place-items-center rounded-full text-lg font-bold hover:bg-white" onClick={() => setPeople((p) => Math.max(1, p - 1))} aria-label="Une personne de moins">−</button>
          <span className="tnum w-[7.5rem] text-center text-sm font-semibold" aria-live="polite">{people} personne{people > 1 ? 's' : ''}</span>
          <button type="button" className="press grid h-11 w-11 place-items-center rounded-full text-lg font-bold hover:bg-white" onClick={() => setPeople((p) => Math.min(20, p + 1))} aria-label="Une personne de plus">+</button>
        </div>
        <button type="button" onClick={() => { setSeed(newSeed()); setOverride(null); }} className={btn('primary', 'sm', 'sm:ml-auto')}>
          <RefreshCw className="h-4 w-4" aria-hidden /> Un autre menu
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:grid-rows-2 md:gap-4">
        {(['lunch', 'breakfast', 'dinner'] as MealSlot[]).map((slot) => {
          const r = meal(slot);
          const lead = slot === 'lunch';
          return (
            <div key={slot} className={`relative overflow-hidden rounded-photo bg-cream ${lead ? 'aspect-[4/3] md:row-span-2 md:aspect-auto md:min-h-[440px]' : 'aspect-[16/9] md:aspect-auto md:min-h-[210px]'}`}>
              {r ? <RecipeVisual recipe={r} alt="" sizes={lead ? '(min-width: 768px) 60vw, 100vw' : '(min-width: 768px) 40vw, 100vw'} className="absolute inset-0" /> : null}
              <span className="scrim-bottom absolute inset-0" aria-hidden />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-cream/90">{SLOT_LABEL[slot]}</p>
                  <p className={`font-extrabold leading-tight tracking-tight text-white ${lead ? 'text-2xl sm:text-3xl' : 'text-lg'}`}>{r?.name ?? 'Aucune recette ne convient'}</p>
                  {r && (
                    <p className="tnum mt-1 flex items-center gap-1 text-[13px] text-cream/85">
                      <Clock className="h-3.5 w-3.5" aria-hidden /> {formatMinutes(totalMinutes(r))}
                    </p>
                  )}
                </div>
                <button type="button" onClick={() => swap(slot)} className="material press grid h-11 w-11 shrink-0 place-items-center rounded-full text-olive-800" aria-label={`Proposer un autre plat pour le ${SLOT_LABEL[slot].toLowerCase()}`}>
                  <RefreshCw className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SiteFooter() {
  const { settings } = useContent();
  const contact = resolveContact(settings.contact);
  return (
    <footer className="bg-olive-900 text-cream" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-2 md:grid-cols-4 lg:px-10">
        <div className="sm:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-cream/70">Ne vous demandez plus ce que vous allez cuisiner aujourd’hui. Une initiative née à Bamako, au Mali.</p>
        </div>
        <div className="space-y-2.5 text-sm">
          <p className="font-bold">Contact</p>
          <Link to="/contact" className="flex min-h-11 items-center font-semibold text-cream hover:underline">Nous écrire</Link>
          {contact.whatsapp && (
            <a href={whatsappUrl(contact.whatsapp)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center text-cream/70 hover:text-cream">WhatsApp : {contact.whatsapp}</a>
          )}
          {contact.email && <a href={`mailto:${contact.email}`} className="flex min-h-11 items-center break-all text-cream/70 hover:text-cream">{contact.email}</a>}
          <p className="text-cream/70">{contact.city}, {contact.country}</p>
        </div>
        <div className="space-y-2.5 text-sm">
          <p className="font-bold">Informations</p>
          <Link to="/legal/conditions" className="flex min-h-11 items-center text-cream/70 hover:text-cream">Conditions d’utilisation</Link>
          <Link to="/legal/confidentialite" className="flex min-h-11 items-center text-cream/70 hover:text-cream">Confidentialité</Link>
          <Link to="/legal/sante" className="flex min-h-11 items-center text-cream/70 hover:text-cream">Charte éditoriale santé</Link>
        </div>
      </div>
      <p className="mx-auto max-w-7xl border-t border-cream/10 px-5 py-5 text-xs text-cream/50 lg:px-10">© {new Date().getFullYear()} MonMenu</p>
    </footer>
  );
}
