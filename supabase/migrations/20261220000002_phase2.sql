-- Phase 2 : produit principal.
-- Rayons de courses détaillés, fiche recette enrichie, préférences complètes du foyer,
-- frigo synchronisé, notes personnelles sur les recettes, prix réellement payés.

-- ───────────── Rayons : 10 catégories au lieu de 6 ─────────────
alter table public.ingredients drop constraint if exists ingredients_category_check;
alter table public.shopping_list_items drop constraint if exists shopping_list_items_category_check;

update public.ingredients set category = 'legumineuses' where id in ('niebe', 'haricots_rouges', 'lentilles', 'pois_chiches', 'arachides');
update public.ingredients set category = 'poissons'
  where id in ('poisson', 'tilapia', 'capitaine', 'thon', 'poisson_seche', 'poisson_fume', 'crevettes', 'crevettes_sechees', 'moules');
update public.ingredients set category = 'viandes' where category = 'viandes_poissons';
update public.ingredients set category = 'autres' where id in ('levure_boulangere', 'levure_chimique', 'eau', 'fleurs_bissap');
update public.ingredients set category = 'boissons' where id = 'vin_blanc';

update public.shopping_list_items i set category = g.category
  from public.ingredients g where i.ingredient_id = g.id and i.category <> g.category;
update public.shopping_list_items set category = 'autres'
  where category not in ('legumes', 'fruits', 'cereales', 'legumineuses', 'viandes', 'poissons', 'produits_laitiers', 'condiments', 'boissons', 'autres');

alter table public.ingredients add constraint ingredients_category_check check (category in
  ('legumes', 'fruits', 'cereales', 'legumineuses', 'viandes', 'poissons', 'produits_laitiers', 'condiments', 'boissons', 'autres'));
alter table public.shopping_list_items add constraint shopping_list_items_category_check check (category in
  ('legumes', 'fruits', 'cereales', 'legumineuses', 'viandes', 'poissons', 'produits_laitiers', 'condiments', 'boissons', 'autres'));

-- Prix réellement payé, saisi par l'utilisateur pendant les courses.
alter table public.shopping_list_items add column if not exists paid_amount numeric
  check (paid_amount is null or (paid_amount >= 0 and paid_amount < 100000000));

-- ───────────── Fiche recette ─────────────
alter table public.recipes
  add column if not exists history text check (history is null or char_length(history) <= 1500),
  add column if not exists equipment text[] not null default '{}'
    check (equipment <@ array['four', 'mixeur', 'gril', 'gril|four', 'four|gril']),
  add column if not exists storage text check (storage is null or char_length(storage) <= 600),
  add column if not exists author_name text check (author_name is null or char_length(author_name) <= 120),
  add column if not exists created_at timestamptz not null default now();

update public.recipes set equipment = array['gril|four'] where id in ('capitaine-braise', 'dibi-agneau', 'attieke-poisson-braise');
update public.recipes set equipment = array['four'] where id in ('quiche-lorraine', 'poulet-roti');
update public.recipes set equipment = array['mixeur'] where id in ('samsa', 'gaspacho', 'ndole', 'gnamakoudji');
update public.recipes set author_name = 'Équipe MonMenu' where author_name is null and editorial_status = 'demo';
-- Au moins trois recettes gratuites complètes par cuisine.
update public.recipes set is_free = true where id in ('kedjenou', 'poulet-moambe', 'pondu', 'beignets-haricots', 'harira');

-- ───────────── Préférences du foyer ─────────────
alter table public.household_preferences
  add column if not exists adults int check (adults is null or adults between 0 and 30),
  add column if not exists children int check (children is null or children between 0 and 30),
  add column if not exists meal_slots text[] not null default array['breakfast', 'lunch', 'dinner']
    check (meal_slots <@ array['breakfast', 'lunch', 'dinner']),
  add column if not exists plan_days int not null default 7 check (plan_days in (1, 7, 30)),
  add column if not exists skill_level text check (skill_level is null or skill_level in ('debutant', 'intermediaire', 'confirme')),
  add column if not exists equipment text[] check (equipment is null or equipment <@ array['four', 'mixeur', 'gril']),
  add column if not exists allergies text[] not null default '{}' check (allergies <@ array[
    'gluten', 'crustaces', 'oeufs', 'poissons', 'arachides', 'soja', 'lait', 'fruits_a_coque', 'celeri', 'moutarde',
    'sesame', 'sulfites', 'lupin', 'mollusques']),
  add column if not exists currency text check (currency is null or currency in ('XOF', 'XAF', 'EUR'));

-- Repas retiré volontairement d'un menu.
alter table public.meal_plan_items add column if not exists removed boolean not null default false;

-- ───────────── Frigo (« Avec ce que j'ai ») ─────────────
create table if not exists public.pantry_items (
  user_id uuid not null references public.profiles (id) on delete cascade,
  ingredient_id text not null references public.ingredients (id) on delete cascade,
  quantity numeric check (quantity is null or (quantity > 0 and quantity < 100000)),
  unit text check (unit is null or unit in ('g', 'kg', 'ml', 'cl', 'l', 'piece', 'cas', 'cac', 'pincee', 'botte', 'gousse', 'qs')),
  expires_on date,
  always boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, ingredient_id)
);
alter table public.pantry_items enable row level security;
create policy pantry_owner on public.pantry_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ───────────── Notes personnelles sur les recettes (jamais publiées) ─────────────
create table if not exists public.recipe_notes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  recipe_id text not null references public.recipes (id) on delete cascade,
  rating smallint check (rating is null or rating between 1 and 5),
  note text not null default '' check (char_length(note) <= 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
create index if not exists recipe_notes_recipe_idx on public.recipe_notes (recipe_id);
alter table public.recipe_notes enable row level security;
create policy recipe_notes_owner on public.recipe_notes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.pantry_items, public.recipe_notes from anon;
grant select, insert, update, delete on public.pantry_items, public.recipe_notes to authenticated;
grant all on public.pantry_items, public.recipe_notes to service_role;

-- ───────────── Export des données personnelles : inclure les nouvelles tables ─────────────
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
    'pantry_items', (select coalesce(jsonb_agg(to_jsonb(pi)), '[]') from public.pantry_items pi where pi.user_id = auth.uid()),
    'recipe_notes', (select coalesce(jsonb_agg(to_jsonb(rn)), '[]') from public.recipe_notes rn where rn.user_id = auth.uid()),
    'orders', (select coalesce(jsonb_agg(to_jsonb(o)), '[]') from public.orders o where o.user_id = auth.uid()),
    'subscriptions', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from public.subscriptions s where s.user_id = auth.uid()),
    'consent_events', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.consent_events c where c.user_id = auth.uid())
  );
$$;
revoke execute on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;
