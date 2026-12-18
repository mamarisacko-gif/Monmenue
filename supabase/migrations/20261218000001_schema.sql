-- ════════════════════════════════════════════════════════════════════════════
-- MonMenu — schéma initial
-- Tables relationnelles, contraintes de validation, rôles, RLS strictes,
-- circuit éditorial santé, export et suppression de compte.
-- ════════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ─────────────────────────────── Rôles ───────────────────────────────────────
create type public.app_role as enum ('admin', 'culinary_editor', 'health_reviewer');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text check (char_length(display_name) <= 80),
  country text not null default 'ML' check (country ~ '^[A-Z]{2}$'),
  language text not null default 'fr' check (language in ('fr', 'en')),
  terms_accepted_at timestamptz,
  privacy_accepted_at timestamptz,
  marketing_consent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Les rôles sont dans une table séparée : un utilisateur ne peut jamais s'attribuer un rôle.
create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references public.profiles (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create or replace function public.has_role(r public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = r);
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid());
$$;

create or replace function public.can_edit_catalog()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role('admin') or public.has_role('culinary_editor');
$$;

create or replace function public.can_edit_health()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role('admin') or public.has_role('health_reviewer');
$$;

-- ───────────────────────────── Référentiels ──────────────────────────────────
create table public.countries (
  code text primary key check (code ~ '^[A-Z]{2}$'),
  name text not null,
  currency text check (currency in ('XOF', 'XAF', 'EUR')),
  pricing_zone text not null check (pricing_zone in ('fcfa', 'europe', 'other'))
);

create table public.cuisines (
  id text primary key check (id ~ '^[a-z_]+$'),
  label text not null,
  countries text not null default '',
  sort_order int not null default 0
);

create table public.ingredients (
  id text primary key check (id ~ '^[a-z0-9_]+$'),
  name text not null check (char_length(name) between 1 and 120),
  category text not null check (category in ('legumes', 'fruits', 'viandes_poissons', 'cereales', 'produits_laitiers', 'condiments')),
  kind text not null default 'vegetal' check (kind in ('vegetal', 'boeuf', 'agneau', 'volaille', 'porc', 'poisson', 'fruits_de_mer', 'oeuf', 'lait', 'miel')),
  allergens text[] not null default '{}',
  may_contain text[] not null default '{}',
  staple boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.recipes (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 2 and 120),
  country text not null,
  cuisine_id text not null references public.cuisines (id),
  category text not null check (category in ('plat', 'petit_dejeuner', 'soupe', 'salade', 'snack', 'boisson', 'dessert')),
  slots text[] not null default '{}' check (slots <@ array['breakfast', 'lunch', 'dinner']),
  description text not null default '' check (char_length(description) <= 600),
  servings int not null check (servings between 1 and 50),
  prep_minutes int not null check (prep_minutes between 0 and 1440),
  cook_minutes int not null check (cook_minutes between 0 and 1440),
  difficulty text not null check (difficulty in ('facile', 'moyen', 'avance')),
  cost_level int not null check (cost_level between 1 and 3),
  tags text[] not null default '{}',
  is_free boolean not null default false,
  photo_path text,
  editorial_status text not null default 'demo' check (editorial_status in ('demo', 'draft', 'in_review', 'validated')),
  published boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create index recipes_cuisine_idx on public.recipes (cuisine_id);

create table public.recipe_ingredients (
  recipe_id text not null references public.recipes (id) on delete cascade,
  position int not null,
  ingredient_id text not null references public.ingredients (id),
  quantity numeric not null check (quantity > 0 and quantity < 100000),
  unit text not null check (unit in ('g', 'kg', 'ml', 'cl', 'l', 'piece', 'cas', 'cac', 'pincee', 'botte', 'gousse', 'qs')),
  optional boolean not null default false,
  primary key (recipe_id, position)
);
create index recipe_ingredients_ingredient_idx on public.recipe_ingredients (ingredient_id);

create table public.recipe_steps (
  recipe_id text not null references public.recipes (id) on delete cascade,
  position int not null,
  body text not null check (char_length(body) between 1 and 1000),
  primary key (recipe_id, position)
);

-- Prix de référence saisis par l'équipe (jamais de prix inventés) et prix personnels des utilisateurs.
create table public.ingredient_prices (
  ingredient_id text not null references public.ingredients (id) on delete cascade,
  currency text not null check (currency in ('XOF', 'XAF', 'EUR')),
  per text not null check (per in ('kg', 'l', 'piece', 'botte', 'gousse')),
  amount numeric not null check (amount >= 0),
  source text not null check (char_length(source) between 3 and 300),
  observed_on date not null,
  updated_by uuid references public.profiles (id) on delete set null,
  primary key (ingredient_id, currency)
);

-- ───────────────────────────── Données foyer ─────────────────────────────────
create table public.household_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  household_size int not null default 4 check (household_size between 1 and 30),
  cuisines text[] not null default '{}',
  weekly_budget numeric check (weekly_budget is null or weekly_budget > 0),
  max_minutes int not null default 90 check (max_minutes between 5 and 1440),
  avoid_ingredients text[] not null default '{}',
  diets text[] not null default '{}' check (diets <@ array['vegetarien', 'vegan', 'sans_porc', 'pescetarien', 'sans_gluten', 'sans_lactose']),
  onboarded boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.user_prices (
  user_id uuid not null references public.profiles (id) on delete cascade,
  ingredient_id text not null references public.ingredients (id) on delete cascade,
  currency text not null check (currency in ('XOF', 'XAF', 'EUR')),
  per text not null check (per in ('kg', 'l', 'piece', 'botte', 'gousse')),
  amount numeric not null check (amount >= 0 and amount < 100000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, ingredient_id)
);

-- Module « planning familial partagé » (offre Famille).
create table public.family_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
create table public.family_members (
  family_id uuid not null references public.family_groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (family_id, user_id)
);

create or replace function public.is_family_member(f uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.family_members where family_id = f and user_id = auth.uid())
      or exists (select 1 from public.family_groups where id = f and owner_id = auth.uid());
$$;

create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  family_id uuid references public.family_groups (id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  start_date date not null,
  days int not null check (days between 1 and 31),
  household_size int not null check (household_size between 1 and 30),
  seed bigint not null default 0,
  saved boolean not null default false,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index meal_plans_user_idx on public.meal_plans (user_id, updated_at desc);

create table public.meal_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.meal_plans (id) on delete cascade,
  date date not null,
  slot text not null check (slot in ('breakfast', 'lunch', 'dinner')),
  recipe_id text references public.recipes (id) on delete set null,
  locked boolean not null default false,
  unmet_reason text check (char_length(unmet_reason) <= 500),
  unique (plan_id, date, slot)
);

create table public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  plan_id uuid references public.meal_plans (id) on delete set null,
  removed_keys text[] not null default '{}',
  updated_at timestamptz not null default now()
);
create index shopping_lists_user_idx on public.shopping_lists (user_id, updated_at desc);

create table public.shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.shopping_lists (id) on delete cascade,
  position int not null default 0,
  merge_key text,
  ingredient_id text references public.ingredients (id) on delete set null,
  label text not null check (char_length(label) between 1 and 120),
  category text not null check (category in ('legumes', 'fruits', 'viandes_poissons', 'cereales', 'produits_laitiers', 'condiments')),
  quantity numeric check (quantity is null or (quantity >= 0 and quantity < 100000)),
  unit text check (unit in ('g', 'kg', 'ml', 'cl', 'l', 'piece', 'cas', 'cac', 'pincee', 'botte', 'gousse', 'qs')),
  checked boolean not null default false,
  manual boolean not null default false,
  edited boolean not null default false
);

create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  recipe_id text not null references public.recipes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  consent_given_at timestamptz,
  channels jsonb not null default '{"in_app": false, "push": false, "email": false, "whatsapp": false}',
  topics jsonb not null default '{"daily_menu": false, "weekly_plan": false, "shopping": false, "new_recipe": false, "education": false}',
  updated_at timestamptz not null default now(),
  -- Aucun canal ne peut être activé sans consentement horodaté.
  constraint consent_required check (
    consent_given_at is not null
    or not (coalesce((channels->>'in_app')::boolean, false) or coalesce((channels->>'push')::boolean, false)
         or coalesce((channels->>'email')::boolean, false) or coalesce((channels->>'whatsapp')::boolean, false))
  )
);

create table public.consent_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('terms', 'privacy', 'marketing', 'notifications')),
  granted boolean not null,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────── Boutique ────────────────────────────────────
create table public.guides (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  title text not null,
  subtitle text not null default '',
  description text not null default '',
  highlights text[] not null default '{}',
  extract_title text not null default '',
  extract_body text not null default '',
  extract_is_demo boolean not null default true,
  price_fcfa int not null check (price_fcfa >= 0),
  price_eur numeric check (price_eur is null or price_eur >= 0),
  cover jsonb not null default '{}',
  storage_path text, -- chemin dans le bucket privé « guides »
  published boolean not null default false,
  exclusive_family boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.plan_offers (
  id text primary key check (id in ('free', 'premium', 'family')),
  name text not null,
  tagline text not null default '',
  features text[] not null default '{}',
  price_fcfa int not null check (price_fcfa >= 0),
  price_eur numeric check (price_eur is null or price_eur >= 0),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9-]{3,30}$'),
  description text not null default '',
  percent_off int not null check (percent_off between 1 and 100),
  valid_until date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  user_email text,
  kind text not null check (kind in ('guide', 'subscription')),
  product_id text not null,
  amount numeric not null check (amount >= 0),
  currency text not null check (currency in ('XOF', 'XAF', 'EUR')),
  promotion_code text,
  provider text,
  provider_ref text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'cancelled', 'refunded')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index orders_user_idx on public.orders (user_id, created_at desc);

-- Journal idempotent des notifications des prestataires de paiement.
create table public.payment_events (
  id bigint generated always as identity primary key,
  provider text not null,
  event_id text not null,
  order_id uuid references public.orders (id) on delete set null,
  verified boolean not null default false,
  payload jsonb not null default '{}',
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  tier text not null check (tier in ('premium', 'family')),
  status text not null default 'active' check (status in ('active', 'expired', 'cancelled')),
  current_period_end timestamptz not null,
  order_id uuid references public.orders (id) on delete set null,
  provider text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subscriptions_user_idx on public.subscriptions (user_id, current_period_end desc);

create or replace function public.current_tier(uid uuid default auth.uid())
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (select tier from public.subscriptions
      where user_id = uid and status = 'active' and current_period_end > now()
      order by case tier when 'family' then 0 else 1 end limit 1),
    'free');
$$;

-- ─────────────────────────────── Santé ───────────────────────────────────────
create table public.health_articles (
  id uuid primary key default gen_random_uuid(),
  section text not null check (section in ('diabete', 'hypertension', 'equilibre', 'hygiene_de_vie')),
  kind text not null default 'article' check (kind in ('article', 'video', 'recette_revisitee')),
  title text not null check (char_length(title) between 1 and 200),
  summary text not null default '' check (char_length(summary) <= 600),
  body text not null default '',
  video_url text check (video_url is null or video_url ~ '^https://'),
  author_id uuid references public.profiles (id) on delete set null,
  author_name text not null default '',
  author_qualification text not null default '',
  sources text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'in_review', 'approved', 'published', 'archived')),
  reviewer_id uuid references public.profiles (id) on delete set null,
  reviewer_name text,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint published_requires_metadata check (
    status not in ('approved', 'published')
    or (author_name <> '' and author_qualification <> '' and cardinality(sources) > 0 and reviewer_id is not null and reviewed_at is not null)
  )
);

create table public.editorial_reviews (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.health_articles (id) on delete cascade,
  from_status text not null,
  to_status text not null,
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text not null default '',
  comment text not null default '' check (char_length(comment) <= 2000),
  created_at timestamptz not null default now()
);

-- Le contenu n'est modifiable qu'au statut brouillon ; le statut ne change que via la fonction dédiée.
create or replace function public.guard_health_article()
returns trigger language plpgsql as $$
begin
  if current_setting('monmenu.health_transition', true) = 'on' then
    return new;
  end if;
  if new.status is distinct from old.status then
    raise exception 'Le statut d''un contenu santé ne peut changer que via transition_health_article()';
  end if;
  if old.status <> 'draft' then
    raise exception 'Un contenu santé n''est modifiable qu''au statut brouillon (statut actuel : %)', old.status;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger health_articles_guard before update on public.health_articles
  for each row execute function public.guard_health_article();

create or replace function public.guard_health_insert()
returns trigger language plpgsql as $$
begin
  if new.status <> 'draft' then
    raise exception 'Un contenu santé est toujours créé au statut brouillon';
  end if;
  new.author_id := coalesce(new.author_id, auth.uid());
  new.reviewer_id := null;
  new.reviewed_at := null;
  new.published_at := null;
  return new;
end $$;
create trigger health_articles_insert_guard before insert on public.health_articles
  for each row execute function public.guard_health_insert();

create or replace function public.transition_health_article(article uuid, to_status text, comment text default '')
returns public.health_articles language plpgsql security definer set search_path = public as $$
declare
  a public.health_articles;
  from_s text;
  actor_name text;
  is_admin boolean := public.has_role('admin');
  is_reviewer boolean := public.has_role('health_reviewer');
begin
  if not (is_admin or is_reviewer) then
    raise exception 'Réservé à l''administrateur et au relecteur santé' using errcode = '42501';
  end if;
  select * into a from public.health_articles where id = article for update;
  if not found then raise exception 'Contenu introuvable'; end if;
  from_s := a.status;

  if not (
       (a.status = 'draft' and to_status = 'in_review')
    or (a.status = 'in_review' and to_status in ('approved', 'draft'))
    or (a.status = 'approved' and to_status in ('published', 'draft'))
    or (a.status = 'published' and to_status = 'archived')
    or (a.status = 'archived' and to_status = 'draft')
  ) then
    raise exception 'Transition impossible : % → %', a.status, to_status;
  end if;

  if to_status in ('in_review', 'approved', 'published')
     and (a.author_name = '' or a.author_qualification = '' or cardinality(a.sources) = 0 or (a.body = '' and a.video_url is null)) then
    raise exception 'Champs obligatoires manquants (auteur, qualification, sources, contenu)';
  end if;

  if to_status = 'approved' then
    if not is_reviewer then raise exception 'Seul un relecteur santé peut approuver' using errcode = '42501'; end if;
    if a.author_id = auth.uid() then raise exception 'L''auteur ne peut pas approuver son propre contenu' using errcode = '42501'; end if;
  end if;

  select coalesce(display_name, email, '') into actor_name from public.profiles where id = auth.uid();
  perform set_config('monmenu.health_transition', 'on', true);

  update public.health_articles set
    status = to_status,
    reviewer_id = case when to_status = 'approved' then auth.uid() when to_status = 'draft' then null else reviewer_id end,
    reviewer_name = case when to_status = 'approved' then actor_name when to_status = 'draft' then null else reviewer_name end,
    reviewed_at = case when to_status = 'approved' then now() when to_status = 'draft' then null else reviewed_at end,
    published_at = case when to_status = 'published' then now() when to_status = 'draft' then null else published_at end,
    updated_at = now()
  where id = article
  returning * into a;

  perform set_config('monmenu.health_transition', 'off', true);

  insert into public.editorial_reviews (article_id, from_status, to_status, actor_id, actor_name, comment)
  values (article, from_s, to_status, auth.uid(), actor_name, coalesce(comment, ''));
  return a;
end $$;

-- ───────────────────────────── Administration ────────────────────────────────
create table public.notification_templates (
  id uuid primary key default gen_random_uuid(),
  topic text not null check (topic in ('daily_menu', 'weekly_plan', 'shopping', 'new_recipe', 'education')),
  channel text not null check (channel in ('in_app', 'push', 'email', 'whatsapp')),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 1000),
  active boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.app_settings (
  key text primary key check (key in ('preview_unlock_all', 'support_email', 'payment_providers')),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ─────────────────────────── Création de compte ──────────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, country, language, terms_accepted_at, privacy_accepted_at, marketing_consent)
  values (
    new.id, new.email,
    coalesce(nullif(new.raw_user_meta_data->>'country', ''), 'ML'),
    coalesce(nullif(new.raw_user_meta_data->>'language', ''), 'fr'),
    case when (new.raw_user_meta_data->>'terms_accepted')::boolean then now() end,
    case when (new.raw_user_meta_data->>'privacy_accepted')::boolean then now() end,
    coalesce((new.raw_user_meta_data->>'marketing_consent')::boolean, false)
  );
  insert into public.household_preferences (user_id) values (new.id);
  insert into public.notification_preferences (user_id) values (new.id);
  if (new.raw_user_meta_data->>'terms_accepted')::boolean then
    insert into public.consent_events (user_id, kind, granted) values (new.id, 'terms', true), (new.id, 'privacy', true);
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────── Droits RGPD : export et suppression ───────────────────
create or replace function public.export_my_data()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'household_preferences', (select to_jsonb(h) from public.household_preferences h where h.user_id = auth.uid()),
    'notification_preferences', (select to_jsonb(n) from public.notification_preferences n where n.user_id = auth.uid()),
    'favorites', (select coalesce(jsonb_agg(f.recipe_id), '[]') from public.favorites f where f.user_id = auth.uid()),
    'meal_plans', (select coalesce(jsonb_agg(to_jsonb(mp) || jsonb_build_object('items',
        (select coalesce(jsonb_agg(to_jsonb(i)), '[]') from public.meal_plan_items i where i.plan_id = mp.id))), '[]')
      from public.meal_plans mp where mp.user_id = auth.uid()),
    'shopping_lists', (select coalesce(jsonb_agg(to_jsonb(sl) || jsonb_build_object('items',
        (select coalesce(jsonb_agg(to_jsonb(i)), '[]') from public.shopping_list_items i where i.list_id = sl.id))), '[]')
      from public.shopping_lists sl where sl.user_id = auth.uid()),
    'user_prices', (select coalesce(jsonb_agg(to_jsonb(up)), '[]') from public.user_prices up where up.user_id = auth.uid()),
    'orders', (select coalesce(jsonb_agg(to_jsonb(o)), '[]') from public.orders o where o.user_id = auth.uid()),
    'subscriptions', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from public.subscriptions s where s.user_id = auth.uid()),
    'consent_events', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.consent_events c where c.user_id = auth.uid())
  );
$$;

-- Supprime le compte et toutes les données personnelles. Les commandes sont conservées
-- de façon anonymisée pour les obligations comptables.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Non authentifié' using errcode = '42501'; end if;
  update public.orders set user_id = null, user_email = null where user_id = uid;
  delete from auth.users where id = uid; -- cascade vers profiles et toutes les tables liées
end $$;

-- ─────────────────────────────── Statistiques ────────────────────────────────
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'onboarded', (select count(*) from public.household_preferences where onboarded),
    'recipes_published', (select count(*) from public.recipes where published),
    'recipes_demo', (select count(*) from public.recipes where editorial_status = 'demo'),
    'meal_plans', (select count(*) from public.meal_plans),
    'favorites', (select count(*) from public.favorites),
    'health_published', (select count(*) from public.health_articles where status = 'published'),
    'health_pending', (select count(*) from public.health_articles where status in ('in_review', 'approved')),
    'orders_paid', case when public.has_role('admin') then (select count(*) from public.orders where status = 'paid') end,
    'active_subscriptions', case when public.has_role('admin') then (select count(*) from public.subscriptions where status = 'active' and current_period_end > now()) end
  );
end $$;

create or replace function public.admin_list_users()
returns table (id uuid, email text, display_name text, country text, created_at timestamptz, roles public.app_role[], tier text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role('admin') then raise exception 'Accès refusé' using errcode = '42501'; end if;
  return query
    select p.id, p.email, p.display_name, p.country, p.created_at,
           coalesce(array_agg(r.role) filter (where r.role is not null), '{}'), public.current_tier(p.id)
    from public.profiles p left join public.user_roles r on r.user_id = p.id
    group by p.id order by p.created_at desc;
end $$;

-- Accès au contenu complet d'une recette (ingrédients et étapes) selon l'offre.
create or replace function public.can_access_recipe(rid text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_staff()
      or exists (select 1 from public.recipes where id = rid and published and is_free)
      or (auth.uid() is not null and public.current_tier() in ('premium', 'family')
          and exists (select 1 from public.recipes where id = rid and published))
      or coalesce((select (value)::text = 'true' from public.app_settings where key = 'preview_unlock_all'), false)
         and exists (select 1 from public.recipes where id = rid and published);
$$;

-- ═════════════════════════ ROW LEVEL SECURITY ════════════════════════════════
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.countries enable row level security;
alter table public.cuisines enable row level security;
alter table public.ingredients enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_steps enable row level security;
alter table public.ingredient_prices enable row level security;
alter table public.household_preferences enable row level security;
alter table public.user_prices enable row level security;
alter table public.family_groups enable row level security;
alter table public.family_members enable row level security;
alter table public.meal_plans enable row level security;
alter table public.meal_plan_items enable row level security;
alter table public.shopping_lists enable row level security;
alter table public.shopping_list_items enable row level security;
alter table public.favorites enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.consent_events enable row level security;
alter table public.guides enable row level security;
alter table public.plan_offers enable row level security;
alter table public.promotions enable row level security;
alter table public.orders enable row level security;
alter table public.payment_events enable row level security;
alter table public.subscriptions enable row level security;
alter table public.health_articles enable row level security;
alter table public.editorial_reviews enable row level security;
alter table public.notification_templates enable row level security;
alter table public.app_settings enable row level security;

-- Profils : chacun le sien ; l'administrateur voit tout.
create policy profiles_select on public.profiles for select using (id = auth.uid() or public.has_role('admin'));
create policy profiles_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- Rôles : lecture de ses propres rôles ; gestion réservée à l'administrateur.
create policy roles_select on public.user_roles for select using (user_id = auth.uid() or public.has_role('admin'));
create policy roles_admin_insert on public.user_roles for insert with check (public.has_role('admin'));
create policy roles_admin_delete on public.user_roles for delete using (public.has_role('admin'));

-- Référentiels publics, modifiables par l'équipe culinaire.
create policy countries_read on public.countries for select using (true);
create policy countries_write on public.countries for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy cuisines_read on public.cuisines for select using (true);
create policy cuisines_write on public.cuisines for all using (public.can_edit_catalog()) with check (public.can_edit_catalog());
create policy ingredients_read on public.ingredients for select using (true);
create policy ingredients_write on public.ingredients for all using (public.can_edit_catalog()) with check (public.can_edit_catalog());
create policy prices_ref_read on public.ingredient_prices for select using (true);
create policy prices_ref_write on public.ingredient_prices for all using (public.can_edit_catalog()) with check (public.can_edit_catalog());

-- Recettes : fiche publique si publiée ; ingrédients et étapes selon l'offre.
create policy recipes_read on public.recipes for select using (published or public.is_staff());
create policy recipes_write on public.recipes for all using (public.can_edit_catalog()) with check (public.can_edit_catalog());
create policy recipe_ing_read on public.recipe_ingredients for select using (public.can_access_recipe(recipe_id));
create policy recipe_ing_write on public.recipe_ingredients for all using (public.can_edit_catalog()) with check (public.can_edit_catalog());
create policy recipe_steps_read on public.recipe_steps for select using (public.can_access_recipe(recipe_id));
create policy recipe_steps_write on public.recipe_steps for all using (public.can_edit_catalog()) with check (public.can_edit_catalog());

-- Données personnelles : uniquement leur propriétaire.
create policy hp_owner on public.household_preferences for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy up_owner on public.user_prices for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy fav_owner on public.favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy np_owner on public.notification_preferences for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy consent_owner_read on public.consent_events for select using (user_id = auth.uid());
create policy consent_owner_insert on public.consent_events for insert with check (user_id = auth.uid());

create policy family_owner on public.family_groups for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy family_member_read on public.family_groups for select using (public.is_family_member(id));
create policy family_members_owner on public.family_members for all
  using (exists (select 1 from public.family_groups g where g.id = family_id and g.owner_id = auth.uid()))
  with check (exists (select 1 from public.family_groups g where g.id = family_id and g.owner_id = auth.uid()));
create policy family_members_self on public.family_members for select using (user_id = auth.uid());

create policy plans_owner on public.meal_plans for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy plans_family_read on public.meal_plans for select using (family_id is not null and public.is_family_member(family_id));
create policy plan_items_owner on public.meal_plan_items for all
  using (exists (select 1 from public.meal_plans p where p.id = plan_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.meal_plans p where p.id = plan_id and p.user_id = auth.uid()));
create policy plan_items_family_read on public.meal_plan_items for select
  using (exists (select 1 from public.meal_plans p where p.id = plan_id and p.family_id is not null and public.is_family_member(p.family_id)));

create policy lists_owner on public.shopping_lists for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy list_items_owner on public.shopping_list_items for all
  using (exists (select 1 from public.shopping_lists l where l.id = list_id and l.user_id = auth.uid()))
  with check (exists (select 1 from public.shopping_lists l where l.id = list_id and l.user_id = auth.uid()));

-- Boutique : catalogue public ; commandes et abonnements en lecture seule pour leur propriétaire.
-- Aucune politique d'écriture client : seules les Edge Functions (clé service) créent et valident les paiements.
create policy guides_read on public.guides for select using (published or public.has_role('admin'));
create policy guides_write on public.guides for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy offers_read on public.plan_offers for select using (true);
create policy offers_write on public.plan_offers for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy promotions_admin on public.promotions for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy orders_read on public.orders for select using (user_id = auth.uid() or public.has_role('admin'));
create policy payment_events_admin on public.payment_events for select using (public.has_role('admin'));
create policy subs_read on public.subscriptions for select using (user_id = auth.uid() or public.has_role('admin'));

-- Santé : public = publié uniquement.
create policy health_public_read on public.health_articles for select using (status = 'published' or public.can_edit_health());
create policy health_insert on public.health_articles for insert with check (public.can_edit_health());
create policy health_update on public.health_articles for update using (public.can_edit_health()) with check (public.can_edit_health());
create policy health_delete on public.health_articles for delete using (public.has_role('admin') and status = 'draft');
create policy reviews_read on public.editorial_reviews for select using (public.can_edit_health());

create policy templates_admin on public.notification_templates for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy settings_read on public.app_settings for select using (key in ('preview_unlock_all', 'support_email') or public.has_role('admin'));
create policy settings_write on public.app_settings for all using (public.has_role('admin')) with check (public.has_role('admin'));

-- Les fonctions sensibles ne sont pas appelables anonymement.
-- current_tier(uid) révélerait l'offre d'un autre utilisateur : réservé au serveur (clé service).
revoke execute on function public.current_tier(uuid) from public, anon, authenticated;
grant execute on function public.current_tier(uuid) to service_role;
revoke execute on function public.export_my_data() from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
revoke execute on function public.transition_health_article(uuid, text, text) from public, anon;
revoke execute on function public.admin_stats() from public, anon;
revoke execute on function public.admin_list_users() from public, anon;
grant execute on function public.export_my_data() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.transition_health_article(uuid, text, text) to authenticated;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_list_users() to authenticated;

-- ─────────────────────────────── Stockage ────────────────────────────────────
-- Bucket public pour les photos de recettes, bucket PRIVÉ pour les guides PDF.
insert into storage.buckets (id, name, public) values ('recipe-photos', 'recipe-photos', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('guides', 'guides', false) on conflict (id) do nothing;

create policy photos_read on storage.objects for select using (bucket_id = 'recipe-photos');
create policy photos_write on storage.objects for insert with check (bucket_id = 'recipe-photos' and public.can_edit_catalog());
create policy photos_update on storage.objects for update using (bucket_id = 'recipe-photos' and public.can_edit_catalog());
create policy photos_delete on storage.objects for delete using (bucket_id = 'recipe-photos' and public.can_edit_catalog());
-- Guides : dépôt par l'administrateur uniquement ; aucune lecture client (URL signée émise par l'Edge Function après paiement).
create policy guides_upload on storage.objects for insert with check (bucket_id = 'guides' and public.has_role('admin'));
create policy guides_replace on storage.objects for update using (bucket_id = 'guides' and public.has_role('admin'));
