import type { Guide } from '../lib/types';

/**
 * Guides PDF vendus dans la boutique. Les extraits ci-dessous sont des textes de
 * DÉMONSTRATION à remplacer par les extraits définitifs rédigés par l'auteur.
 * Aucun fichier PDF n'est fourni : storagePath est renseigné par l'administrateur
 * après dépôt du fichier dans le bucket privé « guides ».
 */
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
    priceFcfa: 2500, priceEur: null,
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
    priceFcfa: 2500, priceEur: null,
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
    priceFcfa: 3500, priceEur: null,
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
    priceFcfa: 5000, priceEur: null,
    cover: { from: '#FAF7EF', to: '#F6DECF', accent: '#B6623A' },
    storagePath: null, published: true, exclusiveFamily: false,
  },
];
