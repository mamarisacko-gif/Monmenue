import type { CuisineId, Difficulty, MealSlot, Recipe, RecipeCategory, RecipeIngredient, Unit } from '../lib/types';

/**
 * Catalogue initial de DÉMONSTRATION (60 recettes).
 * Toutes les recettes ont le statut éditorial « demo » : quantités, durées et indicateurs de coût
 * sont des estimations à faire valider par l'équipe éditoriale avant toute publication définitive.
 *
 * Format des ingrédients : "identifiant quantité unité" séparés par des virgules,
 * suffixe "?" pour un ingrédient facultatif.
 */

interface Def {
  id: string;
  name: string;
  country: string;
  cuisine: CuisineId;
  category: RecipeCategory;
  slots: MealSlot[];
  servings?: number;
  prep: number;
  cook: number;
  difficulty: Difficulty;
  cost: 1 | 2 | 3;
  desc: string;
  ing: string;
  steps: string[];
  tags?: string[];
  free?: boolean;
}

const UNITS: Unit[] = ['g', 'kg', 'ml', 'cl', 'l', 'piece', 'cas', 'cac', 'pincee', 'botte', 'gousse', 'qs'];

export function parseIngredients(spec: string): RecipeIngredient[] {
  return spec
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      const optional = part.endsWith('?');
      const [ingredientId, qty, unit] = part.replace(/\?$/, '').split(/\s+/);
      if (!UNITS.includes(unit as Unit)) throw new Error(`Unité inconnue « ${unit} » dans « ${part} »`);
      const quantity = Number(qty);
      if (!Number.isFinite(quantity)) throw new Error(`Quantité invalide dans « ${part} »`);
      return { ingredientId, quantity, unit: unit as Unit, ...(optional ? { optional: true } : {}) };
    });
}

const L: MealSlot[] = ['lunch', 'dinner'];
const B: MealSlot[] = ['breakfast'];

const defs: Def[] = [
  // ───────────────────────────── MALI (15) ─────────────────────────────
  {
    id: 'tiguadeguena', name: 'Tiguadèguèna', country: 'Mali', cuisine: 'mali', category: 'plat', slots: L,
    prep: 20, cook: 70, difficulty: 'moyen', cost: 2, free: true,
    desc: "Sauce onctueuse à la pâte d'arachide et à la viande de bœuf, servie sur du riz blanc. Un plat familial du dimanche.",
    ing: 'boeuf 600 g, pate_arachide 250 g, tomate_concentree 70 g, tomate 2 piece, oignon 2 piece, ail 3 gousse, carotte 2 piece, chou 0.25 piece?, piment 1 piece?, cube_bouillon 1 piece, huile 3 cas, sel 1 qs, eau 1.5 l, riz 500 g',
    steps: [
      'Couper la viande en morceaux, la saler et la faire revenir dans l’huile avec les oignons émincés.',
      'Ajouter l’ail écrasé, les tomates mixées et le concentré de tomate ; laisser cuire 10 minutes.',
      'Délayer la pâte d’arachide dans un peu d’eau chaude, l’incorporer puis mouiller avec le reste de l’eau.',
      'Ajouter les carottes, le chou et le bouillon ; laisser mijoter à feu doux 45 minutes en remuant régulièrement pour éviter que la sauce n’attache.',
      'Pendant ce temps, cuire le riz. Rectifier l’assaisonnement et servir la sauce sur le riz.',
    ],
    tags: ['arachide', 'mijoté'],
  },
  {
    id: 'riz-au-gras', name: 'Riz au gras (zamè)', country: 'Mali', cuisine: 'mali', category: 'plat', slots: L,
    prep: 20, cook: 60, difficulty: 'moyen', cost: 2, free: true,
    desc: 'Riz cuit dans une sauce tomate parfumée à la viande et aux légumes. Incontournable des fêtes et des repas partagés.',
    ing: 'riz 500 g, boeuf 500 g, oignon 2 piece, tomate_concentree 70 g, tomate 2 piece, carotte 2 piece, chou 0.25 piece, aubergine 1 piece, ail 3 gousse, laurier 1 piece?, cube_bouillon 1 piece, huile 6 cas, sel 1 qs, poivre 1 qs, eau 1 l',
    steps: [
      'Faire dorer la viande assaisonnée dans l’huile, puis la retirer.',
      'Dans la même huile, faire revenir les oignons, l’ail, les tomates et le concentré pendant 10 minutes.',
      'Remettre la viande, ajouter les légumes en gros morceaux, le laurier, le bouillon et l’eau ; cuire 25 minutes.',
      'Retirer les légumes, verser le riz lavé dans la sauce, couvrir et cuire à feu doux 20 minutes jusqu’à absorption.',
      'Servir le riz avec la viande et les légumes disposés par-dessus.',
    ],
    tags: ['fête', 'riz'],
  },
  {
    id: 'to-sauce-gombo', name: 'Tô sauce gombo', country: 'Mali', cuisine: 'mali', category: 'plat', slots: ['dinner', 'lunch'],
    prep: 20, cook: 50, difficulty: 'moyen', cost: 1,
    desc: 'Pâte ferme de mil accompagnée d’une sauce gombo gluante relevée au soumbala. Le plat quotidien de nombreuses familles.',
    ing: 'farine_mil 500 g, eau 1.5 l, gombo 300 g, boeuf 300 g, poisson_seche 50 g?, soumbala 1 cas, oignon 1 piece, piment 1 piece?, cube_bouillon 1 piece, sel 1 qs',
    steps: [
      'Faire bouillir la viande avec l’oignon, le sel et le bouillon pendant 25 minutes.',
      'Ajouter le gombo coupé finement, le soumbala et le poisson séché émietté ; cuire 15 minutes.',
      'Pour le tô : délayer un tiers de la farine dans de l’eau froide, verser dans l’eau bouillante et remuer.',
      'Incorporer le reste de la farine progressivement en travaillant énergiquement avec une spatule jusqu’à obtenir une pâte lisse et ferme.',
      'Façonner le tô à la louche et servir avec la sauce.',
    ],
    tags: ['mil', 'traditionnel'],
  },
  {
    id: 'fakoye', name: 'Fakoye', country: 'Mali', cuisine: 'mali', category: 'plat', slots: L,
    prep: 15, cook: 60, difficulty: 'moyen', cost: 2,
    desc: 'Sauce sonrhaï aux feuilles de corète séchées et à l’agneau, typique de Gao et de Tombouctou, servie avec du riz.',
    ing: 'agneau 600 g, fakoye 60 g, oignon 2 piece, ail 2 gousse, tomate_concentree 30 g?, huile 4 cas, cube_bouillon 1 piece, sel 1 qs, poivre 1 qs, eau 1 l, riz 500 g',
    steps: [
      'Faire revenir l’agneau dans l’huile avec les oignons émincés et l’ail.',
      'Mouiller avec l’eau, ajouter le bouillon et laisser cuire 35 minutes.',
      'Incorporer la poudre de fakoye en pluie en fouettant pour éviter les grumeaux.',
      'Laisser épaissir 15 minutes à feu doux, assaisonner.',
      'Servir avec le riz blanc.',
    ],
    tags: ['nord du Mali', 'feuilles'],
  },
  {
    id: 'fonio-poisson', name: 'Fonio au poisson', country: 'Mali', cuisine: 'mali', category: 'plat', slots: L,
    prep: 20, cook: 35, difficulty: 'facile', cost: 2, free: true,
    desc: 'Fonio vapeur léger, poisson mijoté en sauce tomate et légumes fondants.',
    ing: 'fonio 400 g, poisson 800 g, oignon 2 piece, tomate 3 piece, carotte 2 piece, chou 0.25 piece, ail 2 gousse, citron 1 piece, huile 4 cas, sel 1 qs, poivre 1 qs, eau 500 ml',
    steps: [
      'Nettoyer le poisson, l’arroser de citron et l’assaisonner.',
      'Faire revenir oignons, ail et tomates ; ajouter les légumes et l’eau, cuire 15 minutes.',
      'Déposer le poisson dans la sauce et cuire 12 minutes à couvert.',
      'Laver le fonio, l’humidifier, puis le cuire à la vapeur 10 minutes ; l’égrainer à la fourchette.',
      'Servir le fonio arrosé de sauce avec le poisson et les légumes.',
    ],
    tags: ['fonio', 'poisson'],
  },
  {
    id: 'djouka', name: 'Djouka', country: 'Mali', cuisine: 'mali', category: 'plat', slots: L,
    prep: 10, cook: 30, difficulty: 'facile', cost: 1,
    desc: 'Fonio enrobé d’une sauce à l’arachide, recette peule simple et nourrissante.',
    ing: 'fonio 400 g, pate_arachide 150 g, oignon 1 piece, tomate_concentree 30 g, boeuf 300 g?, huile 2 cas, cube_bouillon 1 piece, sel 1 qs, piment 1 piece?, eau 600 ml',
    steps: [
      'Cuire le fonio à la vapeur et l’égrainer.',
      'Faire revenir l’oignon (et la viande si utilisée) dans l’huile, ajouter le concentré.',
      'Délayer la pâte d’arachide dans l’eau chaude et l’ajouter ; cuire 15 minutes jusqu’à épaississement.',
      'Mélanger le fonio à la sauce ou servir la sauce à part.',
    ],
    tags: ['fonio', 'arachide'],
  },
  {
    id: 'moni', name: 'Moni (bouillie de mil)', country: 'Mali', cuisine: 'mali', category: 'petit_dejeuner', slots: B,
    prep: 20, cook: 20, difficulty: 'moyen', cost: 1, free: true,
    desc: 'Bouillie de petites boules de mil, acidulée au tamarin ou au citron et sucrée. Le petit-déjeuner des matins calmes.',
    ing: 'farine_mil 250 g, eau 1.5 l, tamarin 40 g, sucre 100 g, lait 200 ml?',
    steps: [
      'Humidifier la farine petit à petit en roulant entre les paumes pour former de petites boules.',
      'Faire tremper le tamarin dans de l’eau chaude et filtrer.',
      'Verser les boules dans l’eau bouillante et cuire 15 minutes en remuant doucement.',
      'Ajouter le jus de tamarin et le sucre ; ajuster la consistance. Servir chaud, avec un peu de lait si souhaité.',
    ],
    tags: ['mil', 'bouillie'],
  },
  {
    id: 'seri', name: 'Sèri (bouillie de riz au lait)', country: 'Mali', cuisine: 'mali', category: 'petit_dejeuner', slots: B,
    prep: 5, cook: 30, difficulty: 'facile', cost: 1,
    desc: 'Bouillie de riz brisé crémeuse au lait, simple et réconfortante.',
    ing: 'riz_brise 200 g, eau 1 l, lait 500 ml, sucre 80 g, beurre 20 g?, sel 1 pincee',
    steps: [
      'Laver le riz brisé et le cuire dans l’eau bouillante salée 20 minutes.',
      'Ajouter le lait et le sucre ; cuire encore 10 minutes en remuant.',
      'Ajouter le beurre hors du feu et servir tiède.',
    ],
    tags: ['riz', 'bouillie'],
  },
  {
    id: 'degue', name: 'Dèguè', country: 'Mali', cuisine: 'mali', category: 'dessert', slots: B,
    prep: 10, cook: 15, difficulty: 'facile', cost: 1,
    desc: 'Granules de mil cuits à la vapeur mélangés à du lait caillé sucré. Frais et rassasiant.',
    ing: 'couscous_mil 250 g, lait_caille 1 l, sucre 120 g, sucre_vanille 1 piece?, raisins_secs 50 g?',
    steps: [
      'Cuire les granules de mil à la vapeur 15 minutes, puis les laisser refroidir.',
      'Mélanger le lait caillé avec le sucre et la vanille.',
      'Incorporer le mil refroidi et les raisins secs. Réserver au frais.',
    ],
    tags: ['mil', 'frais'],
  },
  {
    id: 'capitaine-braise', name: 'Capitaine braisé', country: 'Mali', cuisine: 'mali', category: 'plat', slots: ['dinner', 'lunch'],
    prep: 20, cook: 25, difficulty: 'facile', cost: 3,
    desc: 'Poisson capitaine du fleuve Niger mariné à l’ail et à la moutarde puis grillé sur la braise.',
    ing: 'capitaine 1.2 kg, ail 4 gousse, oignon 2 piece, moutarde 2 cas, citron 2 piece, piment 1 piece?, persil 0.5 botte, huile 3 cas, sel 1 qs, poivre 1 qs, attieke 600 g?',
    steps: [
      'Écailler et vider le poisson, l’entailler sur les deux faces.',
      'Mixer ail, oignon, persil, piment, moutarde, jus de citron et huile ; enduire le poisson et laisser mariner 30 minutes.',
      'Griller sur la braise ou au four très chaud 10 à 12 minutes par face.',
      'Servir avec des oignons crus citronnés et de l’attiéké ou des frites de plantain.',
    ],
    tags: ['grillade', 'poisson'],
  },
  {
    id: 'bassi', name: 'Bassi sauce viande', country: 'Mali', cuisine: 'mali', category: 'plat', slots: L,
    prep: 20, cook: 60, difficulty: 'moyen', cost: 2,
    desc: 'Couscous de mil vapeur servi avec une sauce tomate à la viande de mouton et aux légumes.',
    ing: 'couscous_mil 500 g, agneau 600 g, oignon 2 piece, tomate 3 piece, tomate_concentree 50 g, carotte 2 piece, chou 0.25 piece, navet 1 piece?, huile 4 cas, cube_bouillon 1 piece, sel 1 qs, poivre 1 qs, eau 1 l',
    steps: [
      'Faire revenir la viande et les oignons dans l’huile, ajouter tomates et concentré.',
      'Mouiller, ajouter le bouillon et cuire 30 minutes ; ajouter les légumes et cuire encore 20 minutes.',
      'Humidifier le couscous de mil et le cuire à la vapeur en deux passages de 15 minutes.',
      'Servir le bassi arrosé de sauce, avec la viande et les légumes.',
    ],
    tags: ['mil', 'couscous'],
  },
  {
    id: 'sauce-pomme-de-terre', name: 'Sauce pomme de terre au bœuf', country: 'Mali', cuisine: 'mali', category: 'plat', slots: L,
    prep: 15, cook: 45, difficulty: 'facile', cost: 2, free: true,
    desc: 'Ragoût de pommes de terre et de bœuf en sauce tomate, accompagné de riz ou de pain.',
    ing: 'boeuf 500 g, pomme_de_terre 800 g, oignon 2 piece, tomate 2 piece, tomate_concentree 50 g, ail 2 gousse, petits_pois 150 g?, huile 3 cas, cube_bouillon 1 piece, sel 1 qs, poivre 1 qs, eau 600 ml, riz 400 g',
    steps: [
      'Faire dorer le bœuf avec les oignons dans l’huile.',
      'Ajouter l’ail, les tomates et le concentré ; laisser compoter 10 minutes.',
      'Ajouter l’eau, le bouillon, puis les pommes de terre en cubes ; cuire 25 minutes.',
      'Ajouter les petits pois 5 minutes avant la fin. Servir avec du riz.',
    ],
    tags: ['ragoût'],
  },
  {
    id: 'dibi-agneau', name: 'Dibi d’agneau', country: 'Mali', cuisine: 'mali', category: 'plat', slots: ['dinner'],
    prep: 15, cook: 25, difficulty: 'facile', cost: 3,
    desc: 'Viande d’agneau grillée façon dibiterie, servie avec oignons, moutarde et pain.',
    ing: 'agneau 1 kg, oignon 3 piece, moutarde 2 cas, poivre 1 qs, piment 1 piece?, cube_bouillon 1 piece?, sel 1 qs, pain 1 piece',
    steps: [
      'Couper l’agneau en morceaux, saler et poivrer.',
      'Griller sur la braise ou au four très chaud 20 à 25 minutes en retournant.',
      'Émincer les oignons et les mélanger avec la moutarde et un peu de sel.',
      'Servir la viande avec les oignons et le pain.',
    ],
    tags: ['grillade'],
  },
  {
    id: 'samsa', name: 'Samsa (beignets de niébé)', country: 'Mali', cuisine: 'mali', category: 'snack', slots: ['breakfast', 'dinner'],
    prep: 30, cook: 20, difficulty: 'moyen', cost: 1,
    desc: 'Beignets croustillants de haricots niébé, épicés à l’oignon et au piment. À préparer la veille pour le trempage.',
    ing: 'niebe 400 g, oignon 1 piece, piment 1 piece?, sel 1 qs, huile 500 ml',
    steps: [
      'Faire tremper les niébés une nuit, puis les frotter pour retirer les peaux.',
      'Mixer avec l’oignon, le piment et le sel en ajoutant très peu d’eau, puis battre la pâte pour l’aérer.',
      'Frire des cuillerées de pâte dans l’huile chaude jusqu’à coloration dorée.',
      'Égoutter sur du papier absorbant et servir chaud.',
    ],
    tags: ['niébé', 'friture'],
  },
  {
    id: 'gnamakoudji', name: 'Gnamakoudji (jus de gingembre)', country: 'Mali', cuisine: 'mali', category: 'boisson', slots: [],
    prep: 20, cook: 0, difficulty: 'facile', cost: 1,
    desc: 'Boisson rafraîchissante au gingembre frais et au citron, servie bien froide.',
    ing: 'gingembre 300 g, citron 2 piece, sucre 200 g, eau 1.5 l, ananas 0.5 piece?',
    steps: [
      'Éplucher et mixer le gingembre avec un peu d’eau.',
      'Filtrer à travers un tissu fin, ajouter le reste de l’eau, le jus de citron et le sucre.',
      'Goûter, ajuster et servir très frais.',
    ],
    tags: ['boisson'],
  },

  // ─────────────────────────── SÉNÉGAL (10) ────────────────────────────
  {
    id: 'thieboudienne', name: 'Thiéboudienne', country: 'Sénégal', cuisine: 'senegal', category: 'plat', slots: ['lunch'],
    prep: 40, cook: 90, difficulty: 'avance', cost: 3, free: true,
    desc: 'Le riz au poisson emblématique du Sénégal : poisson farci au rof, légumes fondants et riz parfumé.',
    ing: 'riz_brise 600 g, poisson 1.2 kg, persil 1 botte, ail 5 gousse, piment 1 piece, oignon 2 piece, tomate_concentree 140 g, carotte 2 piece, chou 0.5 piece, manioc 1 piece, aubergine_africaine 2 piece, navet 1 piece, gombo 6 piece?, potiron 300 g, poisson_seche 50 g, tamarin 30 g?, huile 15 cl, cube_bouillon 2 piece, sel 1 qs, poivre 1 qs, eau 2 l',
    steps: [
      'Préparer le rof en pilant persil, ail, piment, poivre et sel ; en farcir le poisson entaillé.',
      'Faire dorer le poisson dans l’huile chaude puis le réserver.',
      'Faire revenir les oignons, ajouter le concentré délayé et le poisson séché ; cuire 15 minutes.',
      'Ajouter l’eau, le bouillon et les légumes selon leur temps de cuisson ; remettre le poisson 20 minutes.',
      'Retirer poisson et légumes, verser le riz lavé dans le bouillon, couvrir et cuire à feu doux jusqu’à absorption.',
      'Servir le riz entouré du poisson et des légumes, avec le citron et le tamarin à part.',
    ],
    tags: ['plat national', 'poisson', 'riz'],
  },
  {
    id: 'yassa-poulet', name: 'Yassa au poulet', country: 'Sénégal', cuisine: 'senegal', category: 'plat', slots: L,
    prep: 20, cook: 50, difficulty: 'facile', cost: 2, free: true,
    desc: 'Poulet mariné au citron et à la moutarde, sauce aux oignons confits. Originaire de Casamance.',
    ing: 'poulet 1.2 kg, oignon 6 piece, citron 4 piece, moutarde 2 cas, ail 3 gousse, piment 1 piece?, olives 100 g?, cube_bouillon 1 piece, huile 6 cas, poivre 1 qs, sel 1 qs, riz 500 g',
    steps: [
      'Mariner le poulet avec le jus de citron, la moutarde, l’ail, les oignons émincés, sel et poivre (idéalement 2 heures).',
      'Égoutter le poulet et le faire griller ou dorer à la poêle.',
      'Faire fondre les oignons de la marinade dans l’huile 20 minutes jusqu’à ce qu’ils soient translucides et légèrement dorés.',
      'Ajouter la marinade, le bouillon, le poulet et les olives ; mijoter 15 minutes.',
      'Servir avec du riz blanc.',
    ],
    tags: ['Casamance', 'citron'],
  },
  {
    id: 'mafe', name: 'Mafé', country: 'Sénégal', cuisine: 'senegal', category: 'plat', slots: L,
    prep: 20, cook: 70, difficulty: 'moyen', cost: 2,
    desc: 'Version sénégalaise du ragoût à l’arachide, généreuse en légumes (patate douce, chou, carotte).',
    ing: 'boeuf 600 g, pate_arachide 250 g, tomate_concentree 70 g, oignon 2 piece, ail 3 gousse, carotte 2 piece, patate_douce 2 piece, chou 0.25 piece, piment 1 piece?, cube_bouillon 1 piece, huile 3 cas, sel 1 qs, eau 1.2 l, riz 500 g',
    steps: [
      'Faire revenir la viande avec les oignons et l’ail.',
      'Ajouter le concentré de tomate puis la pâte d’arachide délayée dans l’eau.',
      'Mijoter 30 minutes, ajouter les légumes et le bouillon et cuire encore 30 minutes.',
      'Servir chaud avec du riz blanc.',
    ],
    tags: ['arachide'],
  },
  {
    id: 'thiebou-yapp', name: 'Thiébou yapp', country: 'Sénégal', cuisine: 'senegal', category: 'plat', slots: L,
    prep: 20, cook: 60, difficulty: 'moyen', cost: 2,
    desc: 'Riz à la viande et aux oignons, cuisiné dans un bouillon bien poivré.',
    ing: 'riz_brise 500 g, agneau 700 g, oignon 4 piece, ail 4 gousse, poivre 1 cac, piment 1 piece?, cube_bouillon 2 piece, huile 10 cl, sel 1 qs, eau 1 l, vinaigre 2 cas?',
    steps: [
      'Faire dorer la viande dans l’huile, puis ajouter les oignons émincés et l’ail.',
      'Laisser compoter les oignons 15 minutes, assaisonner de poivre et de bouillon.',
      'Mouiller et cuire la viande 25 minutes.',
      'Ajouter le riz lavé, couvrir et cuire à feu doux jusqu’à absorption.',
    ],
    tags: ['viande', 'riz'],
  },
  {
    id: 'soupou-kandja', name: 'Soupou kandja', country: 'Sénégal', cuisine: 'senegal', category: 'plat', slots: ['lunch'],
    prep: 25, cook: 60, difficulty: 'moyen', cost: 3,
    desc: 'Sauce gombo à l’huile de palme, aux fruits de mer et au poisson fumé, servie avec du riz blanc.',
    ing: 'gombo 500 g, huile_palme 15 cl, poisson_fume 200 g, crevettes 300 g, boeuf 300 g?, oignon 2 piece, piment 1 piece, cube_bouillon 1 piece, sel 1 qs, eau 1 l, riz 500 g',
    steps: [
      'Faire bouillir la viande et l’oignon 25 minutes.',
      'Ajouter le gombo coupé en rondelles, le poisson fumé émietté et le piment.',
      'Verser l’huile de palme et cuire 20 minutes à feu doux.',
      'Ajouter les crevettes en fin de cuisson (5 minutes). Servir avec du riz blanc.',
    ],
    tags: ['gombo', 'fruits de mer'],
  },
  {
    id: 'caldou', name: 'Caldou', country: 'Sénégal', cuisine: 'senegal', category: 'plat', slots: L,
    prep: 15, cook: 30, difficulty: 'facile', cost: 2,
    desc: 'Poisson poché dans un bouillon citronné aux oignons, léger et parfumé.',
    ing: 'poisson 1 kg, oignon 3 piece, citron 3 piece, ail 2 gousse, piment 1 piece?, persil 0.5 botte, huile 2 cas, cube_bouillon 1 piece, sel 1 qs, poivre 1 qs, eau 800 ml, riz 500 g',
    steps: [
      'Faire suer les oignons émincés dans l’huile sans coloration.',
      'Ajouter l’eau, l’ail, le persil et le bouillon ; porter à frémissement.',
      'Pocher le poisson 12 à 15 minutes, puis ajouter le jus de citron hors du feu.',
      'Servir avec du riz blanc.',
    ],
    tags: ['poisson', 'léger'],
  },
  {
    id: 'ndambe', name: 'Ndambé', country: 'Sénégal', cuisine: 'senegal', category: 'petit_dejeuner', slots: ['breakfast', 'dinner'],
    prep: 15, cook: 50, difficulty: 'facile', cost: 1, free: true,
    desc: 'Ragoût de niébé à la tomate, servi en sandwich dans du pain. Petit-déjeuner populaire.',
    ing: 'niebe 400 g, oignon 2 piece, tomate_concentree 70 g, ail 2 gousse, piment 1 piece?, huile 4 cas, cube_bouillon 1 piece, sel 1 qs, poivre 1 qs, eau 1 l, pain 2 piece',
    steps: [
      'Faire tremper les niébés quelques heures puis les cuire 35 minutes à l’eau.',
      'Faire revenir oignons et ail, ajouter le concentré délayé et le bouillon.',
      'Ajouter les niébés égouttés et un peu d’eau de cuisson ; mijoter 15 minutes jusqu’à épaississement.',
      'Servir dans du pain coupé en deux.',
    ],
    tags: ['niébé', 'sandwich'],
  },
  {
    id: 'lakh', name: 'Lakh', country: 'Sénégal', cuisine: 'senegal', category: 'petit_dejeuner', slots: B,
    prep: 10, cook: 25, difficulty: 'facile', cost: 1,
    desc: 'Bouillie épaisse de granules de mil nappée de lait caillé sucré et vanillé.',
    ing: 'couscous_mil 250 g, eau 1 l, lait_caille 750 ml, sucre 120 g, sucre_vanille 1 piece?, muscade 1 pincee?',
    steps: [
      'Verser les granules de mil dans l’eau bouillante et cuire 20 minutes en remuant.',
      'Mélanger le lait caillé avec le sucre, la vanille et la muscade.',
      'Servir la bouillie tiède nappée de lait caillé.',
    ],
    tags: ['mil'],
  },
  {
    id: 'pastels', name: 'Pastels au poisson', country: 'Sénégal', cuisine: 'senegal', category: 'snack', slots: ['dinner'],
    prep: 45, cook: 20, difficulty: 'moyen', cost: 2,
    desc: 'Chaussons frits farcis au poisson épicé, servis avec une sauce tomate.',
    ing: 'farine_ble 400 g, levure_chimique 1 cac, eau 200 ml, poisson 400 g, oignon 2 piece, persil 0.5 botte, ail 2 gousse, piment 1 piece?, tomate_concentree 50 g, huile 500 ml, sel 1 qs, poivre 1 qs',
    steps: [
      'Mélanger farine, levure, sel et eau pour obtenir une pâte souple ; laisser reposer 20 minutes.',
      'Cuire le poisson, l’émietter et le mélanger avec oignon, ail, persil et piment revenus à la poêle.',
      'Étaler la pâte finement, découper des disques, garnir, refermer en demi-lune et souder les bords.',
      'Frire dans l’huile chaude. Servir avec une sauce tomate (concentré, oignon, un peu d’eau).',
    ],
    tags: ['friture', 'apéritif'],
  },
  {
    id: 'bissap', name: 'Jus de bissap', country: 'Sénégal', cuisine: 'senegal', category: 'boisson', slots: [],
    prep: 15, cook: 10, difficulty: 'facile', cost: 1,
    desc: 'Infusion de fleurs d’hibiscus sucrée et parfumée à la menthe, servie glacée.',
    ing: 'fleurs_bissap 100 g, eau 1.5 l, sucre 200 g, menthe 0.5 botte?, sucre_vanille 1 piece?',
    steps: [
      'Rincer les fleurs, les porter à ébullition dans l’eau puis laisser infuser 30 minutes hors du feu.',
      'Filtrer, ajouter le sucre, la vanille et la menthe.',
      'Réfrigérer et servir très frais.',
    ],
    tags: ['boisson'],
  },

  // ───────────────────────── CÔTE D'IVOIRE (10) ────────────────────────
  {
    id: 'garba', name: 'Garba', country: "Côte d'Ivoire", cuisine: 'cote_ivoire', category: 'plat', slots: L,
    prep: 15, cook: 15, difficulty: 'facile', cost: 1, free: true,
    desc: 'Attiéké servi avec du thon frit, des oignons et du piment frais. Le plat de rue d’Abidjan.',
    ing: 'attieke 800 g, thon 800 g, oignon 2 piece, tomate 2 piece, piment 2 piece?, cube_bouillon 1 piece?, huile 300 ml, sel 1 qs',
    steps: [
      'Couper le thon en tranches, saler et frire dans l’huile chaude jusqu’à ce qu’il soit bien doré.',
      'Réchauffer l’attiéké à la vapeur ou au micro-ondes avec un filet d’huile de friture et le bouillon émietté.',
      'Hacher oignons, tomates et piment.',
      'Servir l’attiéké avec le thon et le mélange d’oignons et de piment.',
    ],
    tags: ['rapide', 'street food'],
  },
  {
    id: 'attieke-poisson-braise', name: 'Attiéké poisson braisé', country: "Côte d'Ivoire", cuisine: 'cote_ivoire', category: 'plat', slots: L,
    prep: 20, cook: 25, difficulty: 'facile', cost: 2,
    desc: 'Tilapia mariné et grillé, attiéké et sauce crue tomate-oignon-concombre.',
    ing: 'tilapia 1.2 kg, attieke 800 g, oignon 2 piece, tomate 3 piece, concombre 1 piece, piment 1 piece?, ail 3 gousse, gingembre 20 g, citron 2 piece, moutarde 1 cas?, huile 4 cas, sel 1 qs, poivre 1 qs',
    steps: [
      'Mixer ail, gingembre, un oignon, piment, huile et jus de citron ; en badigeonner le poisson entaillé.',
      'Laisser mariner 30 minutes puis griller 10 à 12 minutes par face.',
      'Couper tomates, concombre et oignon restant en petits dés ; assaisonner de citron et de sel.',
      'Servir le poisson avec l’attiéké réchauffé et la sauce crue.',
    ],
    tags: ['grillade', 'poisson'],
  },
  {
    id: 'alloco-oeufs', name: 'Alloco aux œufs', country: "Côte d'Ivoire", cuisine: 'cote_ivoire', category: 'plat', slots: ['breakfast', 'dinner'],
    prep: 10, cook: 20, difficulty: 'facile', cost: 1, free: true,
    desc: 'Bananes plantains mûres frites, servies avec des œufs brouillés à la tomate et à l’oignon.',
    ing: 'plantain_mur 4 piece, oeuf 6 piece, oignon 1 piece, tomate 2 piece, piment 1 piece?, huile 400 ml, sel 1 qs',
    steps: [
      'Éplucher les plantains, les couper en rondelles ou en biais et les saler légèrement.',
      'Les frire dans l’huile chaude jusqu’à ce qu’ils soient caramélisés.',
      'Faire revenir l’oignon et la tomate, ajouter les œufs battus et remuer jusqu’à cuisson.',
      'Servir l’alloco chaud avec les œufs.',
    ],
    tags: ['plantain', 'rapide'],
  },
  {
    id: 'kedjenou', name: 'Kédjénou de poulet', country: "Côte d'Ivoire", cuisine: 'cote_ivoire', category: 'plat', slots: L,
    prep: 20, cook: 50, difficulty: 'moyen', cost: 2,
    desc: 'Poulet mijoté à l’étouffée dans ses propres jus avec légumes et aromates, traditionnellement en canari.',
    ing: 'poulet 1.2 kg, aubergine 1 piece, tomate 3 piece, oignon 2 piece, piment 1 piece?, ail 3 gousse, gingembre 20 g, laurier 1 piece, thym 1 pincee, cube_bouillon 1 piece?, sel 1 qs, poivre 1 qs, attieke 800 g',
    steps: [
      'Placer le poulet en morceaux et tous les légumes coupés dans une cocotte à fond épais, sans eau ni matière grasse.',
      'Assaisonner avec ail, gingembre, herbes, sel et poivre ; fermer hermétiquement.',
      'Cuire à feu très doux 45 minutes en secouant la cocotte régulièrement au lieu de remuer.',
      'Servir avec de l’attiéké ou du riz.',
    ],
    tags: ['étouffée', 'sans matière grasse ajoutée'],
  },
  {
    id: 'sauce-graine', name: 'Sauce graine', country: "Côte d'Ivoire", cuisine: 'cote_ivoire', category: 'plat', slots: L,
    prep: 20, cook: 70, difficulty: 'moyen', cost: 2,
    desc: 'Sauce à la noix de palme riche et parfumée, avec viande et poisson fumé, servie avec du riz ou du foutou.',
    ing: 'creme_noix_palme 800 g, boeuf 500 g, poisson_fume 200 g, aubergine_africaine 4 piece, gombo 6 piece?, oignon 2 piece, tomate 2 piece, piment 1 piece?, cube_bouillon 1 piece, sel 1 qs, eau 1 l, riz 500 g',
    steps: [
      'Faire bouillir la viande avec oignon, sel et bouillon 25 minutes.',
      'Ajouter la crème de noix de palme délayée dans l’eau, les tomates et les aubergines.',
      'Écraser les aubergines cuites et les remettre dans la sauce ; ajouter le poisson fumé et le gombo.',
      'Mijoter 30 minutes jusqu’à ce que l’huile remonte en surface. Servir avec du riz.',
    ],
    tags: ['noix de palme'],
  },
  {
    id: 'foutou-sauce-claire', name: 'Foutou banane sauce claire', country: "Côte d'Ivoire", cuisine: 'cote_ivoire', category: 'plat', slots: ['lunch'],
    prep: 30, cook: 50, difficulty: 'avance', cost: 2,
    desc: 'Pâte de banane plantain et de manioc pilés, accompagnée d’une sauce tomate légère au poisson.',
    ing: 'plantain 4 piece, manioc 1 piece, tilapia 800 g, tomate 4 piece, aubergine_africaine 4 piece, gombo 6 piece?, oignon 2 piece, piment 1 piece?, cube_bouillon 1 piece, sel 1 qs, eau 1 l',
    steps: [
      'Cuire la banane et le manioc épluchés à l’eau 25 minutes.',
      'Les piler ensemble, en mouillant légèrement, jusqu’à obtenir une pâte lisse et élastique ; façonner des boules.',
      'Pour la sauce : cuire tomates, aubergines et oignon dans l’eau, les écraser puis les remettre dans le bouillon.',
      'Ajouter le poisson et le gombo, cuire 15 minutes. Servir avec le foutou.',
    ],
    tags: ['plantain', 'pilé'],
  },
  {
    id: 'placali-kope', name: 'Placali sauce kopè', country: "Côte d'Ivoire", cuisine: 'cote_ivoire', category: 'plat', slots: L,
    prep: 20, cook: 45, difficulty: 'moyen', cost: 1,
    desc: 'Pâte de manioc fermentée et sauce gombo frais au poisson fumé.',
    ing: 'placali 800 g, eau 1.5 l, gombo 400 g, poisson_fume 250 g, huile_palme 5 cl?, oignon 1 piece, piment 1 piece?, cube_bouillon 1 piece, sel 1 qs',
    steps: [
      'Diluer la pâte de placali dans l’eau et la cuire en remuant sans arrêt jusqu’à obtenir une pâte translucide et élastique.',
      'Pour la sauce : faire bouillir l’oignon, le poisson fumé et le bouillon 15 minutes.',
      'Ajouter le gombo râpé ou haché et l’huile de palme, cuire 10 minutes en fouettant.',
      'Servir le placali avec la sauce.',
    ],
    tags: ['manioc', 'gombo'],
  },
  {
    id: 'gbofloto', name: 'Gbofloto', country: "Côte d'Ivoire", cuisine: 'cote_ivoire', category: 'petit_dejeuner', slots: B,
    prep: 15, cook: 20, difficulty: 'moyen', cost: 1,
    desc: 'Beignets moelleux à la levure, servis au petit-déjeuner avec de la bouillie ou du thé.',
    ing: 'farine_ble 500 g, levure_boulangere 10 g, sucre 80 g, eau 350 ml, muscade 1 pincee?, sel 1 pincee, huile 600 ml',
    steps: [
      'Mélanger farine, sucre, sel, muscade et levure ; ajouter l’eau tiède pour obtenir une pâte collante.',
      'Laisser lever 1 à 2 heures à couvert.',
      'Former des boules à la main et les plonger dans l’huile chaude.',
      'Retourner jusqu’à ce qu’ils soient dorés, égoutter et servir.',
    ],
    tags: ['beignets'],
  },
  {
    id: 'claclo', name: 'Claclo', country: "Côte d'Ivoire", cuisine: 'cote_ivoire', category: 'snack', slots: B,
    prep: 15, cook: 15, difficulty: 'facile', cost: 1,
    desc: 'Petits beignets de banane plantain très mûre, sucrés-salés, pour ne rien gaspiller.',
    ing: 'plantain_mur 3 piece, farine_ble 120 g, oignon 0.5 piece?, piment 0.5 piece?, sel 1 pincee, huile 400 ml',
    steps: [
      'Écraser les plantains en purée.',
      'Ajouter la farine, l’oignon râpé, le piment et le sel ; mélanger.',
      'Frire des cuillerées de pâte dans l’huile chaude jusqu’à coloration.',
    ],
    tags: ['plantain', 'anti-gaspillage'],
  },
  {
    id: 'sauce-djoumgble', name: 'Sauce djoumgblé', country: "Côte d'Ivoire", cuisine: 'cote_ivoire', category: 'plat', slots: L,
    prep: 15, cook: 50, difficulty: 'moyen', cost: 2,
    desc: 'Sauce au gombo séché en poudre, à la viande et au poisson fumé, servie avec du riz.',
    ing: 'gombo_sec 60 g, boeuf 500 g, poisson_fume 150 g, huile_palme 10 cl, oignon 2 piece, tomate 2 piece, piment 1 piece?, cube_bouillon 1 piece, sel 1 qs, eau 1 l, riz 500 g',
    steps: [
      'Faire bouillir la viande avec oignon, tomates et bouillon 30 minutes.',
      'Ajouter le poisson fumé et l’huile de palme.',
      'Incorporer la poudre de gombo en fouettant, cuire 15 minutes.',
      'Servir avec du riz blanc.',
    ],
    tags: ['gombo'],
  },

  // ───────────────────────── AFRIQUE CENTRALE (5) ──────────────────────
  {
    id: 'poulet-dg', name: 'Poulet DG', country: 'Cameroun', cuisine: 'afrique_centrale', category: 'plat', slots: L,
    prep: 25, cook: 45, difficulty: 'moyen', cost: 3,
    desc: 'Poulet sauté aux plantains mûrs frits et aux légumes croquants, plat de fête camerounais.',
    ing: 'poulet 1.2 kg, plantain_mur 3 piece, carotte 3 piece, haricots_verts 200 g, poivron 2 piece, oignon 2 piece, tomate 2 piece, ail 3 gousse, gingembre 20 g, piment 1 piece?, cube_bouillon 1 piece, huile 400 ml, sel 1 qs, poivre 1 qs',
    steps: [
      'Assaisonner le poulet en morceaux avec ail, gingembre, sel et poivre ; le faire dorer.',
      'Frire les plantains coupés en rondelles et réserver.',
      'Faire revenir oignons, tomates et légumes coupés ; ajouter le poulet et le bouillon, cuire 20 minutes.',
      'Incorporer les plantains en fin de cuisson et servir.',
    ],
    tags: ['fête', 'plantain'],
  },
  {
    id: 'ndole', name: 'Ndolé', country: 'Cameroun', cuisine: 'afrique_centrale', category: 'plat', slots: ['lunch'],
    prep: 40, cook: 70, difficulty: 'avance', cost: 3,
    desc: 'Feuilles de ndolé mijotées dans une crème d’arachides avec viande et crevettes. Plat national camerounais.',
    ing: 'feuilles_ndole 500 g, arachides 400 g, boeuf 500 g, crevettes_sechees 80 g, crevettes 200 g?, oignon 2 piece, ail 3 gousse, gingembre 20 g, huile 10 cl, cube_bouillon 1 piece, sel 1 qs, eau 1 l, plantain 4 piece',
    steps: [
      'Faire bouillir les arachides 15 minutes, les monder puis les mixer avec un peu d’eau en crème lisse.',
      'Cuire la viande avec oignon, ail, gingembre et bouillon 35 minutes.',
      'Ajouter la crème d’arachides et les crevettes séchées ; cuire 15 minutes en remuant.',
      'Incorporer les feuilles de ndolé pressées et cuire 10 minutes. Ajouter les crevettes fraîches et un filet d’huile chaude.',
      'Servir avec des plantains bouillis ou du miondo.',
    ],
    tags: ['plat national', 'arachide'],
  },
  {
    id: 'poulet-moambe', name: 'Poulet à la moambé', country: 'RD Congo', cuisine: 'afrique_centrale', category: 'plat', slots: L,
    prep: 20, cook: 60, difficulty: 'moyen', cost: 2,
    desc: 'Poulet mijoté dans une sauce à la noix de palme, plat emblématique d’Afrique centrale.',
    ing: 'poulet 1.2 kg, creme_noix_palme 500 g, oignon 2 piece, tomate 2 piece, ail 3 gousse, piment 1 piece?, cube_bouillon 1 piece, sel 1 qs, poivre 1 qs, eau 600 ml, riz 500 g',
    steps: [
      'Faire dorer le poulet assaisonné à sec dans une cocotte.',
      'Ajouter oignons, ail et tomates, cuire 10 minutes.',
      'Délayer la crème de noix de palme dans l’eau et la verser sur le poulet avec le bouillon.',
      'Mijoter 40 minutes à feu doux. Servir avec du riz ou du fufu.',
    ],
    tags: ['noix de palme'],
  },
  {
    id: 'pondu', name: 'Pondu (saka-saka)', country: 'RD Congo', cuisine: 'afrique_centrale', category: 'plat', slots: L,
    prep: 20, cook: 90, difficulty: 'moyen', cost: 1,
    desc: 'Feuilles de manioc pilées longuement mijotées avec poisson fumé et huile de palme.',
    ing: 'feuilles_manioc 1 kg, poisson_fume 300 g, huile_palme 10 cl, oignon 2 piece, ail 3 gousse, poireau 1 piece?, aubergine 1 piece?, piment 1 piece?, cube_bouillon 1 piece, sel 1 qs, eau 1.5 l, riz 500 g',
    steps: [
      'Faire bouillir les feuilles de manioc dans l’eau 45 minutes.',
      'Ajouter oignon, ail, poireau et aubergine hachés, puis le poisson fumé émietté.',
      'Verser l’huile de palme et laisser mijoter 40 minutes jusqu’à ce que l’eau soit presque évaporée.',
      'Servir avec du riz, du fufu ou de la chikwangue.',
    ],
    tags: ['feuilles', 'manioc'],
  },
  {
    id: 'beignets-haricots', name: 'Beignets-haricots', country: 'Cameroun', cuisine: 'afrique_centrale', category: 'petit_dejeuner', slots: ['breakfast', 'dinner'],
    prep: 25, cook: 60, difficulty: 'moyen', cost: 1,
    desc: 'Beignets soufflés servis avec des haricots rouges mijotés : le petit-déjeuner de rue camerounais.',
    ing: 'farine_ble 500 g, levure_boulangere 10 g, sucre 60 g, eau 350 ml, haricots_rouges 400 g, oignon 1 piece, tomate 2 piece, piment 1 piece?, huile 600 ml, cube_bouillon 1 piece, sel 1 qs',
    steps: [
      'Préparer une pâte avec farine, levure, sucre, sel et eau tiède ; laisser lever 1 heure.',
      'Cuire les haricots trempés 45 minutes, puis les mijoter avec oignon, tomate, piment et bouillon.',
      'Frire des boules de pâte dans l’huile chaude jusqu’à ce qu’elles soient dorées.',
      'Servir les beignets avec les haricots.',
    ],
    tags: ['beignets', 'haricots'],
  },

  // ───────────────────────────── MAGHREB (5) ───────────────────────────
  {
    id: 'couscous-legumes', name: 'Couscous aux légumes', country: 'Maroc', cuisine: 'maghreb', category: 'plat', slots: L,
    prep: 30, cook: 60, difficulty: 'moyen', cost: 2, free: true,
    desc: 'Semoule vapeur et bouillon parfumé aux sept légumes, avec ou sans viande.',
    ing: 'semoule_ble 500 g, agneau 600 g?, pois_chiches 200 g, carotte 3 piece, navet 2 piece, courgette 2 piece, potiron 300 g, chou 0.25 piece, oignon 2 piece, tomate 2 piece, coriandre 0.5 botte, ras_el_hanout 1 cac, curcuma 1 cac, huile_olive 4 cas, beurre 30 g, sel 1 qs, poivre 1 qs, eau 2 l',
    steps: [
      'Faire revenir la viande (facultative) avec oignons et épices dans l’huile d’olive.',
      'Ajouter tomates, eau, coriandre et légumes durs (carottes, navets, chou) ; cuire 30 minutes.',
      'Ajouter courgettes, potiron et pois chiches cuits ; cuire 20 minutes.',
      'Cuire la semoule à la vapeur en deux fois, l’égrainer avec le beurre.',
      'Servir la semoule nappée de bouillon et garnie de légumes.',
    ],
    tags: ['semoule', 'légumes'],
  },
  {
    id: 'tajine-poulet-citron', name: 'Tajine de poulet aux citrons confits', country: 'Maroc', cuisine: 'maghreb', category: 'plat', slots: L,
    prep: 20, cook: 60, difficulty: 'moyen', cost: 2,
    desc: 'Poulet fondant aux citrons confits et olives vertes, parfumé au gingembre et au safran.',
    ing: 'poulet 1.2 kg, citron_confit 2 piece, olives 150 g, oignon 3 piece, ail 3 gousse, gingembre 15 g, safran 1 pincee, curcuma 1 cac, coriandre 0.5 botte, huile_olive 4 cas, sel 1 qs, poivre 1 qs, eau 300 ml, pain 1 piece',
    steps: [
      'Mariner le poulet avec ail, gingembre, épices, huile d’olive et coriandre.',
      'Faire revenir les oignons émincés dans le tajine ou une cocotte, ajouter le poulet et l’eau.',
      'Couvrir et cuire 45 minutes à feu doux.',
      'Ajouter citrons confits et olives, cuire 15 minutes. Servir avec du pain.',
    ],
    tags: ['tajine'],
  },
  {
    id: 'chakchouka', name: 'Chakchouka', country: 'Tunisie', cuisine: 'maghreb', category: 'plat', slots: ['breakfast', 'dinner'],
    prep: 10, cook: 25, difficulty: 'facile', cost: 1, free: true,
    desc: 'Œufs pochés dans une compotée de poivrons et de tomates épicée au cumin.',
    ing: 'poivron 3 piece, tomate 5 piece, oignon 1 piece, ail 2 gousse, oeuf 6 piece, cumin 1 cac, harissa 1 cac?, huile_olive 3 cas, sel 1 qs, poivre 1 qs, pain 1 piece',
    steps: [
      'Faire revenir oignon et poivrons émincés dans l’huile d’olive 10 minutes.',
      'Ajouter ail, tomates concassées, cumin et harissa ; cuire 10 minutes.',
      'Creuser des puits, y casser les œufs, couvrir et cuire 5 minutes.',
      'Servir avec du pain.',
    ],
    tags: ['œufs', 'végétarien', 'rapide'],
  },
  {
    id: 'harira', name: 'Harira', country: 'Maroc', cuisine: 'maghreb', category: 'soupe', slots: ['dinner'],
    prep: 20, cook: 60, difficulty: 'moyen', cost: 1,
    desc: 'Soupe épaisse aux lentilles, pois chiches et tomates, parfumée à la coriandre.',
    ing: 'lentilles 150 g, pois_chiches 150 g, tomate 4 piece, tomate_concentree 30 g, oignon 1 piece, celeri 2 piece, coriandre 1 botte, persil 0.5 botte, farine_ble 40 g, agneau 200 g?, gingembre 10 g, curcuma 1 cac, cannelle 1 pincee, citron 1 piece, huile_olive 2 cas, sel 1 qs, poivre 1 qs, eau 2 l',
    steps: [
      'Faire revenir oignon, céleri et viande (facultative) avec les épices.',
      'Ajouter tomates mixées, concentré, lentilles, pois chiches et eau ; cuire 40 minutes.',
      'Ajouter les herbes hachées.',
      'Épaissir avec la farine délayée dans un peu d’eau froide, cuire 10 minutes en remuant. Servir avec du citron.',
    ],
    tags: ['soupe', 'légumineuses'],
  },
  {
    id: 'msemen', name: 'Msemen', country: 'Maroc', cuisine: 'maghreb', category: 'petit_dejeuner', slots: B,
    prep: 30, cook: 20, difficulty: 'moyen', cost: 1,
    desc: 'Crêpes feuilletées carrées, dégustées avec du miel et du beurre.',
    ing: 'farine_ble 300 g, semoule_ble 100 g, eau 250 ml, sel 1 cac, sucre 1 cac, huile 6 cas, beurre 50 g, miel 4 cas?',
    steps: [
      'Pétrir farine, semoule fine, sel, sucre et eau 10 minutes jusqu’à obtenir une pâte lisse.',
      'Diviser en boules, les huiler et laisser reposer 15 minutes.',
      'Étaler chaque boule très finement, parsemer de semoule et de beurre fondu, plier en carré.',
      'Cuire à la poêle 3 minutes par face. Servir avec miel et beurre.',
    ],
    tags: ['crêpes'],
  },

  // ───────────────────────────── EUROPE (15) ───────────────────────────
  {
    id: 'ratatouille', name: 'Ratatouille', country: 'France', cuisine: 'europe', category: 'plat', slots: L,
    prep: 25, cook: 50, difficulty: 'facile', cost: 2, free: true,
    desc: 'Légumes du soleil mijotés à l’huile d’olive et aux herbes de Provence.',
    ing: 'aubergine 2 piece, courgette 2 piece, poivron 2 piece, tomate 5 piece, oignon 2 piece, ail 3 gousse, herbes_provence 1 cac, huile_olive 5 cas, sel 1 qs, poivre 1 qs, riz 300 g?',
    steps: [
      'Couper tous les légumes en dés réguliers.',
      'Faire revenir séparément aubergines, courgettes et poivrons dans l’huile d’olive.',
      'Faire fondre oignons et ail, ajouter les tomates, puis tous les légumes et les herbes.',
      'Mijoter 35 minutes à couvert. Servir chaud ou froid, avec du riz si souhaité.',
    ],
    tags: ['végétarien', 'légumes'],
  },
  {
    id: 'quiche-lorraine', name: 'Quiche lorraine', country: 'France', cuisine: 'europe', category: 'plat', slots: ['dinner'],
    prep: 15, cook: 35, difficulty: 'facile', cost: 2,
    desc: 'Tarte salée aux lardons, œufs et crème. Contient du porc.',
    ing: 'pate_feuilletee 1 piece, lardons 200 g, oeuf 3 piece, creme 20 cl, lait 20 cl, muscade 1 pincee, sel 1 qs, poivre 1 qs, laitue 1 piece?',
    steps: [
      'Préchauffer le four à 200 °C et foncer un moule avec la pâte.',
      'Faire rissoler les lardons à sec et les répartir sur la pâte.',
      'Battre œufs, crème, lait, muscade, sel et poivre ; verser sur les lardons.',
      'Cuire 30 à 35 minutes. Servir avec une salade verte.',
    ],
    tags: ['porc', 'four'],
  },
  {
    id: 'poulet-roti', name: 'Poulet rôti et pommes de terre', country: 'France', cuisine: 'europe', category: 'plat', slots: L,
    prep: 15, cook: 75, difficulty: 'facile', cost: 2,
    desc: 'Le poulet du dimanche, rôti au four avec des pommes de terre fondantes et du thym.',
    ing: 'poulet 1.5 kg, pomme_de_terre 1 kg, ail 6 gousse, thym 1 cac, beurre 30 g, huile_olive 3 cas, citron 1 piece?, sel 1 qs, poivre 1 qs',
    steps: [
      'Préchauffer le four à 200 °C.',
      'Badigeonner le poulet de beurre, saler, poivrer, glisser le citron et le thym à l’intérieur.',
      'Disposer les pommes de terre en quartiers et l’ail autour, arroser d’huile.',
      'Enfourner 1 h 15 en arrosant régulièrement avec le jus de cuisson.',
    ],
    tags: ['four', 'familial'],
  },
  {
    id: 'omelette-fines-herbes', name: 'Omelette aux fines herbes', country: 'France', cuisine: 'europe', category: 'plat', slots: ['breakfast', 'dinner'],
    prep: 5, cook: 10, difficulty: 'facile', cost: 1, free: true,
    desc: 'Omelette baveuse aux herbes fraîches, prête en un quart d’heure.',
    ing: 'oeuf 8 piece, fines_herbes 1 botte, beurre 20 g, sel 1 qs, poivre 1 qs, pain 1 piece?',
    steps: [
      'Battre les œufs avec sel, poivre et herbes ciselées.',
      'Faire mousser le beurre dans une poêle, verser les œufs.',
      'Ramener les bords vers le centre à la spatule ; plier quand le dessus est encore crémeux.',
    ],
    tags: ['rapide', 'végétarien'],
  },
  {
    id: 'crepes', name: 'Crêpes', country: 'France', cuisine: 'europe', category: 'petit_dejeuner', slots: B,
    prep: 10, cook: 25, difficulty: 'facile', cost: 1,
    desc: 'Crêpes fines à garnir de sucre, de miel ou de fruits.',
    ing: 'farine_ble 250 g, oeuf 3 piece, lait 50 cl, beurre 30 g, sucre 2 cas, sel 1 pincee, banane 2 piece?',
    steps: [
      'Mélanger farine, sucre et sel ; ajouter les œufs puis le lait petit à petit en fouettant.',
      'Incorporer le beurre fondu et laisser reposer 30 minutes si possible.',
      'Cuire de fines couches de pâte dans une poêle chaude légèrement graissée, 1 minute par face.',
    ],
    tags: ['sucré'],
  },
  {
    id: 'porridge-avoine', name: 'Porridge d’avoine aux fruits', country: 'Royaume-Uni', cuisine: 'europe', category: 'petit_dejeuner', slots: B,
    prep: 5, cook: 10, difficulty: 'facile', cost: 1, free: true,
    desc: 'Flocons d’avoine cuits au lait, garnis de banane et de fruits rouges.',
    ing: 'flocons_avoine 200 g, lait 800 ml, banane 2 piece, fruits_rouges 150 g?, miel 2 cas?, cannelle 1 pincee?',
    steps: [
      'Porter le lait à frémissement avec la cannelle.',
      'Ajouter les flocons et cuire 5 à 8 minutes en remuant.',
      'Servir garni de banane en rondelles, de fruits rouges et d’un filet de miel.',
    ],
    tags: ['rapide'],
  },
  {
    id: 'spaghetti-bolognaise', name: 'Spaghetti bolognaise', country: 'Italie', cuisine: 'europe', category: 'plat', slots: L,
    prep: 15, cook: 40, difficulty: 'facile', cost: 2, free: true,
    desc: 'Pâtes à la sauce tomate mijotée au bœuf haché, carotte et céleri.',
    ing: 'spaghetti 500 g, boeuf_hache 500 g, tomates_pelees 800 g, oignon 1 piece, carotte 1 piece, celeri 1 piece, ail 2 gousse, huile_olive 3 cas, parmesan 50 g?, sel 1 qs, poivre 1 qs',
    steps: [
      'Faire revenir oignon, carotte et céleri finement hachés dans l’huile d’olive.',
      'Ajouter le bœuf haché et l’ail, cuire jusqu’à coloration.',
      'Verser les tomates, saler, poivrer et mijoter 30 minutes.',
      'Cuire les pâtes al dente et servir avec la sauce et le parmesan.',
    ],
    tags: ['pâtes'],
  },
  {
    id: 'risotto-champignons', name: 'Risotto aux champignons', country: 'Italie', cuisine: 'europe', category: 'plat', slots: ['dinner'],
    prep: 10, cook: 30, difficulty: 'moyen', cost: 2,
    desc: 'Riz crémeux aux champignons et au parmesan, cuit au bouillon louche après louche.',
    ing: 'riz_arborio 350 g, champignons 400 g, oignon 1 piece, ail 1 gousse, bouillon_legumes 1.2 l, vin_blanc 10 cl?, parmesan 60 g, beurre 40 g, huile_olive 2 cas, persil 0.5 botte?, sel 1 qs, poivre 1 qs',
    steps: [
      'Faire sauter les champignons émincés et l’ail, réserver.',
      'Faire suer l’oignon, ajouter le riz et le nacrer 2 minutes ; déglacer au vin blanc (facultatif).',
      'Ajouter le bouillon chaud louche par louche en remuant, pendant 18 minutes.',
      'Incorporer champignons, beurre et parmesan hors du feu. Servir aussitôt.',
    ],
    tags: ['végétarien', 'riz'],
  },
  {
    id: 'minestrone', name: 'Minestrone', country: 'Italie', cuisine: 'europe', category: 'soupe', slots: ['dinner'],
    prep: 20, cook: 40, difficulty: 'facile', cost: 1,
    desc: 'Soupe paysanne aux légumes, haricots et petites pâtes.',
    ing: 'carotte 2 piece, courgette 1 piece, celeri 1 piece, pomme_de_terre 2 piece, haricots_verts 150 g, haricots_rouges 200 g, tomates_pelees 400 g, oignon 1 piece, pates_courtes 100 g, bouillon_legumes 1.5 l, huile_olive 3 cas, parmesan 40 g?, sel 1 qs, poivre 1 qs',
    steps: [
      'Faire revenir oignon, carotte et céleri dans l’huile d’olive.',
      'Ajouter les autres légumes en dés, les tomates et le bouillon ; cuire 25 minutes.',
      'Ajouter haricots et pâtes, cuire 10 minutes.',
      'Servir avec un filet d’huile d’olive et du parmesan.',
    ],
    tags: ['soupe', 'légumes'],
  },
  {
    id: 'paella', name: 'Paella mixte', country: 'Espagne', cuisine: 'europe', category: 'plat', slots: ['lunch'],
    prep: 25, cook: 45, difficulty: 'avance', cost: 3,
    desc: 'Riz safrané au poulet, crevettes et moules, cuit à découvert dans une large poêle.',
    ing: 'riz 400 g, poulet 500 g, crevettes 300 g, moules 500 g, poivron 1 piece, tomate 2 piece, oignon 1 piece, ail 3 gousse, petits_pois 150 g, safran 1 pincee, paprika 1 cac, bouillon_legumes 1 l, huile_olive 5 cas, citron 1 piece, sel 1 qs',
    steps: [
      'Faire dorer le poulet en morceaux dans l’huile d’olive.',
      'Ajouter oignon, poivron, ail et tomate râpée, puis le paprika.',
      'Verser le riz, mélanger, puis le bouillon chaud safrané. Ne plus remuer.',
      'Après 12 minutes, disposer crevettes, moules et petits pois ; cuire encore 8 minutes.',
      'Laisser reposer 5 minutes sous un torchon. Servir avec des quartiers de citron.',
    ],
    tags: ['fruits de mer', 'riz'],
  },
  {
    id: 'tortilla-espanola', name: 'Tortilla española', country: 'Espagne', cuisine: 'europe', category: 'plat', slots: ['dinner', 'breakfast'],
    prep: 15, cook: 30, difficulty: 'moyen', cost: 1,
    desc: 'Omelette épaisse aux pommes de terre et oignons confits à l’huile d’olive.',
    ing: 'pomme_de_terre 700 g, oignon 1 piece, oeuf 6 piece, huile_olive 15 cl, sel 1 qs',
    steps: [
      'Confire les pommes de terre en fines tranches et l’oignon dans l’huile d’olive à feu moyen 20 minutes.',
      'Égoutter et mélanger aux œufs battus salés.',
      'Cuire dans une poêle huilée 5 minutes, retourner à l’aide d’une assiette et cuire 3 minutes.',
    ],
    tags: ['œufs', 'végétarien'],
  },
  {
    id: 'gaspacho', name: 'Gaspacho', country: 'Espagne', cuisine: 'europe', category: 'soupe', slots: ['dinner'],
    prep: 15, cook: 0, difficulty: 'facile', cost: 1,
    desc: 'Soupe froide crue de tomates, concombre et poivron. Idéale par forte chaleur.',
    ing: 'tomate 1 kg, concombre 1 piece, poivron 1 piece, oignon 0.5 piece, ail 1 gousse, pain 1 piece?, huile_olive 5 cas, vinaigre 2 cas, sel 1 qs',
    steps: [
      'Couper tous les légumes en morceaux.',
      'Mixer finement avec l’huile, le vinaigre, le sel et le pain rassis (facultatif).',
      'Réfrigérer au moins 1 heure et servir très frais.',
    ],
    tags: ['sans cuisson', 'végétarien'],
  },
  {
    id: 'salade-grecque', name: 'Salade grecque', country: 'Grèce', cuisine: 'europe', category: 'salade', slots: ['dinner', 'lunch'],
    prep: 15, cook: 0, difficulty: 'facile', cost: 2,
    desc: 'Tomates, concombre, oignon rouge, olives et feta à l’huile d’olive et à l’origan.',
    ing: 'tomate 4 piece, concombre 1 piece, oignon 1 piece, poivron 1 piece, olives 100 g, feta 200 g, huile_olive 4 cas, herbes_provence 1 cac, sel 1 qs, pain 1 piece?',
    steps: [
      'Couper tomates, concombre et poivron en morceaux, l’oignon en fines lamelles.',
      'Ajouter les olives et la feta en dés.',
      'Assaisonner d’huile d’olive, d’herbes et de sel au moment de servir.',
    ],
    tags: ['sans cuisson', 'végétarien', 'rapide'],
  },
  {
    id: 'goulash', name: 'Goulash', country: 'Hongrie', cuisine: 'europe', category: 'plat', slots: L,
    prep: 20, cook: 90, difficulty: 'moyen', cost: 2,
    desc: 'Ragoût de bœuf au paprika doux, oignons et pommes de terre.',
    ing: 'boeuf 800 g, oignon 3 piece, paprika 2 cas, poivron 1 piece, tomate 2 piece, pomme_de_terre 500 g, ail 2 gousse, cumin 1 cac, huile 3 cas, sel 1 qs, poivre 1 qs, eau 1 l',
    steps: [
      'Faire fondre les oignons dans l’huile, ajouter la viande en cubes et la faire colorer.',
      'Hors du feu, saupoudrer de paprika et de cumin, mélanger.',
      'Ajouter ail, tomates, poivron et eau ; mijoter 1 heure.',
      'Ajouter les pommes de terre et cuire 25 minutes.',
    ],
    tags: ['mijoté', 'paprika'],
  },
  {
    id: 'waterzooi', name: 'Waterzooi de poulet', country: 'Belgique', cuisine: 'europe', category: 'plat', slots: ['dinner'],
    prep: 20, cook: 45, difficulty: 'moyen', cost: 2,
    desc: 'Poulet et légumes pochés dans un bouillon crémeux, spécialité gantoise.',
    ing: 'poulet 1.2 kg, poireau 2 piece, carotte 3 piece, celeri 2 piece, pomme_de_terre 600 g, oignon 1 piece, bouillon_legumes 1.2 l, creme 20 cl, oeuf 2 piece, beurre 30 g, persil 0.5 botte, sel 1 qs, poivre 1 qs',
    steps: [
      'Faire suer les légumes en julienne dans le beurre.',
      'Ajouter le poulet et le bouillon, cuire 30 minutes à frémissement.',
      'Ajouter les pommes de terre en dés et cuire 15 minutes.',
      'Lier hors du feu avec la crème mélangée aux jaunes d’œufs, parsemer de persil.',
    ],
    tags: ['bouillon', 'crémeux'],
  },
];

/**
 * Recettes ouvertes à l'offre gratuite en plus de celles marquées `free` :
 * au moins trois recettes complètes par cuisine (cahier des charges, catalogue).
 */
const EXTRA_FREE = new Set(['kedjenou', 'poulet-moambe', 'pondu', 'beignets-haricots', 'harira']);

/**
 * Matériel particulier repéré dans les étapes. « gril|four » : l'un ou l'autre suffit.
 * Les ustensiles courants (marmite, poêle, couteau, couscoussier) ne sont pas listés.
 */
const EQUIPMENT: Record<string, string[]> = {
  'capitaine-braise': ['gril|four'],
  'dibi-agneau': ['gril|four'],
  'attieke-poisson-braise': ['gril|four'],
  'quiche-lorraine': ['four'],
  'poulet-roti': ['four'],
  samsa: ['mixeur'],
  gaspacho: ['mixeur'],
  ndole: ['mixeur'],
  gnamakoudji: ['mixeur'],
};

export const DEMO_RECIPES: Recipe[] = defs.map((d) => ({
  id: d.id,
  name: d.name,
  country: d.country,
  cuisine: d.cuisine,
  category: d.category,
  slots: d.slots,
  description: d.desc,
  servings: d.servings ?? 4,
  prepMinutes: d.prep,
  cookMinutes: d.cook,
  difficulty: d.difficulty,
  costLevel: d.cost,
  ingredients: parseIngredients(d.ing),
  steps: d.steps,
  tags: d.tags ?? [],
  free: Boolean(d.free) || EXTRA_FREE.has(d.id),
  equipment: EQUIPMENT[d.id] ?? [],
  authorName: 'Équipe MonMenu',
  editorialStatus: 'demo',
  published: true,
}));
