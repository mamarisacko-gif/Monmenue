import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Logo, Notice } from '../components/ui';
import { SiteFooter } from './Landing';
import NotFound from './NotFound';
import { useSeo } from '../lib/seo';

const UPDATED = '18 décembre 2026';
const contact = 'la page Contact de MonMenu (WhatsApp, e-mail ou formulaire)';

type Doc = { title: string; sections: [string, string[]][] };

const DOCS: Record<string, Doc> = {
  conditions: {
    title: 'Conditions d’utilisation',
    sections: [
      ['Objet', [
        'MonMenu est un service d’aide à l’organisation des repas : génération de menus, catalogue de recettes, liste de courses, contenus éducatifs et guides numériques.',
        'L’utilisation du service implique l’acceptation des présentes conditions.',
      ]],
      ['Éditeur', [
        'Le service est édité à l’initiative du Dr Mamari Sacko, pharmacien, Bamako (Mali). Les mentions légales complètes (forme juridique, immatriculation, hébergeur) seront publiées avant l’ouverture commerciale.',
        `Contact : ${contact}.`,
      ]],
      ['Compte', [
        'Le service peut être utilisé sans compte ; les données restent alors sur l’appareil. La création d’un compte permet la sauvegarde et la synchronisation.',
        'Vous êtes responsable de la confidentialité de votre mot de passe.',
      ]],
      ['Recettes et estimations', [
        'Les recettes marquées « Démonstration » n’ont pas encore fait l’objet d’une validation éditoriale. Les durées, quantités et informations sur les allergènes sont indicatives : vérifiez toujours l’étiquetage des produits que vous achetez.',
        'MonMenu ne fournit aucun prix de marché : les coûts affichés sont calculés uniquement à partir des prix que vous saisissez.',
      ]],
      ['Contenus santé', [
        'Les contenus de l’espace Santé sont éducatifs et généraux. Ils ne constituent ni un diagnostic, ni une prescription, ni un régime thérapeutique individualisé, et ne remplacent pas une consultation avec un professionnel de santé.',
      ]],
      ['Abonnements et achats', [
        'Les prix sont affichés toutes taxes comprises dans la devise de votre zone. Un achat n’est confirmé qu’après validation du paiement par le prestataire de paiement ; le téléchargement d’un guide n’est ouvert qu’après cette confirmation.',
        'Les modalités de résiliation, de remboursement et de droit de rétractation applicables seront précisées avant l’ouverture des paiements.',
      ]],
      ['Propriété intellectuelle', [
        'Les textes, guides et éléments graphiques de MonMenu sont protégés. Les guides achetés sont destinés à un usage personnel et familial.',
      ]],
      ['Responsabilité', [
        'MonMenu s’efforce d’assurer l’exactitude des contenus mais ne peut garantir l’absence d’erreur. Adaptez toujours les recettes à vos allergies, intolérances et contraintes de santé.',
      ]],
    ],
  },
  confidentialite: {
    title: 'Politique de confidentialité',
    sections: [
      ['Données traitées', [
        'Sans compte : préférences du foyer (pays, taille, cuisines, budget, temps, ingrédients évités, préférences alimentaires), favoris, menus, liste de courses et prix saisis, enregistrés uniquement sur votre appareil.',
        'Avec un compte : les mêmes données, ainsi que votre adresse e-mail, vos consentements (date et nature) et l’historique de vos commandes, enregistrés sur nos serveurs.',
      ]],
      ['Données que nous ne collectons pas', [
        'MonMenu ne collecte aucun diagnostic, aucune mesure de glycémie ou de tension artérielle et aucun dossier médical. Ne saisissez pas ce type d’information dans les champs libres.',
        'Les paiements sont traités par le prestataire de paiement : MonMenu ne reçoit ni ne conserve vos numéros de carte ou identifiants Mobile Money.',
      ]],
      ['Finalités', [
        'Fournir le service (menus, listes, synchronisation), gérer les achats et abonnements, envoyer les notifications que vous avez choisies, et respecter nos obligations légales.',
        'Aucune donnée n’est vendue. Aucune publicité ciblée n’est réalisée.',
      ]],
      ['Consentements', [
        'Les notifications et les communications commerciales sont facultatives et soumises à votre consentement préalable, que vous pouvez retirer à tout moment dans « Mon compte ».',
      ]],
      ['Conservation', [
        'Les données de compte sont conservées tant que le compte est actif. À la suppression du compte, elles sont effacées ; les commandes sont conservées sous forme anonymisée pour les obligations comptables.',
      ]],
      ['Vos droits', [
        'Vous pouvez à tout moment exporter vos données (fichier JSON) et supprimer votre compte depuis « Mon compte », rubrique Données personnelles.',
        `Pour toute autre demande (accès, rectification, opposition) : ${contact}. Selon votre pays de résidence, vous pouvez également saisir l’autorité de protection des données compétente.`,
        'Le traitement est conçu pour respecter les réglementations applicables, notamment le RGPD pour les personnes situées dans l’Union européenne et la loi malienne n° 2013-015 relative à la protection des données à caractère personnel.',
      ]],
      ['Sécurité', [
        'Accès chiffrés (HTTPS), cloisonnement des données par utilisateur au niveau de la base de données, droits d’administration limités par rôle.',
      ]],
      ['Stockage local', [
        'L’application enregistre vos données et préférences dans le stockage local de votre navigateur pour fonctionner hors connexion. Aucun cookie publicitaire n’est utilisé.',
      ]],
    ],
  },
  sante: {
    title: 'Avertissement santé',
    sections: [
      ['Contenu éducatif', [
        'L’espace MonMenu Santé propose des informations générales de prévention et d’équilibre alimentaire. Ces contenus ne remplacent pas une consultation avec un médecin, un pharmacien ou un diététicien.',
      ]],
      ['Ce que MonMenu ne fait pas', [
        'Aucune prescription, aucun régime thérapeutique individualisé, aucun conseil de modification de traitement, aucune promesse de guérison.',
        'Ne modifiez jamais un traitement sans l’avis du professionnel de santé qui vous suit.',
      ]],
      ['Validation éditoriale', [
        'Chaque contenu santé indique son auteur, sa qualification, ses sources, sa date de publication, sa date de dernière révision et son statut de validation. Seuls les contenus relus et approuvés par un relecteur santé distinct de l’auteur sont publiés.',
      ]],
      ['En cas d’urgence', [
        'En cas de malaise, de symptômes inhabituels ou d’urgence, contactez immédiatement les services d’urgence de votre pays ou un professionnel de santé.',
      ]],
    ],
  },
};

export default function Legal() {
  const { page = '' } = useParams();
  const doc = DOCS[page];
  useSeo({ title: doc?.title ?? 'Page introuvable', description: doc ? `${doc.title} de MonMenu : document de travail pour la version de lancement.` : 'Document introuvable.', noindex: !doc });
  if (!doc) return <NotFound />;
  return (
    <div className="min-h-dvh bg-cream">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-6">
        <Link to="/" aria-label="MonMenu, accueil" className="inline-flex min-h-11 items-center"><Logo /></Link>
        <Link to="/" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden /> Accueil</Link>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-16">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{doc.title}</h1>
        <p className="mt-2 text-sm text-ink-500">Dernière mise à jour : {UPDATED}</p>
        <Notice className="mt-6" tone="warn">Document de travail rédigé pour la version de lancement, à faire valider par un juriste avant l’ouverture commerciale.</Notice>
        <div className="mt-8 space-y-8">
          {doc.sections.map(([h, ps]) => (
            <section key={h}>
              <h2 className="mb-2 text-lg font-bold">{h}</h2>
              <div className="space-y-2 text-[15px] leading-relaxed text-ink-700">{ps.map((p) => <p key={p}>{p}</p>)}</div>
            </section>
          ))}
        </div>
        <nav className="mt-12 flex flex-wrap gap-x-6 text-sm font-semibold text-olive-700 [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center">
          {Object.entries(DOCS).filter(([k]) => k !== page).map(([k, d]) => <Link key={k} to={`/legal/${k}`}>{d.title}</Link>)}
        </nav>
      </main>
      <SiteFooter />
    </div>
  );
}
