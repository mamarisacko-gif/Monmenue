# Sécurité de MonMenu

## Signaler une faille

Écrivez à l'équipe depuis la page **Contact** du site (`/contact`) en choisissant le sujet « Autre demande »,
sans publier les détails ailleurs. Nous accusons réception et vous tenons informé de la correction.

## Règles du projet

- **Aucun secret dans le dépôt ni dans le site.** Seules les valeurs publiques (`VITE_…` : adresse Supabase, clé *publishable*)
  sont dans le code. La clé `service_role` et les clés de paiement vivent uniquement dans les secrets des Edge Functions.
- **Sécurité appliquée par la base de données** : RLS sur toutes les tables, rôles dans une table séparée, droits d'API explicites.
  Les permissions affichées dans l'interface ne protègent rien à elles seules.
- **Paiement** : prix relu côté serveur, commande payée seulement après vérification auprès du prestataire, PDF dans un stockage
  privé avec lien signé de courte durée. Aucun paiement simulé. Aucun paiement réel sans accord du fondateur.
- **Formulaire de contact** : écriture seule pour le public, lecture réservée à l'administrateur, longueurs bornées,
  limite de 3 messages par heure et par adresse de réponse et de 30 messages en 10 minutes au total, piège à robots.
- **Données de santé** : aucune collecte (ni diagnostic, ni glycémie, ni tension).

## Vérifications

- `npm run test:sql` : tests RLS (dont le formulaire de contact) sur un PostgreSQL jetable.
- `npm test`, `npm run test:e2e` : tests unitaires et parcours de bout en bout.
- Audit OWASP Top 10:2025 détaillé : `docs/AUDIT-SECURITE.md`.

## À faire avant d'encaisser de l'argent réel

Voir la dernière section de `docs/AUDIT-SECURITE.md` (bac à sable des prestataires, confirmation d'e-mail,
protection contre les mots de passe divulgués).
