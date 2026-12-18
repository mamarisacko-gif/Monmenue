import type { Allergen, Ingredient, IngredientKind, ShelfCategory } from '../lib/types';

type Row = [id: string, name: string, cat: ShelfCategory, kind?: IngredientKind, allergens?: Allergen[], extra?: { may?: Allergen[]; staple?: boolean }];

const V: IngredientKind = 'vegetal';

const rows: Row[] = [
  // Céréales, féculents et légumineuses
  ['riz', 'Riz', 'cereales'],
  ['riz_brise', 'Riz brisé', 'cereales'],
  ['riz_arborio', 'Riz arborio', 'cereales'],
  ['farine_mil', 'Farine de mil', 'cereales'],
  ['couscous_mil', 'Couscous de mil (araw, bassi)', 'cereales'],
  ['fonio', 'Fonio', 'cereales'],
  ['semoule_ble', 'Semoule de blé (couscous)', 'cereales', V, ['gluten']],
  ['farine_ble', 'Farine de blé', 'cereales', V, ['gluten']],
  ['farine_mais', 'Farine de maïs', 'cereales'],
  ['pain', 'Pain', 'cereales', V, ['gluten'], { may: ['sesame', 'soja'] }],
  ['pain_complet', 'Pain complet', 'cereales', V, ['gluten'], { may: ['sesame', 'soja'] }],
  ['spaghetti', 'Spaghetti', 'cereales', V, ['gluten']],
  ['pates_courtes', 'Pâtes courtes', 'cereales', V, ['gluten']],
  ['flocons_avoine', "Flocons d'avoine", 'cereales', V, ['gluten']],
  ['attieke', 'Attiéké (semoule de manioc)', 'cereales'],
  ['placali', 'Pâte de placali (manioc fermenté)', 'cereales'],
  ['niebe', 'Haricots niébé', 'cereales'],
  ['haricots_rouges', 'Haricots rouges', 'cereales'],
  ['lentilles', 'Lentilles', 'cereales'],
  ['pois_chiches', 'Pois chiches', 'cereales'],
  ['pate_feuilletee', 'Pâte brisée', 'cereales', V, ['gluten'], { may: ['lait', 'oeufs'] }],
  ['levure_boulangere', 'Levure de boulanger', 'condiments'],
  ['levure_chimique', 'Levure chimique', 'condiments'],

  // Légumes
  ['oignon', 'Oignon', 'legumes'],
  ['oignon_vert', 'Oignon vert', 'legumes'],
  ['ail', 'Ail', 'legumes'],
  ['gingembre', 'Gingembre frais', 'legumes'],
  ['tomate', 'Tomate', 'legumes'],
  ['carotte', 'Carotte', 'legumes'],
  ['chou', 'Chou', 'legumes'],
  ['aubergine', 'Aubergine', 'legumes'],
  ['aubergine_africaine', 'Aubergine africaine (diakhatou, gnangnan)', 'legumes'],
  ['gombo', 'Gombo frais', 'legumes'],
  ['courgette', 'Courgette', 'legumes'],
  ['poivron', 'Poivron', 'legumes'],
  ['piment', 'Piment frais', 'legumes'],
  ['manioc', 'Manioc', 'legumes'],
  ['feuilles_manioc', 'Feuilles de manioc pilées', 'legumes'],
  ['feuilles_ndole', 'Feuilles de ndolé lavées', 'legumes'],
  ['epinards', 'Épinards', 'legumes'],
  ['champignons', 'Champignons de Paris', 'legumes'],
  ['celeri', 'Céleri', 'legumes', V, ['celeri']],
  ['poireau', 'Poireau', 'legumes'],
  ['concombre', 'Concombre', 'legumes'],
  ['laitue', 'Laitue', 'legumes'],
  ['persil', 'Persil', 'legumes'],
  ['coriandre', 'Coriandre', 'legumes'],
  ['fines_herbes', 'Fines herbes (ciboulette, persil, cerfeuil)', 'legumes'],
  ['navet', 'Navet', 'legumes'],
  ['potiron', 'Potiron', 'legumes'],
  ['haricots_verts', 'Haricots verts', 'legumes'],
  ['petits_pois', 'Petits pois', 'legumes'],
  ['pomme_de_terre', 'Pomme de terre', 'legumes'],
  ['patate_douce', 'Patate douce', 'legumes'],
  ['igname', 'Igname', 'legumes'],
  ['plantain', 'Banane plantain', 'legumes'],
  ['plantain_mur', 'Banane plantain bien mûre', 'legumes'],
  ['avocat', 'Avocat', 'legumes'],

  // Fruits
  ['citron', 'Citron', 'fruits'],
  ['citron_vert', 'Citron vert', 'fruits'],
  ['banane', 'Banane', 'fruits'],
  ['fruits_rouges', 'Fruits rouges', 'fruits'],
  ['pomme', 'Pomme', 'fruits'],
  ['ananas', 'Ananas', 'fruits'],
  ['raisins_secs', 'Raisins secs', 'fruits', V, [], { may: ['sulfites'] }],

  // Viandes et poissons
  ['boeuf', 'Viande de bœuf', 'viandes_poissons', 'boeuf'],
  ['boeuf_hache', 'Bœuf haché', 'viandes_poissons', 'boeuf'],
  ['agneau', "Viande d'agneau ou de mouton", 'viandes_poissons', 'agneau'],
  ['poulet', 'Poulet', 'viandes_poissons', 'volaille'],
  ['lardons', 'Lardons', 'viandes_poissons', 'porc'],
  ['poisson', 'Poisson frais (thiof, mérou, capitaine…)', 'viandes_poissons', 'poisson', ['poissons']],
  ['tilapia', 'Tilapia ou carpe', 'viandes_poissons', 'poisson', ['poissons']],
  ['capitaine', 'Capitaine (perche du Nil)', 'viandes_poissons', 'poisson', ['poissons']],
  ['thon', 'Thon frais', 'viandes_poissons', 'poisson', ['poissons']],
  ['poisson_seche', 'Poisson séché (guedj, kong…)', 'viandes_poissons', 'poisson', ['poissons']],
  ['poisson_fume', 'Poisson fumé', 'viandes_poissons', 'poisson', ['poissons']],
  ['crevettes', 'Crevettes', 'viandes_poissons', 'fruits_de_mer', ['crustaces']],
  ['crevettes_sechees', 'Crevettes séchées', 'viandes_poissons', 'fruits_de_mer', ['crustaces']],
  ['moules', 'Moules', 'viandes_poissons', 'fruits_de_mer', ['mollusques']],

  // Produits laitiers et œufs
  ['oeuf', 'Œuf', 'produits_laitiers', 'oeuf', ['oeufs']],
  ['lait', 'Lait', 'produits_laitiers', 'lait', ['lait']],
  ['lait_caille', 'Lait caillé ou yaourt nature', 'produits_laitiers', 'lait', ['lait']],
  ['beurre', 'Beurre', 'produits_laitiers', 'lait', ['lait']],
  ['creme', 'Crème fraîche', 'produits_laitiers', 'lait', ['lait']],
  ['feta', 'Feta', 'produits_laitiers', 'lait', ['lait']],
  ['parmesan', 'Parmesan', 'produits_laitiers', 'lait', ['lait']],
  ['gruyere', 'Gruyère râpé', 'produits_laitiers', 'lait', ['lait']],

  // Condiments et autres
  ['eau', 'Eau', 'condiments', V, [], { staple: true }],
  ['sel', 'Sel', 'condiments', V, [], { staple: true }],
  ['poivre', 'Poivre', 'condiments', V, [], { staple: true }],
  ['huile', 'Huile végétale', 'condiments', V, [], { staple: true }],
  ['huile_olive', "Huile d'olive", 'condiments'],
  ['huile_palme', 'Huile de palme rouge', 'condiments'],
  ['creme_noix_palme', 'Crème de noix de palme', 'condiments'],
  ['sucre', 'Sucre', 'condiments', V, [], { staple: true }],
  ['sucre_vanille', 'Sucre vanillé', 'condiments'],
  ['miel', 'Miel', 'condiments', 'miel'],
  ['pate_arachide', "Pâte d'arachide", 'condiments', V, ['arachides']],
  ['arachides', 'Arachides crues', 'condiments', V, ['arachides']],
  ['tomate_concentree', 'Concentré de tomate', 'condiments'],
  ['tomates_pelees', 'Tomates pelées en conserve', 'condiments'],
  ['cube_bouillon', 'Bouillon cube', 'condiments', V, [], { may: ['gluten', 'celeri', 'soja', 'lait'] }],
  ['soumbala', 'Soumbala (graines de néré fermentées)', 'condiments'],
  ['moutarde', 'Moutarde', 'condiments', V, ['moutarde']],
  ['vinaigre', 'Vinaigre', 'condiments', V, [], { may: ['sulfites'] }],
  ['olives', 'Olives', 'condiments'],
  ['citron_confit', 'Citron confit', 'condiments'],
  ['tamarin', 'Tamarin', 'condiments'],
  ['fleurs_bissap', "Fleurs d'hibiscus séchées (bissap)", 'condiments'],
  ['fakoye', 'Feuilles de corète séchées (fakoye)', 'condiments'],
  ['gombo_sec', 'Gombo séché en poudre (djoumgblé)', 'condiments'],
  ['cumin', 'Cumin', 'condiments'],
  ['curcuma', 'Curcuma', 'condiments'],
  ['paprika', 'Paprika', 'condiments'],
  ['ras_el_hanout', 'Ras el-hanout', 'condiments'],
  ['safran', 'Safran ou colorant', 'condiments'],
  ['cannelle', 'Cannelle', 'condiments'],
  ['muscade', 'Noix de muscade', 'condiments'],
  ['laurier', 'Laurier', 'condiments'],
  ['thym', 'Thym', 'condiments'],
  ['herbes_provence', 'Herbes de Provence', 'condiments'],
  ['menthe', 'Menthe fraîche', 'condiments'],
  ['harissa', 'Harissa', 'condiments'],
  ['vin_blanc', 'Vin blanc sec', 'condiments', V, ['sulfites']],
  ['bouillon_legumes', 'Bouillon de légumes', 'condiments', V, [], { may: ['celeri', 'gluten'] }],
];

export const INGREDIENTS: Ingredient[] = rows.map(([id, name, category, kind = 'vegetal', allergens = [], extra = {}]) => ({
  id,
  name,
  category,
  kind,
  allergens,
  mayContain: extra.may,
  staple: extra.staple,
}));

export const INGREDIENT_MAP: Record<string, Ingredient> = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));

/**
 * Remplace le référentiel d'ingrédients (chargé depuis Supabase ou modifié dans l'administration).
 * La table est mutée en place pour que les moteurs qui l'importent voient les mises à jour.
 */
export function setIngredients(list: Ingredient[]): void {
  for (const k of Object.keys(INGREDIENT_MAP)) delete INGREDIENT_MAP[k];
  for (const i of list) INGREDIENT_MAP[i.id] = i;
  INGREDIENTS.splice(0, INGREDIENTS.length, ...list);
}
