# Audit de MonMenu

- **Date :** 20 décembre 2026.
- **Version auditée :** `main`, commit `616d952`, en ligne sur https://mamarisacko-gif.github.io/Monmenue/.
- **Méthode :**
  - lecture du dépôt ;
  - tests existants (TypeScript, Vitest, SQL/RLS, parcours Playwright) ;
  - passage automatique de chaque écran sur 7 largeurs (320, 360, 390, 412, 768, 1024 et 1440 px), soit 20 écrans et 140 vues ;
  - contrôles axe-core (WCAG 2.1 A et AA), débordements horizontaux, zones tactiles, titres, images et erreurs JavaScript ;
  - conseiller de sécurité Supabase ;
  - audit OWASP (`docs/AUDIT-SECURITE.md`).
- **Skills utilisés :** seo-audit, schema, accessibility-review, owasp-security-audit (audit précédent).

## 1. Architecture

| Élément | Constat |
| --- | --- |
| Framework | React 18 + TypeScript 5, construit avec Vite 5, Tailwind 3. PWA (manifeste + service worker maison). |
| Routage | `HashRouter` (adresses en `#/…`). Toutes les pages partagent une seule URL pour les moteurs de recherche. |
| Données de contenu | 60 recettes, 125 ingrédients, 6 cuisines, 4 guides, 2 articles santé. Source : Supabase en production, fichiers `src/data/*` en démonstration. |
| Données utilisateur | `localStorage` sans compte. Avec un compte : synchronisation Supabase des préférences, favoris, menu en cours, menus enregistrés, liste de courses, prix saisis et préférences de notification. |
| Serveur | Supabase (projet dédié, région UE). 30 tables, toutes avec RLS (51 politiques). 3 Edge Functions : `create-checkout`, `payment-webhook`, `guide-download`. |
| Hébergement | GitHub Pages, publication automatique à chaque mise à jour de `main` (GitHub Actions : tests, construction, mise en ligne). |
| Structure | `src/pages` (21 écrans), `src/components` (coquille, cartes, formulaires), `src/lib` (générateur, courses, unités, droits, paiement), `src/state` (état, synchronisation, dépôt de contenu). |

### Routes

| Route | Écran |
| --- | --- |
| `/` | Accueil |
| `/demarrer` | Onboarding |
| `/connexion`, `/inscription`, `/mot-de-passe` | Comptes |
| `/legal/:page` | Pages légales |
| `/imprimer/menu` | Impression |
| `/admin` | Administration |
| `/paiement/retour` | Retour de paiement |
| `/app` | Aujourd'hui |
| `/app/menus` | Menus |
| `/app/recettes`, `/app/recettes/:id` | Recettes |
| `/app/favoris` | Favoris |
| `/app/frigo` | Avec ce que j'ai |
| `/app/courses` | Courses |
| `/app/sante`, `/app/sante/:id` | Santé |
| `/app/boutique`, `/app/boutique/:id` | Guides |
| `/app/offres` | Offres |
| `/app/compte` | Compte |
| `/app/notifications` | Notifications |
| `/app/plus` | Plus |

## 2. Ce qui fonctionne

Vérifié par les tests automatiques ou par le parcours Playwright, sur téléphone et ordinateur :

- **Menus et recettes :**
  - essai sans compte ;
  - onboarding : pays, langue, personnes, cuisines, budget, temps, préférences, ingrédients à éviter ;
  - menu du jour généré automatiquement ;
  - menus sur 1, 7 ou 30 jours, avec choix des repas ;
  - remplacement d'un plat, verrouillage, régénération des seuls plats non verrouillés, choix manuel d'une recette ;
  - explication affichée quand aucune recette ne respecte les contraintes, au lieu d'en inventer une ;
  - catalogue filtrable avec recherche ;
  - fiche recette avec ajustement des portions, favoris et partage.
- **Avec ce que j'ai :** cases à cocher, classement par ingrédients disponibles, ingrédients manquants.
- **Courses :**
  - générées depuis le menu, quantités adaptées, fusion des ingrédients identiques, conversion des unités compatibles ;
  - classement par rayon, ajout manuel, articles cochés ;
  - prix saisis par l'utilisateur et total ;
  - partage, WhatsApp et impression.
- **Impression et partage :** impression et export PDF du menu (impression du navigateur), partage (WhatsApp ou partage natif du téléphone).
- **Comptes :** inscription, connexion, mot de passe oublié, synchronisation, export des données, suppression du compte. Côté serveur, c'est testé en SQL ; côté navigateur, ce n'est pas encore testé contre le vrai serveur.
- **Santé :** circuit éditorial (brouillon → relecture → approuvé → publié → archivé). Seul un relecteur santé peut approuver, et il ne peut pas approuver son propre texte. Testé en SQL.
- **Administration :**
  - 3 rôles (administrateur, éditeur culinaire, relecteur santé), avec accès vérifié par la RLS ;
  - recettes, ingrédients, guides, offres, promotions, modèles de notification, utilisateurs, commandes ;
  - mode aperçu « tout débloquer ».
- **Paiement (architecture) :**
  - prix lus côté serveur ;
  - webhook Stripe signé et vérification de l'API CinetPay ;
  - idempotence et passage à « payé » atomique ;
  - téléchargement du guide par lien signé de 120 s, accordé seulement après un paiement confirmé par le serveur.
- **PWA et accessibilité :**
  - PWA installable ; pages et fichiers de l'application en cache ;
  - aucune violation axe sur les écrans de l'application ;
  - aucun mouvement de mise en page au chargement (CLS 0,000 mesuré le 18 décembre).

## 3. Ce qui fonctionne partiellement

| Fonction | Limite constatée |
| --- | --- |
| Hors connexion | Les pages et le code sont en cache, mais **pas les photos** : une recette consultée hors connexion s'affiche sans image. La liste de courses reste utilisable (stockage local). |
| Premier chargement en production | Au premier passage, le contenu attend la réponse de Supabase : sur une connexion lente, l'écran reste vide quelques secondes. |
| Avec ce que j'ai | Pas de quantité, ni de date d'expiration, ni de « à consommer en priorité ». Les ingrédients cochés ne sont pas synchronisés entre appareils. |
| Budget | Budget hebdomadaire et total de la liste, mais ni historique, ni coût par personne, ni comparaison prévu / dépensé dans le temps. |
| Onboarding | Pas d'adultes et enfants séparés, de niveau en cuisine, d'équipement, de repas par défaut ni d'allergies distinctes des ingrédients à éviter. Pas de barre de progression ni d'explication pour chaque question. |
| Recettes | Il manque l'histoire du plat, le matériel, la conservation, l'auteur, les dates, la note, la note privée et le signalement. Les allergènes figurent sur les ingrédients mais ne sont pas affichés en synthèse. |
| Partage d'une recette | Le lien partagé est en `#/…`. Sur WhatsApp, Facebook ou LinkedIn, l'aperçu montre seulement « MonMenu », sans image ni description. |
| Comptes | La vérification de l'e-mail dépend du réglage Supabase (URL du site à saisir par le fondateur). Le transfert des données locales vers le compte existe, mais aucun test ne le couvre de bout en bout. |
| Notifications | Notifications dans l'application uniquement, avec consentement. E-mail, WhatsApp et notifications push ne sont pas connectés, et l'interface le dit. |

## 4. Ce qui est simulé ou en démonstration

- **Recettes :** les 60 recettes sont des recettes de démonstration, marquées « démo » tant qu'elles ne sont pas validées éditorialement.
- **Photos :** ce sont des images d'illustration générées, signalées comme telles. Elles représentent le bon plat, mais ce ne sont pas des photos réelles.
- **Articles santé :** les 2 articles sont des brouillons. Aucun n'est publié, et rien ne l'est automatiquement.
- **Guides :** fiches en place, mais aucun fichier PDF n'est déposé. Ils sont donc « en cours de finalisation » et ne peuvent pas être achetés.
- **Paiement :** aucun prestataire n'est configuré, donc aucune clé n'est enregistrée. Le site affiche « paiement pas encore configuré » et aucun débit n'est possible.
- **Mode démonstration local :** sans Supabase, un sélecteur de rôle permet de visiter l'administration. Ce sélecteur n'existe pas en production.

## 5. Ce qui est absent

- **Référencement :**
  - adresses propres (aucune page n'existe pour Google en dehors de l'accueil) ;
  - titres et descriptions propres à chaque page (le même titre apparaît sur les 20 écrans testés) ;
  - URL canonique, `sitemap.xml`, `robots.txt` ;
  - image de partage 1200 × 630 et métadonnées Twitter ;
  - données structurées (Organization, Recipe) ;
  - pages pré-rendues.
- **Contact :** pas d'adresse réelle. Le pied de page affiche « Adresse de contact bientôt disponible », et il n'existe ni formulaire, ni WhatsApp, ni délai de réponse.
- **Navigation mobile :** elle ne correspond pas au cahier des charges (le 5ᵉ onglet est « Santé », alors qu'il doit être « Profil »).
- **Rôles et contrôle d'administration :** pas de super-administrateur ni de rôle « assistance client », pas de journal des actions administratives, pas de signalements.
- **Version pilote :** pas de mode qui débloque Premium pour des testeurs nommés. Le mode « tout débloquer » s'applique à tout le monde.
- **Paiements :** paiement manuel validé par un administrateur, reçu, remboursement, renouvellement et rappel d'expiration.
- **Statistiques :** indicateurs produits (utilisateurs actifs, conversion, recettes consultées…).
- **Hors connexion :** les photos de recettes ne sont pas mises en cache.

## 6. Défauts constatés (mesurés)

### Responsive

| Largeur | Écran | Défaut |
| --- | --- | --- |
| 320 px | Menus | **Bloquant.** Les noms des plats se coupent lettre par lettre (« Nda / mbé »). Les trois boutons d'action prennent la largeur, et la page déborde de 50 px. Le bouton « Faire la liste de courses » n'est plus cliquable à 320 et 360 px. |
| 320 px | Aujourd'hui | Les cartes de raccourci débordent de 16 px. |
| 320 px | Avec ce que j'ai | Les noms d'ingrédients longs (« Aubergine africaine (diakhatou, gnangnan…) ») sortent de l'écran. |
| 320 px | Compte | Le bouton « Effacer les données de cet appareil » ne passe pas à la ligne et fait déborder la page de 33 px. |
| 320–360 px | Impression du menu | Le tableau déborde de 62 px. |
| 768 px | Accueil | L'en-tête déborde de 11 px (« Se connecter » + « Ouvrir mon menu »). |

### Accessibilité

- **Lien du logo :** le lien « Accueil » (pages de connexion, légales et administration) a un nom accessible différent du texte visible (axe : `label-content-name-mismatch`).
- **Zones tactiles :** de nombreuses zones font 40 px au lieu de 44 px (puces, petits boutons, boutons d'action des repas).
- **Ce qui est conforme :** aucune erreur JavaScript sur les 140 vues ; un seul titre principal par page ; textes alternatifs présents ; aucune image cassée.

### Sécurité

Le détail est dans `docs/AUDIT-SECURITE.md`.

- **Corrigé le 19 décembre :** 6 constats OWASP et les droits d'API explicites. Le conseiller Supabase ne signale plus que des fonctions volontairement appelables.
- **À faire :**
  - limitation de fréquence pour tout futur formulaire public ;
  - confirmation d'e-mail et protection contre les mots de passe divulgués (réglages du tableau de bord Supabase) ;
  - vérification du type des fichiers envoyés côté stockage.

### Performance

- **Taille du code :** le fichier JavaScript principal fait 581 Ko (169 Ko compressé), parce que le catalogue complet de démonstration y est inclus. Les écrans secondaires sont déjà chargés à la demande.
- **Photos :** WebP en 640 et 1280 px, chargement différé, dimensions déclarées.

## 7. Risques techniques

1. **Référencement nul** tant que les adresses restent en `#/…`. C'est le premier frein à la découverte du site.
2. **Écran vide au premier chargement** sur un réseau lent en production, car le contenu attend Supabase. Cela contredit l'exigence « aucune page blanche ».
3. **Dépendance à l'adresse GitHub :** chemins et liens écrits pour `/Monmenue/`. Un futur domaine doit pouvoir se brancher par configuration.
4. **Paiement :** les adaptateurs CinetPay et Stripe n'ont jamais été exercés en bac à sable. Ils ne doivent pas être activés sans tests ni l'accord du fondateur.
5. **Contenu santé :** aucun relecteur identifié. Aucun article ne doit être publié avant validation professionnelle.

## 8. Priorités de correction

**Phase 1 (cette livraison) :**

1. Corriger le responsive sur les 7 largeurs : cartes de repas à 320 px, débordements, zones tactiles de 44 px.
2. Passer à des adresses propres, rediriger les anciens liens `#/…` et préparer un futur domaine par configuration.
3. Pré-rendre les pages publiques avec titres, descriptions, URL canonique, Open Graph, Twitter, `sitemap.xml`, `robots.txt`, image de partage 1200 × 630 et données structurées Organization et Recipe.
4. Mettre en place un contact réel et configurable (WhatsApp, e-mail, ville, délai de réponse) et un formulaire enregistré en base, avec limitation de fréquence.
5. Afficher le contenu du catalogue intégré pendant le chargement, pour qu'aucune page ne reste blanche, et mettre en cache les photos consultées.
6. Navigation inférieure du téléphone : Aujourd'hui, Menus, Recettes, Courses, Profil.
7. Accueil : sous-titre et boutons du cahier des charges, titre un peu plus petit sur petit écran.

**Phases 2 à 5 :** voir `ROADMAP_MONMENU.md`.

## 9. Résultat de la phase 1 (20 décembre 2026)

Mesures refaites avec le même script qu'au départ (20 pages × 7 largeurs, axe-core WCAG 2.1 AA), plus la page Contact.

| Constat de départ | Résultat |
|---|---|
| Noms de plats coupés lettre par lettre et débordement de 50 px à 320 px (Menus) | Corrigé : sous 400 px, les boutons d'action passent sous le nom du plat |
| « Faire la liste de courses » inaccessible à 320 et 360 px | Corrigé, vérifié à 320, 360 et 390 px |
| Débordements (raccourcis à 320 px, frigo, compte, tableau imprimable, en-tête de l'accueil à 768 px) | Corrigés ; aucune page ne défile plus horizontalement, à aucune des 7 largeurs |
| axe `label-content-name-mismatch` (lien du logo) | Corrigé ; plus aucune violation axe hormis la zone défilante du tableau imprimable, corrigée ensuite |
| Zones tactiles de 40 px | Portées à 44 px (puces, petits boutons, actions des repas, liens). Les interrupteurs restent dessinés à 32 px mais leur zone tactile fait 44 px |
| Même titre sur les 20 pages | Titre et description propres à chaque page ; pages personnelles en `noindex` |
| Adresses en `#/…` | Adresses propres ; anciens liens redirigés (vérifié) |
| Aucune page lisible sans JavaScript | 72 pages publiques pré-rendues : accueil, catalogue, 60 recettes (JSON-LD Recipe), guides, offres, contact, pages légales |
| Pas de sitemap, d'Open Graph ni d'image de partage | `sitemap.xml`, `robots.txt`, Open Graph, Twitter, image 1200 × 630 |
| « Adresse de contact bientôt disponible » | Supprimé ; page Contact, coordonnées réglables dans l'administration, formulaire enregistré en base |
| Page blanche possible au premier chargement et hors connexion | Contenu intégré affiché immédiatement ; filet d'erreur ; pages et photos consultées gardées hors connexion |
| Fichier JavaScript principal de 581 Ko | 185 Ko (56 Ko compressé) : React et Supabase sont dans des fichiers séparés, gardés en cache d'une version à l'autre. Le total téléchargé au premier passage est inchangé |

Correction de l'audit initial : le poids du fichier principal venait surtout des bibliothèques, pas du catalogue (environ 55 Ko de texte source).

### Limites qui restent

- Les recettes Premium sont incluses dans le code de l'application (catalogue intégré de démonstration) : quelqu'un de technique peut les lire. À traiter en phase 3, avant la vente d'abonnements.
- GitHub Pages renvoie le statut HTTP 404 pour les pages personnelles (servies par `404.html`) ; elles fonctionnent mais ne sont pas indexées, ce qui est voulu. Le comportement exact de GitHub Pages sur les adresses sans barre finale n'a pas pu être vérifié depuis cet environnement (accès à github.io bloqué) : à contrôler après publication.
- `robots.txt` n'est lu par les moteurs qu'à la racine d'un domaine : il ne servira qu'avec un domaine à vous.
- Le pré-rendu utilise le catalogue intégré si Supabase ne répond pas pendant la construction.
- Rien n'a été vérifié sur un vrai téléphone : seulement dans Chromium, en émulation tactile.
