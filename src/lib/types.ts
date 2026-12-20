// Types métier partagés par l'interface, les moteurs et la couche de données.

export type CuisineId = 'mali' | 'senegal' | 'cote_ivoire' | 'afrique_centrale' | 'maghreb' | 'europe';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner';
export type Difficulty = 'facile' | 'moyen' | 'avance';
export type RecipeCategory = 'plat' | 'petit_dejeuner' | 'soupe' | 'salade' | 'snack' | 'boisson' | 'dessert';

/** Catégories de rayon utilisées par la liste de courses. */
export type ShelfCategory =
  | 'legumes' | 'fruits' | 'cereales' | 'legumineuses' | 'viandes' | 'poissons'
  | 'produits_laitiers' | 'condiments' | 'boissons' | 'autres';

/** Matériel qui conditionne certaines recettes. Les ustensiles courants (marmite, poêle, couteau) sont supposés disponibles. */
export type EquipmentId = 'four' | 'mixeur' | 'gril';

export type SkillLevel = 'debutant' | 'intermediaire' | 'confirme';

/** Nature de l'ingrédient : sert au calcul des régimes alimentaires. */
export type IngredientKind = 'vegetal' | 'boeuf' | 'agneau' | 'volaille' | 'porc' | 'poisson' | 'fruits_de_mer' | 'oeuf' | 'lait' | 'miel';

/** Les 14 allergènes à déclaration obligatoire dans l'UE (règlement INCO 1169/2011). */
export type Allergen =
  | 'gluten' | 'crustaces' | 'oeufs' | 'poissons' | 'arachides' | 'soja' | 'lait'
  | 'fruits_a_coque' | 'celeri' | 'moutarde' | 'sesame' | 'sulfites' | 'lupin' | 'mollusques';

export type Unit = 'g' | 'kg' | 'ml' | 'cl' | 'l' | 'piece' | 'cas' | 'cac' | 'pincee' | 'botte' | 'gousse' | 'qs';

export type Diet = 'vegetarien' | 'vegan' | 'sans_porc' | 'pescetarien' | 'sans_gluten' | 'sans_lactose';

export interface Ingredient {
  id: string;
  name: string;
  category: ShelfCategory;
  kind: IngredientKind;
  allergens?: Allergen[];
  /** Allergènes possibles selon la marque (bouillons, sauces industrielles…). */
  mayContain?: Allergen[];
  /** Ingrédient de base supposé disponible dans la plupart des cuisines (sel, huile, eau…). */
  staple?: boolean;
}

export interface RecipeIngredient {
  ingredientId: string;
  quantity: number;
  unit: Unit;
  optional?: boolean;
}

export type EditorialStatus = 'demo' | 'draft' | 'in_review' | 'validated';

export interface Recipe {
  id: string;
  name: string;
  country: string;
  cuisine: CuisineId;
  category: RecipeCategory;
  /** Créneaux dans lesquels le générateur peut proposer la recette. Vide = jamais proposée automatiquement. */
  slots: MealSlot[];
  description: string;
  servings: number;
  prepMinutes: number;
  cookMinutes: number;
  difficulty: Difficulty;
  /** Indicateur relatif de coût (1 économique → 3 plus coûteux). Indicatif, sans prix de marché. */
  costLevel: 1 | 2 | 3;
  ingredients: RecipeIngredient[];
  steps: string[];
  tags: string[];
  /** Recette accessible dans l'offre gratuite. */
  free: boolean;
  photoUrl?: string;
  editorialStatus: EditorialStatus;
  published: boolean;
  /** Histoire courte du plat, rédigée et validée par l'équipe éditoriale (vide tant qu'elle n'est pas écrite). */
  history?: string;
  /**
   * Matériel particulier nécessaire. Chaque entrée est une exigence ; « gril|four » signifie l'un ou l'autre.
   * Vide : ustensiles courants seulement.
   */
  equipment?: string[];
  /** Conseil de conservation propre à la recette (sinon conseil général selon la catégorie). */
  storage?: string;
  authorName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type CurrencyCode = 'XOF' | 'XAF' | 'EUR';

export interface HouseholdPreferences {
  country: string;
  language: 'fr' | 'en';
  householdSize: number;
  cuisines: CuisineId[];
  /** Budget alimentaire hebdomadaire facultatif, dans la devise du pays. */
  weeklyBudget: number | null;
  /** Temps maximal de cuisine par repas (minutes, préparation + cuisson). */
  maxMinutes: number;
  avoidIngredients: string[];
  diets: Diet[];
  onboarded: boolean;
  /** Détail facultatif du foyer (null : non précisé). */
  adults: number | null;
  children: number | null;
  /** Repas planifiés par défaut. */
  mealSlots: MealSlot[];
  /** Durée de menu proposée par défaut. */
  planDays: 1 | 7 | 30;
  /** Niveau en cuisine (null : non précisé, aucun filtre). */
  skill: SkillLevel | null;
  /** Matériel disponible (null : non précisé, aucun filtre). */
  equipment: EquipmentId[] | null;
  /**
   * Allergies déclarées : exclusions déclaratives. MonMenu écarte les recettes dont un ingrédient
   * contient l'allergène, sans jamais garantir l'absence de trace.
   */
  allergies: Allergen[];
  /** Devise choisie (null : celle du pays). */
  currency: CurrencyCode | null;
}

export interface PlanItem {
  recipeId: string | null;
  locked: boolean;
  /** Explication lorsqu'aucune recette ne respecte les contraintes. */
  unmetReason?: string;
  /** Contrainte à assouplir pour obtenir une proposition. */
  relax?: RelaxKey;
  /** Repas retiré volontairement par l'utilisateur. */
  removed?: boolean;
}

/** Contraintes du générateur que l'utilisateur peut assouplir. */
export type RelaxKey = 'cuisines' | 'diets' | 'avoid' | 'allergies' | 'time' | 'skill' | 'equipment' | 'offer' | 'slot';

export interface PlanDay {
  date: string; // AAAA-MM-JJ
  meals: Record<MealSlot, PlanItem>;
}

export interface MealPlan {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  days: PlanDay[];
  householdSize: number;
  seed: number;
  saved: boolean;
}

export interface ShoppingItem {
  id: string;
  /** Clé de fusion (ingrédient + dimension d'unité) pour les éléments générés. */
  key?: string;
  ingredientId?: string;
  label: string;
  category: ShelfCategory;
  quantity: number | null;
  unit: Unit | null;
  checked: boolean;
  manual: boolean;
  /** Quantité saisie à la main : ne sera pas écrasée par une régénération. */
  edited?: boolean;
  /** Prix réellement payé, saisi par l'utilisateur. */
  paidAmount?: number | null;
}

/** Ingrédient disponible à la maison (« Avec ce que j'ai »). */
export interface PantryItem {
  ingredientId: string;
  quantity?: number | null;
  unit?: Unit | null;
  /** Date limite (AAAA-MM-JJ). */
  expiresOn?: string | null;
  /** Toujours disponible : reste coché quand on vide le frigo. */
  always?: boolean;
}

/** Note personnelle sur une recette (jamais publiée). */
export interface RecipeNote {
  rating: number | null;
  note: string;
  updatedAt: string;
}

export interface ShoppingList {
  id: string;
  planId: string | null;
  updatedAt: string;
  items: ShoppingItem[];
  /** Clés d'articles générés que l'utilisateur a supprimés : ils ne réapparaissent pas à la régénération. */
  removedKeys?: string[];
}

export type NotificationChannel = 'in_app' | 'push' | 'email' | 'whatsapp';
export type NotificationTopic = 'daily_menu' | 'weekly_plan' | 'shopping' | 'new_recipe' | 'education';

export interface NotificationPreferences {
  consentGivenAt: string | null;
  channels: Record<NotificationChannel, boolean>;
  topics: Record<NotificationTopic, boolean>;
}

export type Role = 'user' | 'super_admin' | 'admin' | 'culinary_editor' | 'health_reviewer' | 'support';

export type HealthSection = 'diabete' | 'hypertension' | 'equilibre' | 'hygiene_de_vie';
export type HealthStatus = 'draft' | 'in_review' | 'approved' | 'published' | 'archived';

export interface HealthArticle {
  id: string;
  section: HealthSection;
  kind: 'article' | 'video' | 'recette_revisitee';
  title: string;
  summary: string;
  body: string;
  videoUrl?: string;
  authorId: string;
  authorName: string;
  authorQualification: string;
  sources: string[];
  publishedAt: string | null;
  reviewedAt: string | null;
  status: HealthStatus;
  reviewerId?: string | null;
  reviewerName?: string | null;
}

export interface EditorialReview {
  id: string;
  articleId: string;
  fromStatus: HealthStatus;
  toStatus: HealthStatus;
  actorId: string;
  actorName: string;
  comment: string;
  createdAt: string;
}

export interface Guide {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  extract: { title: string; body: string; isDemo: boolean };
  /** Bénéfice principal, en une phrase. */
  benefit: string;
  /** Sommaire (contenu détaillé). */
  contents: string[];
  /** Public visé. */
  audience: string;
  /** Nombre de pages du fichier définitif ; null tant qu'il n'est pas connu. */
  pages: number | null;
  faq: { q: string; a: string }[];
  priceFcfa: number;
  priceEur: number | null;
  cover: { from: string; to: string; accent: string };
  /** Chemin du PDF dans le stockage privé (bucket guides). Jamais exposé publiquement. */
  storagePath: string | null;
  published: boolean;
  exclusiveFamily: boolean;
}

export type PlanTier = 'free' | 'premium' | 'family';

export interface PlanOffer {
  id: PlanTier;
  name: string;
  tagline: string;
  features: string[];
  priceFcfa: number;
  priceEur: number | null;
}

export type Feature =
  | 'daily_menu' | 'free_recipes' | 'health_basics'
  | 'full_catalog' | 'generator_week' | 'generator_month' | 'shopping_list' | 'pdf_export'
  | 'family_sharing' | 'budget' | 'exclusive_guides';

export interface Promotion {
  id: string;
  code: string;
  description: string;
  percentOff: number;
  validUntil: string | null;
  active: boolean;
  /** Nombre maximal d'utilisations payées ; null = illimité. */
  maxRedemptions?: number | null;
}

export type OrderStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';

export interface Order {
  id: string;
  userId: string;
  userEmail: string;
  kind: 'guide' | 'subscription';
  productId: string;
  amount: number;
  currency: CurrencyCode;
  provider: string | null;
  providerRef: string | null;
  status: OrderStatus;
  createdAt: string;
  paidAt?: string | null;
  receiptNumber?: number | null;
  /** Signalement serveur : doublon (à rembourser) ou montant incohérent. */
  reviewReason?: 'duplicate' | 'amount_mismatch' | null;
  /** Paiement manuel : référence de transaction indiquée par le client. */
  customerReference?: string | null;
  refundedAmount?: number | null;
  refundedAt?: string | null;
  refundReason?: string | null;
  adminNote?: string | null;
  promotionCode?: string | null;
}

export interface Subscription {
  id: string;
  userId: string;
  tier: Exclude<PlanTier, 'free'>;
  status: 'active' | 'expired' | 'cancelled';
  currentPeriodEnd: string;
  orderId: string | null;
  /** cinetpay, stripe, manual, promotion ou pilot (accès testeur offert). */
  provider: string | null;
  note: string | null;
  createdAt: string;
}

export interface OrderEvent {
  id: number;
  orderId: string;
  at: string;
  actor: string | null;
  kind: string;
  details: Record<string, unknown>;
}

export interface AuditEntry {
  id: number;
  at: string;
  actorEmail: string | null;
  action: string;
  targetTable: string;
  targetId: string | null;
  details: Record<string, unknown>;
}

/** Paiement manuel temporaire (mobile money vers le compte de l'entreprise, validé par un administrateur). */
export interface ManualPaymentSettings {
  enabled: boolean;
  /** Consignes affichées à l'acheteur (numéro, nom du bénéficiaire…). Saisies par l'administrateur, jamais inventées. */
  instructions: string;
}

/** Identité du vendeur imprimée sur les reçus. */
export interface SellerSettings {
  name: string;
  address: string;
  registration: string;
}
