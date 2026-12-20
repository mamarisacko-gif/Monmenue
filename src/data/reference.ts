import type { CuisineId, CurrencyCode, Diet, EquipmentId, HealthSection, MealSlot, RecipeCategory, ShelfCategory, SkillLevel, Allergen } from '../lib/types';

export const CUISINES: { id: CuisineId; label: string; countries: string }[] = [
  { id: 'mali', label: 'Malienne', countries: 'Mali' },
  { id: 'senegal', label: 'Sénégalaise', countries: 'Sénégal' },
  { id: 'cote_ivoire', label: 'Ivoirienne', countries: "Côte d'Ivoire" },
  { id: 'afrique_centrale', label: "Afrique centrale", countries: 'Cameroun, RD Congo, Congo, Gabon' },
  { id: 'maghreb', label: 'Maghreb', countries: 'Maroc, Algérie, Tunisie' },
  { id: 'europe', label: 'Européenne', countries: 'France, Italie, Espagne, Belgique…' },
];
export const CUISINE_LABEL = Object.fromEntries(CUISINES.map((c) => [c.id, c.label])) as Record<CuisineId, string>;

export type PricingZone = 'fcfa' | 'europe' | 'other';

export interface Country {
  code: string;
  name: string;
  currency: CurrencyCode | null;
  zone: PricingZone;
}

/**
 * Pays proposés à l'inscription. La devise sert uniquement à l'affichage des montants saisis
 * par l'utilisateur ou l'administrateur : aucune conversion automatique n'est effectuée.
 */
export const COUNTRIES: Country[] = [
  { code: 'ML', name: 'Mali', currency: 'XOF', zone: 'fcfa' },
  { code: 'SN', name: 'Sénégal', currency: 'XOF', zone: 'fcfa' },
  { code: 'CI', name: "Côte d'Ivoire", currency: 'XOF', zone: 'fcfa' },
  { code: 'BF', name: 'Burkina Faso', currency: 'XOF', zone: 'fcfa' },
  { code: 'NE', name: 'Niger', currency: 'XOF', zone: 'fcfa' },
  { code: 'TG', name: 'Togo', currency: 'XOF', zone: 'fcfa' },
  { code: 'BJ', name: 'Bénin', currency: 'XOF', zone: 'fcfa' },
  { code: 'GW', name: 'Guinée-Bissau', currency: 'XOF', zone: 'fcfa' },
  { code: 'CM', name: 'Cameroun', currency: 'XAF', zone: 'fcfa' },
  { code: 'GA', name: 'Gabon', currency: 'XAF', zone: 'fcfa' },
  { code: 'CG', name: 'Congo', currency: 'XAF', zone: 'fcfa' },
  { code: 'TD', name: 'Tchad', currency: 'XAF', zone: 'fcfa' },
  { code: 'CF', name: 'Centrafrique', currency: 'XAF', zone: 'fcfa' },
  { code: 'GQ', name: 'Guinée équatoriale', currency: 'XAF', zone: 'fcfa' },
  { code: 'FR', name: 'France', currency: 'EUR', zone: 'europe' },
  { code: 'BE', name: 'Belgique', currency: 'EUR', zone: 'europe' },
  { code: 'LU', name: 'Luxembourg', currency: 'EUR', zone: 'europe' },
  { code: 'DE', name: 'Allemagne', currency: 'EUR', zone: 'europe' },
  { code: 'ES', name: 'Espagne', currency: 'EUR', zone: 'europe' },
  { code: 'IT', name: 'Italie', currency: 'EUR', zone: 'europe' },
  { code: 'PT', name: 'Portugal', currency: 'EUR', zone: 'europe' },
  { code: 'NL', name: 'Pays-Bas', currency: 'EUR', zone: 'europe' },
  { code: 'GN', name: 'Guinée', currency: null, zone: 'other' },
  { code: 'CD', name: 'RD Congo', currency: null, zone: 'other' },
  { code: 'MA', name: 'Maroc', currency: null, zone: 'other' },
  { code: 'DZ', name: 'Algérie', currency: null, zone: 'other' },
  { code: 'TN', name: 'Tunisie', currency: null, zone: 'other' },
  { code: 'CH', name: 'Suisse', currency: null, zone: 'other' },
  { code: 'GB', name: 'Royaume-Uni', currency: null, zone: 'other' },
  { code: 'CA', name: 'Canada', currency: null, zone: 'other' },
  { code: 'US', name: 'États-Unis', currency: null, zone: 'other' },
  { code: 'XX', name: 'Autre pays', currency: null, zone: 'other' },
];
export const COUNTRY_MAP = Object.fromEntries(COUNTRIES.map((c) => [c.code, c]));

export const SLOT_LABEL: Record<MealSlot, string> = { breakfast: 'Petit-déjeuner', lunch: 'Déjeuner', dinner: 'Dîner' };
export const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner'];

export const CATEGORY_LABEL: Record<RecipeCategory, string> = {
  plat: 'Plat', petit_dejeuner: 'Petit-déjeuner', soupe: 'Soupe', salade: 'Salade', snack: 'En-cas', boisson: 'Boisson', dessert: 'Dessert',
};

export const SHELF_LABEL: Record<ShelfCategory, string> = {
  legumes: 'Légumes',
  fruits: 'Fruits',
  cereales: 'Céréales et féculents',
  legumineuses: 'Légumineuses',
  viandes: 'Viandes',
  poissons: 'Poissons et fruits de mer',
  produits_laitiers: 'Produits laitiers et œufs',
  condiments: 'Condiments et épices',
  boissons: 'Boissons',
  autres: 'Autres',
};
export const SHELF_ORDER: ShelfCategory[] = [
  'legumes', 'fruits', 'cereales', 'legumineuses', 'viandes', 'poissons', 'produits_laitiers', 'condiments', 'boissons', 'autres',
];

export const EQUIPMENT_LABEL: Record<EquipmentId, string> = { four: 'Four', mixeur: 'Mixeur', gril: 'Gril, braise ou barbecue' };
export const EQUIPMENT_IDS: EquipmentId[] = ['four', 'mixeur', 'gril'];

export const SKILL_LABEL: Record<SkillLevel, string> = { debutant: 'Je débute', intermediaire: 'Je me débrouille', confirme: 'Je cuisine souvent' };

/** Grande région culinaire, déduite de la cuisine. */
export const CUISINE_REGION: Record<CuisineId, string> = {
  mali: 'Afrique de l’Ouest', senegal: 'Afrique de l’Ouest', cote_ivoire: 'Afrique de l’Ouest',
  afrique_centrale: 'Afrique centrale', maghreb: 'Afrique du Nord', europe: 'Europe',
};

export const DIET_LABEL: Record<Diet, string> = {
  vegetarien: 'Végétarien', vegan: 'Végétalien', sans_porc: 'Sans porc', pescetarien: 'Pescétarien', sans_gluten: 'Sans gluten', sans_lactose: 'Sans lactose',
};

export const ALLERGEN_LABEL: Record<Allergen, string> = {
  gluten: 'Gluten', crustaces: 'Crustacés', oeufs: 'Œufs', poissons: 'Poissons', arachides: 'Arachides', soja: 'Soja', lait: 'Lait',
  fruits_a_coque: 'Fruits à coque', celeri: 'Céleri', moutarde: 'Moutarde', sesame: 'Sésame', sulfites: 'Sulfites', lupin: 'Lupin', mollusques: 'Mollusques',
};

export const HEALTH_SECTIONS: { id: HealthSection; title: string; intro: string }[] = [
  { id: 'diabete', title: 'Diabète et alimentation', intro: 'Comprendre les repères généraux autour des glucides, des portions et de la régularité des repas.' },
  { id: 'hypertension', title: 'Hypertension et alimentation', intro: 'Repères généraux sur le sel, les bouillons et les produits transformés dans nos cuisines.' },
  { id: 'equilibre', title: 'Équilibre alimentaire général', intro: 'Composer une assiette variée avec les produits locaux, au quotidien et en famille.' },
  { id: 'hygiene_de_vie', title: 'Hygiène de vie', intro: 'Activité physique, hydratation, sommeil et sécurité des aliments à la maison.' },
];

export const TIME_OPTIONS = [20, 30, 45, 60, 90, 180];
