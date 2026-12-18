import type { HealthArticle } from '../lib/types';

/**
 * Contenus santé initiaux : UNIQUEMENT des brouillons servant à démontrer le circuit éditorial.
 * Aucun n'est publié. L'espace public n'affiche que les contenus au statut « publié ».
 */
export const SEED_HEALTH_ARTICLES: HealthArticle[] = [
  {
    id: 'draft-hygiene-cuisine',
    section: 'hygiene_de_vie',
    kind: 'article',
    title: 'Sécurité des aliments à la maison : les gestes essentiels',
    summary: 'Plan de travail — à rédiger et faire relire avant publication.',
    body:
      '[BROUILLON — contenu à rédiger par l’auteur]\n\nPlan proposé :\n1. Se laver les mains et garder la cuisine propre.\n2. Séparer les aliments crus et cuits.\n3. Bien cuire les aliments.\n4. Conserver les aliments à bonne température.\n5. Utiliser de l’eau et des produits sûrs.',
    authorId: 'founder',
    authorName: 'Dr Mamari Sacko',
    authorQualification: 'Pharmacien',
    sources: ['Organisation mondiale de la Santé — « Cinq clés pour des aliments plus sûrs » (manuel, 2006)'],
    publishedAt: null,
    reviewedAt: null,
    status: 'draft',
  },
  {
    id: 'draft-assiette-equilibree',
    section: 'equilibre',
    kind: 'article',
    title: 'Composer une assiette variée avec les produits locaux',
    summary: 'Plan de travail — à rédiger et faire relire avant publication.',
    body: '[BROUILLON — contenu à rédiger par l’auteur]',
    authorId: 'founder',
    authorName: 'Dr Mamari Sacko',
    authorQualification: 'Pharmacien',
    sources: [],
    publishedAt: null,
    reviewedAt: null,
    status: 'draft',
  },
];
