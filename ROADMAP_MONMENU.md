# Feuille de route MonMenu

Une phase à la fois. Chaque phase se termine par : tests, vérification sur téléphone et ordinateur, liste des fichiers modifiés,
ce qui fonctionne réellement, limites, commit, puis **validation du fondateur** avant la phase suivante.
Aucun paiement réel et aucune publication majeure sans son accord.

## Phase 1 : stabilisation (livrée et fusionnée le 20 décembre 2026)

- [x] Audit (`AUDIT_MONMENU.md`)
- [x] Responsive vérifié à 320, 360, 390, 412, 768, 1024 et 1440 px
- [x] Adresses propres, anciens liens `#/…` redirigés, futur domaine prêt par configuration
- [x] Pré-rendu des pages publiques, titres et descriptions uniques, canonique, Open Graph, Twitter, image de partage, sitemap, robots, JSON-LD
- [x] Contact réel et configurable, formulaire enregistré en base avec limite d'envoi
- [x] Aucune page blanche (contenu intégré, filet d'erreur, cache hors connexion des pages et photos consultées)
- [x] Navigation du téléphone : Aujourd'hui, Menus, Recettes, Courses, Profil
- [ ] **À fournir par le fondateur :** numéro WhatsApp, e-mail de contact et délai de réponse
- [ ] **À régler dans Supabase :** Site URL et Redirect URLs (voir README)

## Phase 2 : produit principal (livrée le 20 décembre 2026, en attente de validation)

- [x] Onboarding en 5 étapes : barre de progression, « Pourquoi cette question ? », « Passer cette question », essai sans compte.
  Pays, langue, devise, foyer (adultes et enfants facultatifs), repas à prévoir, durée du menu, cuisines, temps, niveau,
  matériel, budget facultatif, 14 allergènes déclaratifs (avec avertissement emballages et contaminations croisées), régimes, ingrédients à éviter.
- [x] Moteur de menus déterministe : allergies, matériel, niveau, plats des 7 derniers jours, produits du frigo et à consommer vite.
  Quand rien ne convient : explication et bouton pour assouplir un filtre (jamais les allergies), aucune recette inventée.
- [x] Actions sur un repas : remplacer, garder, déplacer (échange), copier vers un autre jour, retirer, choisir une recette ;
  nombre de personnes par menu, réutiliser un ancien menu sur une nouvelle période.
- [x] Catalogue façon tableau d'inspiration : mosaïque de photos, tuiles « Explorer » par pays et ingrédient, suggestions pendant la saisie,
  filtres région, ingrédient principal, occasion, budget, gratuit/Premium, « Voir plus ». Au moins 3 recettes gratuites complètes par cuisine.
- [x] Fiche recette : plats similaires, matériel, conservation et réchauffage (conseil général signalé comme tel), auteur, date, statut,
  alerte allergie déclarée et traces, note privée 1 à 5 et commentaire, « Signaler une erreur », ingrédients vers les courses.
- [x] « Avec ce que j'ai » : quantité et date facultatives, « toujours là », à consommer en priorité, réalisables / il manque 1 ou 2 / autres, % disponible.
- [x] Courses : 10 rayons, « déjà dans votre frigo » à retirer, prix payé par article, prévu / estimé / payé.
- [x] Comptes : renvoi du lien de confirmation, proposition (jamais automatique) de garder les données de l'appareil à la première connexion,
  export incluant frigo et notes.
- [ ] **À rédiger par l'équipe éditoriale :** histoire de chaque plat, conseils de conservation spécifiques, validation des 60 recettes.
- [ ] **Migration base de données `phase2`** : à appliquer au moment de la fusion (elle change les rayons ; l'ancienne version du site ne les accepterait plus).
- [ ] Données de saison : absentes, donc non utilisées par le moteur.
- [ ] Protection contre les mots de passe divulgués : réglage Supabase (offre payante).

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
