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

## Phase 2 : produit principal (livrée et fusionnée le 20 décembre 2026)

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
- [x] Migration base de données `phase2` appliquée au moment de la fusion.
- [ ] Données de saison : absentes, donc non utilisées par le moteur.
- [ ] Protection contre les mots de passe divulgués : réglage Supabase (offre payante).

## Phase 3 : commercialisation (code livré le 21 décembre 2026, en attente de validation ; aucun paiement réel activé)

Fait :
- [x] Fiches guides commerciales : couverture, bénéfice principal, contenu détaillé, nombre de pages (vide tant que le PDF n'existe pas),
  public visé, aperçu gratuit, prix, FAQ, bouton d'achat, assistance. Textes modifiables dans Administration → Guides PDF.
- [x] Choix du moyen de paiement à l'achat : prestataires configurés (badge « Mode test : aucun argent réel » en bac à sable),
  paiement manuel (Mobile Money vers le compte de l'entreprise, référence de commande, validation par un administrateur), code promo.
- [x] Une seule fonction SQL fait passer une commande à « payée » (`fulfill_order`) : verrou de ligne, contrôle montant et devise,
  idempotence, numéro de reçu, double achat d'un guide signalé pour remboursement, abonnement de 30 jours cumulable.
- [x] Webhooks : signature Stripe (fenêtre de 5 minutes, rotation de secret), contrôle CinetPay par son API ; journal des événements reçus.
- [x] « Abonnement et achats » : historique, statuts clairs, reçu imprimable, téléchargement du PDF, rappel 5 jours avant la fin.
  Pas de prélèvement automatique : le client ajoute 30 jours quand il le souhaite.
- [x] Remboursements et annulations enregistrés (le remboursement lui-même se fait chez le prestataire) ; l'accès acheté est retiré.
- [x] Version pilote : interrupteur « Premium débloqué pour tous », ou accès testeur nominatif de 1 à 90 jours.
- [x] Rôles : super-administrateur, administrateur, éditeur culinaire, relecteur santé, assistance client (lecture des commandes,
  réponse aux messages). Seul un super-administrateur nomme un administrateur ; le dernier super-administrateur ne peut être retiré.
- [x] Journal des actions d'administration (rôles, tarifs, guides, promotions, réglages, abonnements, paiements), non modifiable.
- [x] Statistiques : guides vendus, abonnements payés, testeurs, conversion gratuit → payant, non-renouvellements, remboursements,
  encaissements par devise, commandes à traiter, demandes d'assistance ouvertes.
- [x] Tests : 15 tests des prestataires (signatures, rejeu, notifications), tests SQL (montant faux, paiement en double, rôles,
  utilisateur non autorisé, assistance en lecture seule, journal), parcours mobile et ordinateur.

À faire avec le fondateur :
- [ ] Valider et appliquer les migrations `phase3_roles` et `phase3`, déployer les 4 Edge Functions (dont `payment-options`).
- [ ] Créer son compte, puis lui donner le rôle super-administrateur.
- [ ] Confirmer les prix FCFA, fixer les prix en euros (aucun prix n'est inventé ni converti).
- [ ] Comptes CinetPay et/ou Stripe, clés **de test** saisies dans les secrets Supabase, essai complet en bac à sable, puis activation.
- [ ] Paiement manuel : numéro de réception et consignes ; identité du vendeur pour les reçus.
- [ ] PDF définitifs des guides. Le catalogue actuel ne suffit pas pour 30 jours européens (22 recettes européennes)
  et aucune des 60 recettes n'est encore validée : pas de PDF brouillon produit.
- [ ] CinetPay : vérification HMAC de l'en-tête `x-token` en plus du contrôle par API (format à confirmer avec leur documentation).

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
