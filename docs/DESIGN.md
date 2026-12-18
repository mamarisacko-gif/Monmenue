# MonMenu — plan de design (refonte)

Skills appliqués : frontend-design (plan → revue → construction → critique), emil-design-eng et apple-design (mouvement, retours tactiles), choreograph (un seul moment orchestré), mobile-native (comportement d'app installée), image (photos réalistes, WebP), ux-copy (textes), accessibility-review (WCAG 2.1 AA), break-ui (données extrêmes), fix-layout-shift (aucun saut de mise en page).

## Sujet, public, rôle

- **Sujet** : la cuisine de tous les jours, en Afrique de l'Ouest, en Afrique centrale, au Maghreb et en Europe.
- **Public** : la personne qui nourrit le foyer, sur téléphone, souvent avec une connexion lente.
- **Rôle premier** : répondre en un coup d'œil à « qu'est-ce qu'on mange aujourd'hui ? ».

## Couleurs (imposées par le cahier des charges, précisées pour le contraste)

| Nom | Hex | Rôle |
| --- | --- | --- |
| Olive | `#526B45` | Grandes surfaces pleines (bandeau d'accueil, navigation active, bouton principal). Blanc dessus : 5,9:1 |
| Olive profond | `#2F3D28` | Titres, pied de page, fond de la barre latérale. Crème dessus : 10,8:1 |
| Crème | `#FAF7EF` | Fond général |
| Sable | `#F1EADB` | Surfaces en retrait (champs, zones secondaires) |
| Terracotta | `#CF7849` | Accent unique : action « Composer mon menu », marque « Premium ». Texte encre dessus (4,9:1), jamais blanc (3,3:1) |
| Terracotta texte | `#9E4B22` | Terracotta lisible sur crème (5,6:1) |
| Encre | `#22261F` | Texte courant (14,4:1 sur crème) |

## Typographie

Plus Jakarta Sans uniquement (imposée).

- **Affichage** : graisse 800, interlettrage −0,035 em, interlignage 1,02, de 2,6 à 5,2 rem.
- **Titres** : graisse 700, interlettrage −0,02 em.
- **Texte** : graisse 400, 16 px, interlignage 1,55.
- **Petits textes** : 13 px, interlettrage +0,01 em.
- **Chiffres** (quantités, prix, durées) : en `tabular-nums`.
- **À éviter** : capitales espacées en sur-titre, mot coloré dans un titre, flèches « → » dans les boutons.

## Mise en page

```
Accueil (ordinateur)
┌─────────────────────────────────────────────────────────────┐
│ logo                                  Se connecter  [Commencer] │
├───────────────────────────┬─────────────────────────────────┤
│ Ne vous demandez plus     │                                 │
│ ce que vous allez         │      GRANDE PHOTO DE TABLE      │
│ cuisiner aujourd'hui.     │      (pleine hauteur, bord à    │
│ texte court               │       bord à droite)            │
│ [Composer mon menu] Recettes                                │
├───────────────────────────┴─────────────────────────────────┤
│ Le menu d'une journée : 3 vraies photos (matin / midi / soir)│
│ Comment ça marche : 3 étapes (séquence réelle → numérotée)   │
│ Bandeau olive : 6 cuisines en photos, nombre réel de recettes│
│ Courses / frigo : fragments d'interface réels                │
│ Santé (note honnête) · Offres · pied de page olive profond   │
└─────────────────────────────────────────────────────────────┘

Tableau de bord (téléphone)
┌──────────────────────┐
│ Jeudi 18 décembre    │
│ ┌──────────────────┐ │
│ │ PHOTO DÉJEUNER   │ │  ← élément principal, le plus grand
│ │ Thiéboudienne    │ │
│ └──────────────────┘ │
│ ┌────────┐┌────────┐ │
│ │ matin  ││ soir   │ │
│ └────────┘└────────┘ │
│ Courses · Frigo      │
└──────────────────────┘
```

Alignement à gauche partout. Rien n'est centré, sauf les états vides.

## Principes

1. **Une seule audace : la photo.** Les plats occupent la place. Tout le reste reste calme.
2. **Hiérarchie par la couleur des surfaces, pas par l'ombre.** Crème, sable et blanc séparent les zones. Seuls les éléments flottants (feuilles, barre d'onglets, notifications) portent une ombre.
3. **Des arrondis qui suivent la hiérarchie.** Photos 28 px, panneaux 20 px, champs 14 px, boutons et pastilles en pilule.
4. **Un seul moment orchestré.** L'apparition du menu du jour : déjeuner en tête, puis matin et soir. Une fois par session, jamais en mouvement réduit. Le reste ne bouge qu'en réponse à un geste.
5. **Honnêteté visible.** Photos d'illustration générées, recettes de démonstration et intégrations non connectées sont signalées comme telles.

## Revue du plan face au brief

- **Le crème + terracotta est un réflexe connu des designs générés.** Le brief l'impose, donc on le garde. Pour s'en distinguer :
  - l'olive domine en grandes surfaces pleines ;
  - la terracotta n'apparaît qu'à un ou deux endroits par écran ;
  - pas de titre à empattement.
- **L'ancienne version enchaînait des cartes blanches toutes identiques** (même ombre, même arrondi). Elles sont remplacées par des surfaces de couleur et des photos de tailles différentes.
- **Les sur-titres en capitales sont supprimés.** Les numéros ne restent que pour les vraies étapes.

## Vérifications après refonte (18 décembre 2026)

- **Critique (design-critique)** : sur téléphone, l’accueil n’affichait aucune photo dans le premier écran. La photo passe désormais au-dessus du titre (`order-first`). Sur ordinateur, les cartes du petit-déjeuner et du dîner flottaient : elles occupent maintenant toute la hauteur de la carte du déjeuner (`MealCard` `stretch`). Dans la vue semaine, les noms de plats coupés passent sur deux lignes.
- **Accessibilité (accessibility-review, axe-core WCAG 2.1 AA)** : aucune violation sur 11 pages, mobile (Pixel 7) et ordinateur (1440 px). Corrigé : nom du lien logo, contraste de la barre du bas au-dessus de fonds sombres (matériau à 90 % d’opacité), cibles des liens du pied de page et des interrupteurs portées à 44 px.
- **Données extrêmes (break-ui)** : noms de 80 caractères injectés dans les cartes, aucun débordement horizontal.
- **Décalages (fix-layout-shift)** : réseau lent simulé (1,6 Mb/s, 150 ms, cache désactivé), 390 et 1440 px : CLS = 0,000 sur l’accueil, le tableau de bord, le catalogue, une fiche recette, la semaine et la santé.
- **Photos** : 61 images d’illustration générées (60 recettes + table d’accueil), WebP 640 et 1280 px, 66 à 155 Ko en 1280 px. `node scripts/photos.mjs` régénère `src/data/photos.ts` à partir des fichiers présents.
- **À vérifier sur un vrai téléphone** (non reproductible en émulation) : survol qui reste collé, zones sûres (encoche, barre d’accueil), clavier qui réduit la page, sensation d’appui, mode PWA installé.
