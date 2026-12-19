-- Droits d'accès explicites à l'API (les nouveaux projets Supabase n'en accordent plus par défaut).
-- Principe : le minimum par rôle ; la RLS filtre ensuite ligne par ligne.
revoke all on all tables in schema public from anon, authenticated;

-- Serveur (Edge Functions) : accès complet, jamais exposé au navigateur.
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Visiteurs non connectés : lecture du contenu public uniquement.
grant select on public.countries, public.cuisines, public.ingredients, public.ingredient_prices,
  public.recipes, public.recipe_ingredients, public.recipe_steps,
  public.guides, public.plan_offers, public.health_articles, public.app_settings to anon;

-- Utilisateurs connectés : lecture et écriture, toujours restreintes par la RLS.
grant select, insert, update, delete on
  public.countries, public.cuisines, public.ingredients, public.ingredient_prices,
  public.recipes, public.recipe_ingredients, public.recipe_steps,
  public.household_preferences, public.user_prices, public.favorites, public.notification_preferences,
  public.family_groups, public.family_members, public.meal_plans, public.meal_plan_items,
  public.shopping_lists, public.shopping_list_items,
  public.guides, public.plan_offers, public.promotions, public.health_articles,
  public.notification_templates, public.app_settings to authenticated;
grant select, insert, delete on public.user_roles to authenticated;
grant select, insert on public.consent_events to authenticated;
-- Commandes, paiements, abonnements et historique éditorial : écrits uniquement par le serveur.
grant select on public.orders, public.payment_events, public.subscriptions, public.editorial_reviews to authenticated;
-- Profil : lecture, et modification limitée à certaines colonnes.
grant select on public.profiles to authenticated;
grant update (display_name, country, language, marketing_consent, updated_at) on public.profiles to authenticated;
