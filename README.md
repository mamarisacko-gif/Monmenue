# MonMenu

> Ne vous demandez plus ce que vous allez cuisiner aujourd’hui.

Application web progressive (PWA) de planification des repas pour l’Afrique et l’Europe : menus de 1, 7 ou 30 jours,
catalogue de recettes, liste de courses intelligente, assistant « Que puis-je préparer avec ce que j’ai ? »,
espace santé éducatif à validation éditoriale, boutique de guides PDF, abonnements et administration.

Stack : React 18, TypeScript, Tailwind CSS, Vite, Supabase (base de données, authentification, stockage, Edge Functions).

---

## Démarrage rapide

```bash
npm install
npm run dev          # http://localhost:5173
```

Sans configuration, l’application tourne en **mode démonstration local** : tout fonctionne (onboarding, menus,
courses, favoris, administration en rôle simulé), les données restent dans le navigateur, et aucun paiement n’est possible.

| Commande | Rôle |
|---|---|
| `npm run build` | Vérification TypeScript + build de production dans `dist/` |
| `npm test` | Tests unitaires (générateur, quantités, fusion des unités, budget, permissions) |
| `npm run test:sql` | Migration + règles RLS testées sur un PostgreSQL 16 jetable |
| `npm run test:e2e` | Parcours complets dans Chromium, sur mobile (iPhone 13 / Pixel 7) et ordinateur |
| `npm run seed:generate` | Régénère `supabase/seed.sql` à partir des données de `src/data/` |

## Mise en production

### 1. Supabase

1. Créez un projet Supabase.
2. Appliquez la migration puis les données initiales :
   ```bash
   supabase link --project-ref <votre-projet>
   supabase db push                      # supabase/migrations/
   psql "$DATABASE_URL" -f supabase/seed.sql
   ```
3. Donnez le rôle super-administrateur au premier compte (après son inscription) :
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'super_admin' from auth.users where email = '<adresse du fondateur>';
   ```
   Les autres rôles (administrateur, éditeur culinaire, relecteur santé, assistance client) se donnent ensuite dans Administration → Utilisateurs.
4. Dans Authentication → URL Configuration : *Site URL* = `https://mamarisacko-gif.github.io/Monmenue/` et, dans *Redirect URLs*, `https://mamarisacko-gif.github.io/Monmenue/**` (confirmation d’inscription et réinitialisation du mot de passe). Remplacez par votre domaine le jour venu.

### 2. Variables du frontend (`.env.local`, voir `.env.example`)

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | URL du projet |
| `VITE_SUPABASE_ANON_KEY` | Clé publique *anon* (jamais la clé `service_role`) |
| `VITE_BASE_PATH` | Chemin de publication : `/Monmenue/` sur GitHub Pages, `/` sur un domaine à vous |
| `VITE_SITE_URL` | Adresse publique, sans barre finale (adresses canoniques, sitemap, Open Graph) |
| `VITE_SUPPORT_EMAIL`, `VITE_CONTACT_WHATSAPP`, `VITE_CONTACT_CITY`, `VITE_CONTACT_COUNTRY`, `VITE_CONTACT_RESPONSE_TIME` | Coordonnées affichées par défaut ; Administration → Contact et messages les remplace sans reconstruire le site. Un canal vide n’est pas affiché. |

### 3. Edge Functions et paiement

```bash
supabase functions deploy create-checkout
supabase functions deploy payment-webhook --no-verify-jwt
supabase functions deploy guide-download
supabase functions deploy payment-options
supabase secrets set PUBLIC_SITE_URL=https://votre-domaine ALLOWED_ORIGINS=https://votre-domaine PAYMENT_PROVIDERS=cinetpay,stripe
# CinetPay (FCFA, Mobile Money) — CINETPAY_MODE=test tant que l'essai en bac à sable n'est pas validé
supabase secrets set CINETPAY_API_KEY=... CINETPAY_SITE_ID=... CINETPAY_MODE=test
# Stripe (euro, carte) — une clé sk_test_ affiche « Mode test » aux clients
supabase secrets set STRIPE_SECRET_KEY=... STRIPE_WEBHOOK_SECRET=...
```

Les clés se saisissent uniquement dans les secrets Supabase (tableau de bord ou commande ci-dessus), jamais dans le site, le dépôt ou une conversation.
Administration → Paiements affiche pour chaque prestataire « Non configuré », « Mode test » ou « Paiements réels ».

**Paiement manuel** (par exemple Orange Money vers le compte de l'entreprise) : à activer dans Administration → Paiements, avec les consignes
affichées au client. Le client indique la référence de sa transaction ; un administrateur valide la commande après avoir vu l'argent arriver
(note obligatoire, action journalisée).

URL de notification à déclarer chez le prestataire : `https://<projet>.supabase.co/functions/v1/payment-webhook?provider=cinetpay`
(ou `provider=stripe`, événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`checkout.session.async_payment_failed` et `checkout.session.expired`).

Garanties :
- le prix est relu **côté serveur** (table `plan_offers` / `guides`, codes promo) : le navigateur n’envoie jamais de montant ;
- une commande ne passe à « payée » qu’après vérification auprès du prestataire (API de contrôle CinetPay, signature HMAC Stripe) ou validation manuelle par un administrateur, toujours par la fonction SQL `fulfill_order` : contrôle du montant et de la devise, idempotence, reçu numéroté, second paiement d’un même guide signalé pour remboursement ;
- le PDF d’un guide est dans un bucket **privé** ; `guide-download` émet un lien signé de 2 minutes uniquement si une commande payée existe (ou si le guide est inclus dans l’abonnement Famille actif) ;
- sans prestataire configuré, `create-checkout` répond « paiement non configuré » : **aucun paiement n’est simulé**.

Testez d’abord en mode bac à sable chez chaque prestataire (achat, paiement refusé, paiement en double, remboursement).
Avant l’ouverture commerciale, désactivez « Version pilote » dans Administration → Abonnements.

### 4. Hébergement

`npm run build` produit un site statique (`dist/`) avec des adresses propres (`/app/recettes/mafe`, sans `#`) :

1. `vite build` construit l’application ;
2. `scripts/prerender.mjs` ouvre chaque page publique dans Chromium (accueil, catalogue, chaque recette, guides, offres, contact, pages légales)
   et enregistre son HTML final, avec titre, description, adresse canonique, Open Graph et données structurées ;
   il écrit aussi `sitemap.xml`, `robots.txt` et `404.html` (copie de l’application, servie pour les pages personnelles).

Le pré-rendu demande Playwright (`npx playwright install chromium`) ; `npm run build:app` construit sans pré-rendu.
Les anciens liens en `#/…` sont redirigés automatiquement. Le service worker (`public/sw.js`) n’est actif qu’en HTTPS.

**Passer à un domaine à vous** (par exemple `monmenu.ml`) : définir `VITE_BASE_PATH=/` et `VITE_SITE_URL=https://monmenu.ml`
dans le workflow, configurer le domaine dans GitHub Pages, puis mettre à jour *Site URL* et *Redirect URLs* dans Supabase
et `PUBLIC_SITE_URL` / `ALLOWED_ORIGINS` des Edge Functions. Aucun autre changement de code.

## Ce qui reste à configurer ou à produire

| Élément | État |
|---|---|
| Base de données, comptes, synchronisation | Prêts — nécessitent un projet Supabase |
| Paiements CinetPay / Stripe | Code prêt — nécessitent les comptes marchands et les clés |
| Notifications push, e-mail, WhatsApp | **Non connectées.** Préférences, consentement et modèles prêts ; seules les notifications dans l’application fonctionnent |
| Photos des plats | Illustrations générées en attendant ; dépôt de vraies photos dans Administration → Recettes |
| PDF des guides | À déposer dans Administration → Guides ; un guide sans fichier n’est pas vendu |
| Recettes | 60 recettes **de démonstration**, signalées comme telles jusqu’à validation éditoriale |
| Contenus santé | 2 brouillons ; rien n’est public avant relecture et approbation par un relecteur santé distinct de l’auteur |
| Prix de l’offre Europe | Non définis (affichés « bientôt disponible ») — à saisir dans Administration → Abonnements |
| Pages légales | Projets à faire valider par un juriste |
| Interface en anglais | Annoncée « en préparation » |

## Principes respectés

- **Aucun prix de marché inventé, aucune conversion FCFA ↔ euro** : les coûts sont calculés uniquement à partir des prix saisis par l’utilisateur.
- **Aucun témoignage, chiffre d’utilisateurs ou certification inventé** sur le site.
- Quand aucune recette ne respecte les contraintes, l’emplacement reste vide avec l’explication (aucune recette inventée).
- **Aucune donnée médicale collectée** (ni diagnostic, ni glycémie, ni tension) ; rappel systématique que le contenu ne remplace pas une consultation.
- Sécurité appliquée par la base (RLS stricte, rôles dans une table séparée, fonctions `security definer`, circuit santé à quatre yeux).
  Les permissions de l’interface ne servent qu’à l’affichage.
- Droits RGPD : export JSON et suppression du compte depuis « Mon compte ».

## Architecture

```
src/
  data/        catalogue (60 recettes, 125 ingrédients), référentiels, guides, brouillons santé
  lib/         moteurs purs et testés : générateur, unités, courses, budget, recherche, permissions, offres
  state/       AppProvider (auth, contenu, état utilisateur), synchronisation Supabase, dépôt de contenu local/Supabase
  components/  interface commune (coquille, cartes, formulaires, illustrations)
  pages/       écrans (site vitrine, application, compte, boutique, santé, administration)
supabase/
  migrations/  schéma, fonctions, déclencheurs, RLS, stockage
  functions/   create-checkout, payment-webhook, guide-download
  tests/       tests SQL des règles RLS
tests/         tests unitaires (vitest) et parcours e2e (Playwright)
```

Rôles : **administrateur** (tout), **éditeur culinaire** (recettes, ingrédients, photos, lecture des guides),
**relecteur santé** (circuit éditorial santé, lecture des recettes).
