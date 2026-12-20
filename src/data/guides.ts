import type { Guide } from '../lib/types';

/**
 * Guides PDF vendus dans la boutique. Les extraits ci-dessous sont des textes de
 * DÉMONSTRATION à remplacer par les extraits définitifs rédigés par l'auteur.
 * Aucun fichier PDF n'est fourni : storagePath est renseigné par l'administrateur
 * après dépôt du fichier dans le bucket privé « guides ».
 *
 * Fiche commerciale (benefit, contents, audience, faq) : PROPOSITION à relire et valider par
 * l'auteur. Le sommaire décrit ce que le guide doit contenir ; il doit correspondre au fichier
 * déposé. Le nombre de pages (pages) n'est affiché qu'une fois le fichier définitif connu.
 */
const FAQ_COMMON = [
  { q: 'Comment est-ce que je reçois le guide ?', a: 'Après la confirmation du paiement par notre serveur, le bouton « Télécharger le PDF » apparaît sur cette page et dans « Mes achats ». Le lien de téléchargement est valable 2 minutes ; vous pouvez en demander un nouveau à tout moment.' },
  { q: 'Puis-je le lire sur mon téléphone ?', a: 'Oui. Le guide est un fichier PDF : il s’ouvre sur téléphone, tablette et ordinateur, et peut être imprimé.' },
  { q: 'J’ai payé mais je ne vois pas le téléchargement.', a: 'Certains paiements par mobile money mettent quelques minutes à être confirmés. Si rien ne change après 30 minutes, écrivez-nous depuis la page Contact en indiquant la référence de votre paiement.' },
];
export const DEFAULT_GUIDES: Guide[] = [
  {
    id: 'menus-africains-30j',
    title: '30 jours de menus africains',
    subtitle: 'Un mois de repas maliens, sénégalais, ivoiriens et d’Afrique centrale',
    description:
      'Un planning complet sur 30 jours avec petits-déjeuners, déjeuners et dîners inspirés des cuisines d’Afrique de l’Ouest et centrale, les listes de courses hebdomadaires et des conseils d’organisation.',
    highlights: ['30 jours de menus (3 repas par jour)', 'Listes de courses par semaine', 'Conseils de préparation à l’avance'],
    extract: {
      title: 'Extrait — Semaine 1, jours 1 à 3',
      isDemo: true,
      body:
        'Jour 1 — Petit-déjeuner : moni (bouillie de mil). Déjeuner : tiguadèguèna et riz blanc. Dîner : alloco aux œufs.\n\nJour 2 — Petit-déjeuner : ndambé en sandwich. Déjeuner : yassa au poulet. Dîner : tô sauce gombo.\n\nJour 3 — Petit-déjeuner : sèri au lait. Déjeuner : garba. Dîner : fonio au poisson.\n\nAstuce d’organisation : préparez le soir du jour 1 les oignons du yassa et laissez mariner le poulet au réfrigérateur pendant la nuit.',
    },
    benefit: 'Savoir chaque matin ce que l’on mange, pendant un mois entier, avec des plats d’Afrique de l’Ouest et centrale.',
    contents: ['Mode d’emploi du planning', 'Semaines 1 à 4 : menus jour par jour (petit-déjeuner, déjeuner, dîner)', 'Une liste de courses par semaine, classée par rayon', 'Ce que l’on peut préparer à l’avance chaque semaine', 'Index des recettes utilisées'],
    audience: 'Les familles qui cuisinent africain au quotidien, au pays comme dans la diaspora, et qui veulent arrêter de se demander chaque jour quoi préparer.',
    pages: null,
    faq: [...FAQ_COMMON, { q: 'Les recettes sont-elles adaptées à ma famille ?', a: 'Les quantités sont données pour 4 personnes. Pour des menus ajustés à votre foyer, à vos allergies et à votre budget, utilisez le générateur de menus de l’application.' }],
    priceFcfa: 2500, priceEur: 4.99,
    cover: { from: '#526B45', to: '#2B3725', accent: '#CF7849' },
    storagePath: null, published: true, exclusiveFamily: false,
  },
  {
    id: 'menus-europeens-30j',
    title: '30 jours de menus européens',
    subtitle: 'Des repas simples de France, d’Italie, d’Espagne et d’ailleurs',
    description:
      'Un mois de menus européens accessibles, pensés pour les familles et la diaspora, avec des recettes rapides en semaine et des plats plus élaborés le week-end.',
    highlights: ['30 jours de menus', 'Recettes rapides en semaine', 'Listes de courses par semaine'],
    extract: {
      title: 'Extrait — Semaine 1, jours 1 à 3',
      isDemo: true,
      body:
        'Jour 1 — Petit-déjeuner : porridge d’avoine aux fruits. Déjeuner : spaghetti bolognaise. Dîner : salade grecque.\n\nJour 2 — Petit-déjeuner : crêpes. Déjeuner : ratatouille et riz. Dîner : omelette aux fines herbes.\n\nJour 3 — Petit-déjeuner : tortilla española. Déjeuner : poulet rôti et pommes de terre. Dîner : minestrone.\n\nAstuce d’organisation : doublez la ratatouille du jour 2, elle se conserve et accompagnera un autre repas.',
    },
    benefit: 'Un mois de repas européens simples, rapides en semaine, pour cuisiner sans réfléchir à chaque repas.',
    contents: ['Mode d’emploi du planning', 'Semaines 1 à 4 : menus jour par jour', 'Une liste de courses par semaine, classée par rayon', 'Recettes rapides du soir', 'Index des recettes utilisées'],
    audience: 'Les familles et les personnes seules qui cuisinent européen, en Europe comme en Afrique, et qui manquent de temps en semaine.',
    pages: null,
    faq: [...FAQ_COMMON],
    priceFcfa: 2500, priceEur: 4.99,
    cover: { from: '#CF7849', to: '#924D2E', accent: '#FAF7EF' },
    storagePath: null, published: true, exclusiveFamily: false,
  },
  {
    id: 'organiser-repas-famille',
    title: 'Bien organiser les repas de sa famille',
    subtitle: 'Méthode, planning et courses sans stress',
    description:
      'Une méthode pas à pas pour planifier les repas de la semaine, gérer les courses, cuisiner à l’avance et réduire le gaspillage, adaptée aux foyers nombreux.',
    highlights: ['Méthode de planification en 4 étapes', 'Modèles de planning et de liste de courses', 'Conseils anti-gaspillage'],
    extract: {
      title: 'Extrait — Étape 1 : faire l’inventaire',
      isDemo: true,
      body:
        'Avant de choisir les menus de la semaine, regardez ce qui est déjà disponible : céréales, légumes qui doivent être consommés rapidement, produits congelés. Notez-les, puis construisez les premiers repas autour de ces ingrédients. Vous limitez ainsi les achats et le gaspillage.\n\nFixez ensuite un moment régulier dans la semaine — par exemple le samedi matin — pour établir le menu et la liste de courses.',
    },
    benefit: 'Une méthode simple pour prévoir les repas de la semaine, faire les courses en une fois et moins gaspiller.',
    contents: ['Étape 1 : faire l’inventaire de ce que l’on a', 'Étape 2 : choisir les menus de la semaine', 'Étape 3 : faire une liste de courses par rayon', 'Étape 4 : préparer à l’avance et conserver', 'Modèles de planning et de liste de courses à imprimer'],
    audience: 'Les parents et toutes les personnes qui cuisinent pour un foyer nombreux et qui veulent gagner du temps.',
    pages: null,
    faq: [...FAQ_COMMON],
    priceFcfa: 2000, priceEur: 3.99,
    cover: { from: '#E3EADD', to: '#9FB490', accent: '#526B45' },
    storagePath: null, published: true, exclusiveFamily: false,
  },
  {
    id: 'cuisine-africaine-sante',
    title: 'Cuisine africaine et santé',
    subtitle: 'Repères éducatifs pour une cuisine du quotidien plus équilibrée',
    description:
      'Un guide éducatif consacré à la cuisine africaine du quotidien et aux repères généraux d’équilibre alimentaire. Contenu soumis au circuit de validation éditoriale santé avant toute mise en vente.',
    highlights: ['Repères généraux d’équilibre', 'Recettes revisitées', 'Références scientifiques citées'],
    extract: {
      title: 'Extrait en cours de validation',
      isDemo: true,
      body:
        'L’extrait de ce guide relève du domaine de la santé. Il sera publié uniquement après relecture et approbation par un professionnel de santé qualifié, conformément à la charte éditoriale de MonMenu.',
    },
    benefit: 'Des repères généraux et éducatifs pour une cuisine africaine du quotidien plus équilibrée.',
    contents: ['Repères généraux d’équilibre alimentaire', 'Les familles d’aliments de la cuisine africaine', 'Recettes du quotidien revisitées', 'Sources scientifiques citées'],
    audience: 'Toute personne qui souhaite mieux comprendre l’équilibre de ses repas. Ce guide ne s’adresse pas au traitement d’une maladie.',
    pages: null,
    faq: [...FAQ_COMMON, { q: 'Ce guide remplace-t-il un avis médical ?', a: 'Non. Ces informations sont générales et éducatives. Elles ne remplacent pas une consultation, un diagnostic ou un traitement. Le guide ne sera mis en vente qu’après relecture par un professionnel de santé.' }],
    priceFcfa: 3500, priceEur: 6.99,
    cover: { from: '#FAF7EF', to: '#F6DECF', accent: '#B6623A' },
    storagePath: null, published: true, exclusiveFamily: false,
  },
];
