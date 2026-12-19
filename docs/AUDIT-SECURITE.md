# Audit de sécurité MonMenu : OWASP Top 10:2025

- **Date :** 19 décembre 2026
- **Méthode :** revue statique du code (skill owasp-security-audit). Aucun test d'intrusion n'a été fait sur un service en ligne.
- **Périmètre :**
  - migrations Supabase et politiques RLS ;
  - stockage ;
  - Edge Functions `create-checkout`, `payment-webhook` et `guide-download`, ainsi que `_shared/` ;
  - recherche de secrets dans le frontend React.
- **Contextes d'exécution :**
  - les fichiers `supabase/functions/**` s'exécutent sur le serveur (Deno, Supabase Edge) ;
  - les fichiers `supabase/migrations/**` s'exécutent dans la base PostgreSQL ;
  - les fichiers `src/**` s'exécutent dans le navigateur.

## Résumé

Les contrôles principaux sont en place :

- le prix est lu en base et jamais transmis par le client ;
- la signature Stripe est vérifiée sur le corps brut, avec une fenêtre anti-rejeu de 300 s ;
- l'état CinetPay est confirmé par l'API `payment/check` ;
- montant et devise sont comparés à la commande ;
- le webhook est idempotent ;
- les rôles sont stockés dans une table séparée ;
- la RLS est activée sur les 30 tables ;
- les guides sont dans un bucket privé, avec URL signée de 120 s après paiement confirmé.

L'audit a relevé 6 constats. Tous ont été corrigés dans le code, sauf celui de catégorie A02 qui dépend du domaine de production.

| Sévérité | Nombre |
| --- | --- |
| Moyenne | 1 |
| Faible | 4 |
| Information | 1 |

Confiance : élevée pour 5 constats, moyenne pour 1.

## Constats

### OWASP-A06-001 : double abonnement en cas de notifications simultanées (corrigé)

- **CWE :** [CWE-362](https://cwe.mitre.org/data/definitions/362.html)
- **Catégorie :** [A06:2025 Insecure Design](https://owasp.org/Top10/2025/)
- **Sévérité :** moyenne. Un seul paiement pouvait prolonger un abonnement de 60 jours au lieu de 30.
- **Confiance :** élevée.
- **Emplacement :** `supabase/functions/payment-webhook/index.ts`. L'ancien code lisait la commande (`select`), vérifiait `status !== 'paid'`, puis faisait `update` et `insert subscriptions` sans condition.
- **Chemin d'attaque :** Stripe envoie deux événements distincts pour le même paiement, `checkout.session.completed` puis `checkout.session.async_payment_succeeded`. Chacun a son propre `event.id` et passe donc le contrôle d'idempotence. S'ils arrivent en même temps, les deux lisent `pending` et créent chacun un abonnement.
- **Correctif :**
  - le passage à « paid » est maintenant atomique (`update ... where status <> 'paid' returning id`) ;
  - un index unique `subscriptions(order_id)` a été ajouté (migration `20261219000001_hardening.sql`) ;
  - un test SQL vérifie qu'un second abonnement pour la même commande est refusé.

### OWASP-A08-001 : colonnes du profil modifiables librement (corrigé)

- **CWE :** [CWE-915](https://cwe.mitre.org/data/definitions/915.html)
- **Catégorie :** A08:2025 Software or Data Integrity Failures
- **Sévérité :** faible. Un utilisateur pouvait modifier l'adresse e-mail de son profil. Cette adresse est recopiée dans ses commandes (`user_email`), envoyée au prestataire de paiement et affichée dans l'administration. Il pouvait aussi réécrire ses dates d'acceptation des conditions.
- **Confiance :** élevée.
- **Emplacement :** politique `profiles_update` (`using (id = auth.uid())`), qui autorise toutes les colonnes de la ligne de l'utilisateur.
- **Correctif :** droits limités par colonne. `revoke update on profiles`, puis `grant update (display_name, country, language, marketing_consent, updated_at)`. Le frontend n'écrit que `country`, `language` et `updated_at`. Un test SQL vérifie que la modification de l'e-mail est refusée.

### OWASP-A10-001 : erreur de base de données traitée comme un doublon (corrigé)

- **CWE :** [CWE-755](https://cwe.mitre.org/data/definitions/755.html)
- **Catégorie :** A10:2025 Mishandling of Exceptional Conditions
- **Sévérité :** faible. Un client pouvait payer sans recevoir son guide ou son abonnement, sans relance possible.
- **Confiance :** élevée.
- **Emplacement :** `payment-webhook`. Toute erreur à l'insertion dans `payment_events` répondait « Déjà traité » (200). Toute erreur après cette insertion empêchait le retraitement de la notification.
- **Correctif :**
  - seul le code `23505` (doublon) répond 200 ;
  - les autres erreurs répondent 500, pour que le prestataire renvoie la notification ;
  - si le traitement échoue, la trace de l'événement est supprimée.

### OWASP-A10-002 : inscription bloquée par des métadonnées mal formées (corrigé)

- **CWE :** [CWE-754](https://cwe.mitre.org/data/definitions/754.html)
- **Catégorie :** A10:2025
- **Sévérité :** faible. L'impact se limite à l'échec de sa propre inscription.
- **Confiance :** élevée.
- **Emplacement :** trigger `handle_new_user`. Le cast `::boolean` sur une valeur comme « oui », ou un pays en minuscules, faisait échouer la création du compte.
- **Correctif :** lecture tolérante des métadonnées. Le pays est normalisé et vaut `ML` par défaut.

### OWASP-A03-001 : version de dépendance non figée dans les Edge Functions (corrigé)

- **CWE :** [CWE-1104](https://cwe.mitre.org/data/definitions/1104.html)
- **Catégorie :** A03:2025 Software Supply Chain Failures
- **Sévérité :** faible.
- **Confiance :** moyenne. Le comportement exact dépend de l'outil de déploiement.
- **Emplacement :** `_shared/http.ts`, qui importait `npm:@supabase/supabase-js@2` (n'importe quelle version 2.x au moment du déploiement).
- **Correctif :** la version est figée à `2.120.1`, la même que le frontend.

### OWASP-A02-001 : CORS ouvert si `ALLOWED_ORIGINS` n'est pas défini (information)

- **CWE :** [CWE-942](https://cwe.mitre.org/data/definitions/942.html)
- **Catégorie :** A02:2025 Security Misconfiguration
- **Sévérité :** information. Les fonctions s'authentifient par jeton `Authorization: Bearer` et non par cookie : un site tiers ne peut donc rien lire au nom d'un utilisateur.
- **Confiance :** élevée.
- **Action :** définir le secret `ALLOWED_ORIGINS` avec le domaine de production dès que l'hébergement est choisi.

## Mise en place sur le projet Supabase de production (19 décembre 2026)

Le projet a été créé sur un compte Supabase dédié, région eu-west-1. Migrations appliquées dans l'ordre :

1. `schema` ;
2. `hardening` ;
3. `advisors` ;
4. `grants`.

Les données de départ (seed) ont ensuite été chargées : 60 recettes, 3 offres et 4 guides. Les 2 articles santé restent en brouillon et ne sont donc pas publiés.

**Droits d'accès explicites (migration `grants`).** Les nouveaux projets Supabase n'accordent plus de droits de lecture ou d'écriture par défaut aux rôles de l'API. Même le rôle serveur ne pouvait pas lire les tables. Les droits sont maintenant donnés table par table :

- un visiteur ne lit que le contenu public ;
- les commandes, paiements et abonnements ne sont modifiables que par le serveur ;
- l'utilisateur ne modifie que certaines colonnes de son profil.

Les droits TRUNCATE et TRIGGER des rôles publics ont été retirés.

**Conseiller de sécurité Supabase.** Deux points ont été corrigés : le chemin de recherche des fonctions de trigger, et l'exécution directe de `handle_new_user` via l'API. Les avertissements restants sur les fonctions SECURITY DEFINER sont volontaires :

- les politiques RLS appellent `has_role`, `is_staff`, `can_edit_*`, `is_family_member` et `can_access_recipe` avec le rôle de l'utilisateur ; ces fonctions ne renseignent que sur l'utilisateur qui appelle ;
- les fonctions d'administration vérifient le rôle en interne ;
- l'export et la suppression de compte n'agissent que sur l'utilisateur connecté.

## Couverture

| Catégorie | État |
| --- | --- |
| A01 Contrôle d'accès | Évalué : RLS de toutes les tables, fonctions `security definer`, stockage, fonctions Edge |
| A02 Configuration | Partiel : la configuration déployée (en-têtes de l'hébergeur, Auth) n'était pas encore disponible |
| A03 Chaîne d'approvisionnement | Partiel : aucune base de CVE consultée |
| A04 Cryptographie | Évalué : HMAC-SHA256 Stripe, comparaison en temps constant |
| A05 Injection | Évalué : requêtes paramétrées via supabase-js, aucun SQL dynamique dans les fonctions |
| A06 Conception | Évalué |
| A07 Authentification | Évalué : jeton vérifié par `auth.getUser` côté serveur, PKCE côté navigateur |
| A08 Intégrité | Évalué |
| A09 Journalisation | Partiel : les événements de paiement sont journalisés ; aucune alerte n'est configurée |
| A10 Conditions exceptionnelles | Évalué |

## Limites et vérifications à faire avant d'encaisser de l'argent réel

1. **Prestataires de paiement :** tester CinetPay et Stripe en mode bac à sable de bout en bout. Les adaptateurs suivent la documentation publique, mais n'ont jamais été appelés sur un vrai compte.
2. **Choix de la devise :** le pays du profil, choisi par l'utilisateur, détermine la devise (FCFA ou euro). C'est un choix commercial ; aucun taux de conversion n'est appliqué.
3. **Code promotionnel à 100 % :** il donne un montant nul, que les prestataires refuseront. Mieux vaut l'interdire dans l'administration si ce cas ne doit pas exister.
4. **Supabase Auth :** activer la confirmation d'e-mail et la protection contre les mots de passe divulgués dans le tableau de bord.
