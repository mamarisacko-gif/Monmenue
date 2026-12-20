import type { Feature, PlanOffer, PlanTier } from './types';

export const FEATURES_BY_TIER: Record<PlanTier, Feature[]> = {
  free: ['daily_menu', 'free_recipes', 'health_basics'],
  premium: ['daily_menu', 'free_recipes', 'health_basics', 'full_catalog', 'generator_week', 'generator_month', 'shopping_list', 'pdf_export'],
  family: [
    'daily_menu', 'free_recipes', 'health_basics', 'full_catalog', 'generator_week', 'generator_month', 'shopping_list', 'pdf_export',
    'family_sharing', 'budget', 'exclusive_guides',
  ],
};

export const FEATURE_LABEL: Record<Feature, string> = {
  daily_menu: 'Menu quotidien',
  free_recipes: 'Sélection de recettes',
  health_basics: 'Conseils généraux de sécurité et de santé',
  full_catalog: 'Catalogue complet',
  generator_week: 'Génération de menus sur 7 jours',
  generator_month: 'Génération de menus sur 30 jours',
  shopping_list: 'Liste de courses',
  pdf_export: 'Export PDF',
  family_sharing: 'Planning familial partagé',
  budget: 'Budget alimentaire',
  exclusive_guides: 'Guides exclusifs',
};

export function hasFeature(tier: PlanTier, feature: Feature, previewUnlock = false): boolean {
  return previewUnlock || FEATURES_BY_TIER[tier].includes(feature);
}

export function requiredTier(feature: Feature): PlanTier {
  if (FEATURES_BY_TIER.free.includes(feature)) return 'free';
  if (FEATURES_BY_TIER.premium.includes(feature)) return 'premium';
  return 'family';
}

/** Offres par défaut — modifiables dans Administration › Tarifs. Tarifs Europe à définir. */
export const DEFAULT_OFFERS: PlanOffer[] = [
  {
    id: 'free', name: 'Gratuit', tagline: 'Pour découvrir MonMenu au quotidien.',
    features: ['Menu quotidien', 'Sélection de recettes', 'Conseils généraux de sécurité et de santé'],
    priceFcfa: 0, priceEur: 0,
  },
  {
    id: 'premium', name: 'Premium', tagline: 'Pour planifier toute la semaine sans y penser.',
    features: ['Catalogue complet', 'Génération de menus 7 et 30 jours', 'Liste de courses intelligente', 'Export PDF'],
    priceFcfa: 2000, priceEur: 3.99,
  },
  {
    id: 'family', name: 'Famille', tagline: 'Pour organiser les repas de toute la maison.',
    features: ['Toutes les fonctionnalités Premium', 'Planning familial partagé', 'Budget alimentaire', 'Guides exclusifs'],
    priceFcfa: 3500, priceEur: 6.99,
  },
];
