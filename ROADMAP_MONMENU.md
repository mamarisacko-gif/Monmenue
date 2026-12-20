# Feuille de route MonMenu

Une phase à la fois. Chaque phase se termine par : tests, vérification sur téléphone et ordinateur, liste des fichiers modifiés,
ce qui fonctionne réellement, limites, commit, puis **validation du fondateur** avant la phase suivante.
Aucun paiement réel et aucune publication majeure sans son accord.

## Phase 1 : stabilisation (livrée le 20 décembre 2026, en attente de validation)

- [x] Audit (`AUDIT_MONMENU.md`)
- [x] Responsive vérifié à 320, 360, 390, 412, 768, 1024 et 1440 px
- [x] Adresses propres, anciens liens `#/…` redirigés, futur domaine prêt par configuration
- [x] Pré-rendu des pages publiques, titres et descriptions uniques, canonique, Open Graph, Twitter, image de partage, sitemap, robots, JSON-LD
- [x] Contact réel et configurable, formulaire enregistré en base avec limite d'envoi
- [x] Aucune page blanche (contenu intégré, filet d'erreur, cache hors connexion des pages et photos consultées)
- [x] Navigation du téléphone : Aujourd'hui, Menus, Recettes, Courses, Profil
- [ ] **À fournir par le fondateur :** numéro WhatsApp, e-mail de contact et délai de réponse
- [ ] **À régler dans Supabase :** Site URL et Redirect URLs (voir README)

## Phase 2 : produit principal

- Onboarding : relecture des questions, foyer, goûts et budget sans supposer qui cuisine.
- Moteur de menus : variété sur la semaine, restes, temps disponible, explication quand aucune recette ne convient.
- Catalogue : validation éditoriale des 60 recettes de démonstration, vraies photos, ajout de recettes.
- Fonction frigo, courses (regroupement par rayon, quantités), favoris.
- Comptes : confirmation d'e-mail, synchronisation entre appareils, protection contre les mots de passe divulgués.

## Phase 3 : commercialisation (accord du fondateur obligatoire avant tout paiement réel)

- Guides PDF : fichiers définitifs, extraits.
- Abonnements : prix Europe, fin de l'aperçu « tout débloqué ».
- Paiement : comptes CinetPay et/ou Stripe, tests en bac à sable de bout en bout, puis activation.
- Téléchargement sécurisé après paiement confirmé par le serveur.
- Administration : suivi des paiements et des messages.

## Phase 4 : santé

- Circuit éditorial à quatre yeux (déjà en place) avec un relecteur santé identifié.
- Structure des articles, affichage des sources et de la qualification de l'auteur.
- Premiers contenus validés ; indexation par les moteurs seulement après validation.

## Phase 5 : croissance

- Notifications (push, e-mail, WhatsApp) avec consentement.
- Partage familial.
- Statistiques respectueuses de la vie privée.
- Internationalisation (anglais).
- Partenariats.
