import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, CalendarDays, ShoppingBasket, Refrigerator, Lock, RefreshCw, Wallet, HeartPulse, Store, Clock, Check, ChevronDown, Smartphone,
} from 'lucide-react';
import { Logo, btn, ButtonLink, Chip } from '../components/ui';
import { RecipeVisual } from '../components/RecipeVisual';
import { useApp, useContent } from '../state/AppProvider';
import { generatePlan, replaceMeal } from '../lib/generator';
import { SLOTS, SLOT_LABEL, CUISINES, CUISINE_LABEL } from '../data/reference';
import { formatMinutes, newSeed, todayISO } from '../lib/util';
import { totalMinutes } from '../lib/recipeUtils';
import type { CuisineId, MealPlan, MealSlot } from '../lib/types';
import { formatMoney } from '../lib/money';
import { SUPPORT_EMAIL } from '../lib/config';

const HERO_IDS = ['thieboudienne', 'ratatouille', 'yassa-poulet', 'couscous-legumes', 'attieke-poisson-braise'];

/** Ancre interne compatible avec le routage par hash (#/…) : défilement sans changer l'URL. */
const jump = (id: string) => (e: { preventDefault(): void }) => {
  e.preventDefault();
  const el = document.getElementById(id);
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el?.focus({ preventScroll: true });
};

export default function Landing() {
  const { recipeMap, published, offers, ready } = useContent();
  const { prefs } = useApp();
  const hero = HERO_IDS.map((id) => recipeMap.get(id)).filter(Boolean);
  const startHref = prefs.onboarded ? '/app' : '/demarrer';

  return (
    <div className="min-h-dvh bg-cream text-ink">
      <a href="#hero" onClick={jump('hero')} className="sr-only focus:not-sr-only">Aller au contenu</a>
      <header className="sticky top-0 z-40 border-b border-ink/[.05] bg-cream/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm font-semibold text-ink-700 md:flex" aria-label="Sections">
            <a href="#fonctionnalites" onClick={jump('fonctionnalites')} className="hover:text-olive-600">Fonctionnalités</a>
            <a href="#catalogue" onClick={jump('catalogue')} className="hover:text-olive-600">Recettes</a>
            <a href="#tarifs" onClick={jump('tarifs')} className="hover:text-olive-600">Tarifs</a>
            <a href="#faq" onClick={jump('faq')} className="hover:text-olive-600">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/connexion" className="hidden text-sm font-semibold text-ink-700 hover:text-olive-600 sm:block">Se connecter</Link>
            <ButtonLink to={startHref} size="sm">{prefs.onboarded ? 'Ouvrir mon menu' : 'Commencer'}</ButtonLink>
          </div>
        </div>
      </header>

      {/* ───────── Hero ───────── */}
      <section id="hero" tabIndex={-1} className="outline-none scroll-mt-16 relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-10 md:grid-cols-[1.05fr_1fr] md:pt-16">
          <div className="animate-rise">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-[.12em] text-terra-600 ring-1 ring-terra-100">
              Ne vous demandez plus ce que vous allez cuisiner aujourd’hui
            </p>
            <h1 className="text-[2.4rem] font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.6rem]">
              Vos repas de la semaine, <span className="text-olive-500">prêts en quelques secondes.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-500">
              MonMenu compose vos menus à partir de recettes maliennes, sénégalaises, ivoiriennes, d’Afrique centrale, du Maghreb et d’Europe,
              selon votre foyer, votre temps et votre budget. Puis il prépare votre liste de courses.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={startHref} className={btn('accent', 'lg')}>
                Créer mon menu gratuitement <ArrowRight className="h-5 w-5" />
              </Link>
              <a href="#demo" onClick={jump('demo')} className={btn('secondary', 'lg')}>Voir la démonstration</a>
            </div>
            <p className="mt-4 text-sm text-ink-500">Sans compte pour commencer · Fonctionne sur téléphone, tablette et ordinateur</p>
          </div>
          <div className="relative mx-auto grid w-full max-w-md grid-cols-6 grid-rows-6 gap-3 md:max-w-none" aria-hidden>
            {hero.length > 0 &&
              [
                'col-span-4 row-span-4',
                'col-span-2 row-span-2',
                'col-span-2 row-span-2',
                'col-span-3 row-span-2',
                'col-span-3 row-span-2',
              ].map((cls, i) =>
                hero[i] ? (
                  <div key={hero[i]!.id} className={`${cls} relative overflow-hidden rounded-3xl shadow-lift ring-1 ring-black/5`} style={{ animation: `rise .5s ${i * 80}ms both` }}>
                    <RecipeVisual recipe={hero[i]!} />
                    <span className="absolute bottom-2 left-2 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-ink shadow-sm">
                      {hero[i]!.name}
                    </span>
                  </div>
                ) : null,
              )}
          </div>
        </div>
      </section>

      {/* ───────── Démo interactive ───────── */}
      <section id="demo" tabIndex={-1} className="outline-none scroll-mt-16 bg-white py-16">
        <div className="mx-auto max-w-6xl px-5">
          <SectionTitle eyebrow="Essayez maintenant" title="Votre menu du jour, en direct">
            Choisissez une cuisine et la taille de votre foyer : le moteur compose un menu à partir du catalogue réel de MonMenu. Remplacez un plat d’un geste.
          </SectionTitle>
          {ready ? <LiveDemo /> : <div className="h-64 animate-pulse rounded-3xl bg-cream-100" />}
        </div>
      </section>

      {/* ───────── Fonctionnalités ───────── */}
      <section id="fonctionnalites" tabIndex={-1} className="outline-none scroll-mt-16 py-16">
        <div className="mx-auto max-w-6xl px-5">
          <SectionTitle eyebrow="Tout au même endroit" title="De l’idée de repas jusqu’au panier" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: CalendarDays, title: 'Menus sur 1, 7 ou 30 jours', text: 'Petit-déjeuner, déjeuner et dîner, en respectant vos cuisines préférées, votre temps et les ingrédients à éviter.' },
              { icon: Lock, title: 'Verrouillez ce qui vous plaît', text: 'Gardez les plats choisis et régénérez uniquement les autres. Remplacez un repas en un geste.' },
              { icon: ShoppingBasket, title: 'Liste de courses automatique', text: 'Quantités adaptées au nombre de personnes, ingrédients fusionnés et classés par rayon.' },
              { icon: Refrigerator, title: 'Avec ce que j’ai', text: 'Cochez vos ingrédients disponibles : MonMenu propose les recettes possibles et indique ce qui manque.' },
              { icon: Wallet, title: 'Budget en FCFA ou en euros', text: 'Renseignez vos propres prix pour suivre le coût de vos courses. Aucun prix inventé.' },
              { icon: HeartPulse, title: 'Espace santé encadré', text: 'Contenus éducatifs relus et validés par des professionnels de santé avant toute publication.' },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-3xl bg-white p-6 shadow-card ring-1 ring-ink/[.04]">
                <span className="mb-4 inline-flex rounded-2xl bg-olive-50 p-3 text-olive-600"><Icon className="h-6 w-6" /></span>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="mt-1.5 leading-relaxed text-ink-500">{text}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4 rounded-3xl bg-olive-500 p-6 text-white">
            <Smartphone className="h-8 w-8 shrink-0" />
            <p className="flex-1 text-[15px]">
              <strong>Installable comme une application</strong> sur Android et iPhone, légère et pensée pour les connexions lentes : vos menus restent disponibles hors ligne.
            </p>
          </div>
        </div>
      </section>

      {/* ───────── Catalogue ───────── */}
      <section id="catalogue" tabIndex={-1} className="outline-none scroll-mt-16 bg-white py-16">
        <div className="mx-auto max-w-6xl px-5">
          <CatalogPreview />
          <p className="mt-6 text-center text-sm text-ink-500">
            {published.length} recettes de démonstration disponibles au lancement. Quantités, durées et allergènes en cours de validation éditoriale.
          </p>
        </div>
      </section>

      {/* ───────── Tarifs ───────── */}
      <section id="tarifs" tabIndex={-1} className="outline-none scroll-mt-16 py-16">
        <div className="mx-auto max-w-6xl px-5">
          <SectionTitle eyebrow="Tarifs" title="Commencez gratuitement, évoluez quand vous voulez" />
          <div className="grid gap-4 md:grid-cols-3">
            {offers.map((o) => (
              <div key={o.id} className={`flex flex-col rounded-3xl p-7 ${o.id === 'premium' ? 'bg-olive-500 text-white shadow-lift' : 'bg-white shadow-card ring-1 ring-ink/[.04]'}`}>
                <p className="text-sm font-bold uppercase tracking-wider opacity-80">{o.name}</p>
                <p className="mt-2 text-3xl font-extrabold">
                  {o.priceFcfa === 0 ? '0 FCFA' : formatMoney(o.priceFcfa, 'XOF')}
                  {o.priceFcfa > 0 && <span className="text-base font-semibold opacity-70"> / mois</span>}
                </p>
                <p className={`mt-1 text-sm ${o.id === 'premium' ? 'text-white/80' : 'text-ink-500'}`}>
                  Europe : {o.priceEur === null ? 'tarif bientôt disponible' : o.priceEur === 0 ? 'gratuit' : `${formatMoney(o.priceEur, 'EUR')} / mois`}
                </p>
                <p className={`mt-3 text-[15px] ${o.id === 'premium' ? 'text-white/90' : 'text-ink-500'}`}>{o.tagline}</p>
                <ul className="mt-5 flex-1 space-y-2.5">
                  {o.features.map((f) => (
                    <li key={f} className="flex gap-2 text-[15px]">
                      <Check className={`mt-0.5 h-5 w-5 shrink-0 ${o.id === 'premium' ? 'text-terra-100' : 'text-olive-500'}`} /> {f}
                    </li>
                  ))}
                </ul>
                <Link to={o.id === 'free' ? startHref : '/app/offres'} className={btn(o.id === 'premium' ? 'accent' : 'secondary', 'md', 'mt-6 w-full')}>
                  {o.id === 'free' ? 'Commencer gratuitement' : `Choisir ${o.name}`}
                </Link>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-sm text-ink-500">Paiement mensuel sans engagement. Moyens de paiement locaux en cours d’intégration.</p>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-terra-50 p-6 ring-1 ring-terra-100">
            <div className="flex items-center gap-3">
              <Store className="h-7 w-7 text-terra-600" />
              <p className="text-[15px]"><strong>Boutique de guides PDF</strong> — 30 jours de menus africains ou européens, organisation des repas en famille… dès 2 500 FCFA.</p>
            </div>
            <ButtonLink to="/app/boutique" variant="secondary" size="sm">Découvrir les guides</ButtonLink>
          </div>
        </div>
      </section>

      {/* ───────── Fondateur ───────── */}
      <section className="bg-white py-16">
        <div className="mx-auto grid max-w-5xl items-center gap-10 px-5 md:grid-cols-[auto_1fr]">
          <div className="relative mx-auto h-48 w-48 overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-olive-400 to-olive-700 shadow-lift">
            <span className="absolute inset-0 grid place-items-center text-6xl font-extrabold text-cream/90">MS</span>
            <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-ink-500">photo à venir</span>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[.14em] text-terra-600">Le fondateur</p>
            <h2 className="text-3xl font-extrabold tracking-tight">Dr Mamari Sacko</h2>
            <p className="mt-1 font-semibold text-olive-600">Pharmacien · Bamako, Mali</p>
            <p className="mt-4 text-lg leading-relaxed text-ink-500">
              « Chaque jour, des familles se posent la même question : qu’allons-nous manger ? MonMenu est né à Bamako pour y répondre simplement,
              avec nos plats, nos produits et notre réalité, au Mali, en Afrique et dans la diaspora. »
            </p>
          </div>
        </div>
      </section>

      {/* ───────── FAQ ───────── */}
      <section id="faq" tabIndex={-1} className="outline-none scroll-mt-16 py-16">
        <div className="mx-auto max-w-3xl px-5">
          <SectionTitle eyebrow="Questions fréquentes" title="Tout ce qu’il faut savoir" />
          <div className="space-y-3">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group rounded-2xl bg-white p-5 shadow-card ring-1 ring-ink/[.04]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {q}
                  <ChevronDown className="h-5 w-5 shrink-0 text-ink-500 transition group-open:rotate-180" />
                </summary>
                <p className="mt-3 leading-relaxed text-ink-500">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 pb-16">
        <div className="mx-auto max-w-6xl rounded-[2.5rem] bg-ink px-6 py-14 text-center text-cream">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Ce soir, vous savez déjà ce que vous mangez.</h2>
          <Link to={startHref} className={btn('accent', 'lg', 'mt-8')}>
            Créer mon menu gratuitement <ArrowRight className="h-5 w-5" />
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

const FAQ: [string, string][] = [
  ['Faut-il créer un compte pour essayer ?', 'Non. Vous pouvez générer votre menu et explorer les recettes en mode invité. Créez un compte gratuit pour retrouver vos menus sur tous vos appareils.'],
  ['D’où viennent les recettes ?', 'Le catalogue de lancement compte 60 recettes de démonstration (Mali, Sénégal, Côte d’Ivoire, Afrique centrale, Maghreb, Europe). Elles sont identifiées comme telles jusqu’à leur validation par l’équipe éditoriale.'],
  ['Les prix des ingrédients sont-ils fournis ?', 'Non. Les prix varient selon les marchés et les saisons. Vous saisissez vos propres prix, en FCFA ou en euros, et MonMenu calcule le coût estimé de vos menus et de vos courses. Aucune conversion de devise n’est appliquée.'],
  ['Les contenus santé remplacent-ils un avis médical ?', 'Non. L’espace santé propose uniquement des contenus éducatifs généraux, relus et validés par des professionnels de santé. Il ne remplace jamais une consultation. MonMenu ne collecte aucune donnée médicale.'],
  ['Comment fonctionne le paiement ?', 'Les abonnements et les guides se paient en ligne via des prestataires de paiement sécurisés. Un guide n’est téléchargeable qu’après confirmation du paiement par le serveur.'],
  ['Puis-je supprimer mon compte ?', 'Oui, à tout moment depuis « Mon compte ». Vous pouvez aussi exporter toutes vos données.'],
];

function SectionTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      <p className="mb-2 text-xs font-bold uppercase tracking-[.14em] text-terra-600">{eyebrow}</p>
      <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h2>
      {children && <p className="mt-3 text-lg text-ink-500">{children}</p>}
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

  return (
    <div className="rounded-[2rem] bg-cream p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Cuisine">
          <Chip active={mode === 'mix'} onClick={() => { setMode('mix'); setOverride(null); }}>Mélange</Chip>
          <Chip active={mode === 'afrique'} onClick={() => { setMode('afrique'); setOverride(null); }}>Afrique</Chip>
          <Chip active={mode === 'europe'} onClick={() => { setMode('europe'); setOverride(null); }}>Europe</Chip>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-ink-700">Foyer</span>
          <div className="flex items-center rounded-full bg-white ring-1 ring-ink/10">
            <button type="button" className="h-9 w-9 text-lg font-bold" onClick={() => setPeople((p) => Math.max(1, p - 1))} aria-label="Moins de personnes">−</button>
            <span className="w-16 text-center text-sm font-bold" aria-live="polite">{people} pers.</span>
            <button type="button" className="h-9 w-9 text-lg font-bold" onClick={() => setPeople((p) => Math.min(20, p + 1))} aria-label="Plus de personnes">+</button>
          </div>
          <button type="button" onClick={() => { setSeed(newSeed()); setOverride(null); }} className={btn('primary', 'sm')}>
            <RefreshCw className="h-4 w-4" /> Nouveau menu
          </button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {SLOTS.map((slot) => {
          const r = plan.days[0].meals[slot].recipeId ? byId.get(plan.days[0].meals[slot].recipeId!) : null;
          return (
            <div key={slot} className="overflow-hidden rounded-3xl bg-white shadow-card">
              <div className="relative aspect-[16/10]">
                {r && <RecipeVisual recipe={r} />}
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-olive-700">{SLOT_LABEL[slot]}</span>
              </div>
              <div className="flex items-start justify-between gap-3 p-4">
                <div>
                  <p className="font-bold">{r?.name ?? 'Aucune recette'}</p>
                  {r && (
                    <p className="mt-0.5 flex items-center gap-1 text-sm text-ink-500">
                      <Clock className="h-3.5 w-3.5" /> {formatMinutes(totalMinutes(r))} · {r.country}
                    </p>
                  )}
                </div>
                <button type="button" onClick={() => swap(slot)} className="rounded-full p-2 text-olive-600 ring-1 ring-olive-200 hover:bg-olive-50" aria-label={`Remplacer le ${SLOT_LABEL[slot].toLowerCase()}`}>
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CatalogPreview() {
  const { published } = useContent();
  const [cuisine, setCuisine] = useState<CuisineId>('mali');
  const list = published.filter((r) => r.cuisine === cuisine).slice(0, 4);
  return (
    <>
      <SectionTitle eyebrow="Le catalogue" title="Des saveurs d’ici et d’ailleurs" />
      <div className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1 sm:justify-center">
        {CUISINES.map((c) => (
          <Chip key={c.id} active={cuisine === c.id} onClick={() => setCuisine(c.id)}>
            {c.label}
          </Chip>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {list.map((r) => (
          <Link key={r.id} to={`/app/recettes/${r.id}`} className="group overflow-hidden rounded-3xl bg-cream shadow-card">
            <div className="aspect-square overflow-hidden">
              <RecipeVisual recipe={r} className="transition duration-500 group-hover:scale-105" />
            </div>
            <div className="p-3.5">
              <p className="text-xs font-semibold text-terra-600">{r.country}</p>
              <p className="font-bold leading-snug">{r.name}</p>
            </div>
          </Link>
        ))}
      </div>
      <p className="mt-6 text-center">
        <Link to="/app/recettes" className="font-semibold text-olive-600 underline-offset-4 hover:underline">
          Parcourir les recettes {CUISINE_LABEL[cuisine] ? `(${CUISINE_LABEL[cuisine].toLowerCase()} et autres)` : ''} →
        </Link>
      </p>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-ink/[.06] bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:grid-cols-2 md:grid-cols-4">
        <div className="sm:col-span-2">
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-ink-500">Ne vous demandez plus ce que vous allez cuisiner aujourd’hui. Une initiative née à Bamako, Mali.</p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-bold">Contact</p>
          {SUPPORT_EMAIL ? (
            <a href={`mailto:${SUPPORT_EMAIL}`} className="block text-ink-500 hover:text-olive-600">{SUPPORT_EMAIL}</a>
          ) : (
            <p className="text-ink-500">Adresse de contact en cours de configuration</p>
          )}
          <p className="text-ink-500">Bamako, Mali</p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-bold">Informations</p>
          <Link to="/legal/conditions" className="block text-ink-500 hover:text-olive-600">Conditions d’utilisation</Link>
          <Link to="/legal/confidentialite" className="block text-ink-500 hover:text-olive-600">Politique de confidentialité</Link>
          <Link to="/legal/sante" className="block text-ink-500 hover:text-olive-600">Charte éditoriale santé</Link>
        </div>
      </div>
      <p className="border-t border-ink/[.06] py-5 text-center text-xs text-ink-300">© {new Date().getFullYear()} MonMenu. Tous droits réservés.</p>
    </footer>
  );
}
