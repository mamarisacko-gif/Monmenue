-- Phase 3 : commercialisation.
-- Guides (fiches commerciales), abonnements (version pilote, accès testeurs, renouvellement),
-- paiements (exécution atomique des commandes, paiement manuel validé par un administrateur,
-- prévention des doubles paiements, reçus, remboursements enregistrés, journal des transactions),
-- administration (super-administrateur, assistance client, journal des actions).

-- ═══════════════════════════════ Rôles ═══════════════════════════════
-- Le super-administrateur a tous les droits de l'administrateur, plus la gestion des administrateurs.
create or replace function public.has_role(r public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and (role = r or (r = 'admin' and role = 'super_admin'))
  );
$$;

-- Assistance client : lecture des comptes et commandes, traitement des messages. Rien d'autre.
create or replace function public.can_support()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role('admin') or public.has_role('support');
$$;

-- Seul un super-administrateur nomme ou retire un administrateur ; un administrateur gère les autres rôles.
drop policy if exists roles_admin_insert on public.user_roles;
drop policy if exists roles_admin_delete on public.user_roles;
create policy roles_admin_insert on public.user_roles for insert to authenticated with check (
  case when role in ('admin', 'super_admin') then public.has_role('super_admin') else public.has_role('admin') end
);
create policy roles_admin_delete on public.user_roles for delete to authenticated using (
  case when role in ('admin', 'super_admin') then public.has_role('super_admin') else public.has_role('admin') end
);
drop policy if exists roles_select on public.user_roles;
create policy roles_select on public.user_roles for select using (user_id = auth.uid() or public.can_support());

-- Il reste toujours au moins un super-administrateur.
create or replace function public.guard_last_super_admin()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.role = 'super_admin'
     and not exists (select 1 from public.user_roles where role = 'super_admin' and user_id <> old.user_id) then
    raise exception 'Impossible de retirer le dernier super-administrateur : nommez-en un autre d’abord.' using errcode = 'P0001';
  end if;
  return old;
end $$;
drop trigger if exists user_roles_last_super on public.user_roles;
create trigger user_roles_last_super before delete on public.user_roles
  for each row execute function public.guard_last_super_admin();

create or replace function public.admin_list_users()
returns table (id uuid, email text, display_name text, country text, created_at timestamptz, roles public.app_role[], tier text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_support() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  return query
    select p.id, p.email, p.display_name, p.country, p.created_at,
           coalesce(array_agg(r.role) filter (where r.role is not null), '{}'), public.current_tier(p.id)
    from public.profiles p left join public.user_roles r on r.user_id = p.id
    group by p.id order by p.created_at desc;
end $$;

-- L'assistance lit les commandes et abonnements, et traite les messages.
drop policy if exists orders_read on public.orders;
create policy orders_read on public.orders for select using (user_id = auth.uid() or public.can_support());
drop policy if exists subs_read on public.subscriptions;
create policy subs_read on public.subscriptions for select using (user_id = auth.uid() or public.can_support());
drop policy if exists support_admin_select on public.support_requests;
drop policy if exists support_admin_update on public.support_requests;
create policy support_admin_select on public.support_requests for select to authenticated using (public.can_support());
create policy support_admin_update on public.support_requests for update to authenticated
  using (public.can_support()) with check (public.can_support());

-- ═══════════════════════════════ Journal des actions d'administration ═══════════════════════════════
create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  actor_email text,
  action text not null,
  target_table text not null,
  target_id text,
  details jsonb not null default '{}'
);
create index if not exists admin_audit_log_at_idx on public.admin_audit_log (at desc);
alter table public.admin_audit_log enable row level security;
-- Lecture par l'administration ; aucune écriture directe (seuls les déclencheurs et fonctions y écrivent) ; jamais modifiable.
create policy audit_read on public.admin_audit_log for select to authenticated using (public.has_role('admin'));
revoke all on public.admin_audit_log from anon;
revoke insert, update, delete, truncate on public.admin_audit_log from authenticated;
grant select on public.admin_audit_log to authenticated;
grant all on public.admin_audit_log to service_role;

create or replace function public.write_audit(p_action text, p_table text, p_target text, p_details jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.admin_audit_log (actor, actor_email, action, target_table, target_id, details)
  values (auth.uid(), (select email from public.profiles where id = auth.uid()), p_action, p_table, p_target, coalesce(p_details, '{}'));
$$;
revoke execute on function public.write_audit(text, text, text, jsonb) from public, anon, authenticated;

create or replace function public.audit_admin_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  v_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_details jsonb;
begin
  -- Les actions système (notifications de paiement) sont tracées dans order_events ;
  -- les actions d'un client sur ses propres données (suppression de compte) ne relèvent pas de ce journal.
  if auth.uid() is null or not public.is_staff() then return null; end if;
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(k, jsonb_build_object('avant', v_old -> k, 'après', v_new -> k)), '{}')
      into v_details
      from jsonb_object_keys(v_new) k
      where v_old -> k is distinct from v_new -> k and k not in ('updated_at');
    if v_details = '{}' then return null; end if;
  else
    v_details := v_row;
  end if;
  perform public.write_audit(lower(tg_op), tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'key', v_row ->> 'code', v_row ->> 'user_id'), v_details);
  return null;
end $$;
revoke execute on function public.audit_admin_change() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['user_roles', 'plan_offers', 'guides', 'promotions', 'app_settings', 'subscriptions'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_audit', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_admin_change()', t || '_audit', t);
  end loop;
end $$;

-- ═══════════════════════════════ Guides : fiches commerciales ═══════════════════════════════
alter table public.guides
  add column if not exists benefit text not null default '',
  add column if not exists contents text[] not null default '{}',
  add column if not exists audience text not null default '',
  add column if not exists pages int check (pages is null or pages between 1 and 2000),
  add column if not exists faq jsonb not null default '[]' check (jsonb_typeof(faq) = 'array');

-- ═══════════════════════════════ Réglages ═══════════════════════════════
alter table public.app_settings drop constraint if exists app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check
  check (key in ('preview_unlock_all', 'support_email', 'payment_providers', 'contact', 'manual_payment', 'seller'));
drop policy if exists settings_read on public.app_settings;
-- manual_payment (consignes de paiement manuel) et seller (identité du vendeur sur les reçus) sont destinés aux acheteurs.
create policy settings_read on public.app_settings for select
  using (key in ('preview_unlock_all', 'support_email', 'contact', 'manual_payment', 'seller') or public.has_role('admin'));

alter table public.promotions
  add column if not exists max_redemptions int check (max_redemptions is null or max_redemptions > 0);

-- ═══════════════════════════════ Commandes ═══════════════════════════════
create sequence if not exists public.receipt_seq;
grant usage, select on sequence public.receipt_seq to service_role;

alter table public.orders
  add column if not exists receipt_number bigint unique,
  add column if not exists review_reason text check (review_reason is null or review_reason in ('duplicate', 'amount_mismatch')),
  add column if not exists customer_reference text check (customer_reference is null or char_length(customer_reference) between 4 and 80),
  add column if not exists refunded_amount numeric check (refunded_amount is null or refunded_amount >= 0),
  add column if not exists refunded_at timestamptz,
  add column if not exists refund_reason text,
  add column if not exists admin_note text;
create index if not exists orders_status_idx on public.orders (status, created_at desc);
create index if not exists orders_product_idx on public.orders (user_id, kind, product_id, status);

alter table public.subscriptions
  add column if not exists note text,
  add column if not exists granted_by uuid references public.profiles (id) on delete set null;

-- Journal des transactions : chaque création et chaque changement de statut d'une commande.
create table if not exists public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  at timestamptz not null default now(),
  actor uuid,
  kind text not null,
  details jsonb not null default '{}'
);
create index if not exists order_events_order_idx on public.order_events (order_id, at);
alter table public.order_events enable row level security;
create policy order_events_staff on public.order_events for select to authenticated using (public.can_support());
revoke all on public.order_events from anon;
revoke insert, update, delete, truncate on public.order_events from authenticated;
grant select on public.order_events to authenticated;
grant all on public.order_events to service_role;

create or replace function public.log_order_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, actor, kind, details) values (new.id, auth.uid(), 'created',
      jsonb_build_object('montant', new.amount, 'devise', new.currency, 'prestataire', new.provider, 'statut', new.status));
  elsif new.status is distinct from old.status then
    insert into public.order_events (order_id, actor, kind, details) values (new.id, auth.uid(), 'status',
      jsonb_strip_nulls(jsonb_build_object('de', old.status, 'vers', new.status, 'reference', new.provider_ref)));
  end if;
  return null;
end $$;
revoke execute on function public.log_order_change() from public, anon, authenticated;
drop trigger if exists orders_log on public.orders;
create trigger orders_log after insert or update on public.orders for each row execute function public.log_order_change();

-- Exécution d'une commande confirmée : SEUL chemin vers « payée ». Atomique (verrou de ligne).
-- Appelée par le webhook (après vérification auprès du prestataire) et par la validation manuelle.
-- Ne fait jamais confiance au client : le montant et la devise confirmés doivent égaler ceux de la commande.
create or replace function public.fulfill_order(p_order uuid, p_amount numeric, p_currency text, p_provider_ref text default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  v_from timestamptz;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then return 'unknown'; end if;
  if o.status = 'paid' then return 'already_paid'; end if;
  if o.status = 'refunded' then return 'refunded'; end if;
  if o.amount <> p_amount or o.currency <> p_currency then
    update public.orders set review_reason = 'amount_mismatch' where id = o.id;
    insert into public.order_events (order_id, actor, kind, details) values (o.id, auth.uid(), 'amount_mismatch',
      jsonb_build_object('attendu', o.amount, 'devise_attendue', o.currency, 'reçu', p_amount, 'devise_reçue', p_currency));
    return 'mismatch';
  end if;

  -- Un paiement reçu est toujours honoré, même sur une commande annulée entre-temps.
  -- Deuxième achat payé du même guide : signalé pour remboursement.
  update public.orders set
    status = 'paid', paid_at = now(),
    provider_ref = coalesce(nullif(p_provider_ref, ''), provider_ref),
    receipt_number = nextval('public.receipt_seq'),
    review_reason = case when o.kind = 'guide' and exists (
        select 1 from public.orders x where x.user_id = o.user_id and x.kind = 'guide'
          and x.product_id = o.product_id and x.status = 'paid' and x.id <> o.id) then 'duplicate' end
  where id = o.id;

  if o.kind = 'subscription' and o.user_id is not null then
    -- 30 jours, ajoutés à la fin de la période en cours s'il y en a une (renouvellement anticipé).
    select max(current_period_end) into v_from from public.subscriptions
      where user_id = o.user_id and tier = o.product_id and status = 'active' and current_period_end > now();
    insert into public.subscriptions (user_id, tier, status, current_period_end, order_id, provider)
      values (o.user_id, o.product_id, 'active', coalesce(v_from, now()) + interval '30 days', o.id, o.provider);
  end if;
  return 'paid';
end $$;

create or replace function public.fail_order(p_order uuid)
returns void language sql security definer set search_path = public as $$
  update public.orders set status = 'failed' where id = p_order and status = 'pending';
$$;

revoke execute on function public.fulfill_order(uuid, numeric, text, text) from public, anon, authenticated;
revoke execute on function public.fail_order(uuid) from public, anon, authenticated;
grant execute on function public.fulfill_order(uuid, numeric, text, text) to service_role;
grant execute on function public.fail_order(uuid) to service_role;

-- Paiement manuel : le client indique la référence de sa transaction (ex. SMS Orange Money).
create or replace function public.set_order_customer_reference(p_order uuid, p_reference text)
returns void language plpgsql security definer set search_path = public as $$
declare v_ref text := btrim(coalesce(p_reference, ''));
begin
  if auth.uid() is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  if char_length(v_ref) not between 4 and 80 then
    raise exception 'La référence doit contenir entre 4 et 80 caractères.' using errcode = '22023';
  end if;
  update public.orders set customer_reference = v_ref
    where id = p_order and user_id = auth.uid() and provider = 'manual' and status = 'pending';
  if not found then raise exception 'Commande introuvable ou déjà traitée.' using errcode = 'P0002'; end if;
  insert into public.order_events (order_id, actor, kind, details)
    values (p_order, auth.uid(), 'customer_reference', jsonb_build_object('reference', v_ref));
end $$;

-- Validation d'un paiement manuel par un administrateur, après vérification sur le compte de réception.
create or replace function public.admin_confirm_manual_order(p_order uuid, p_note text)
returns text language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  r text;
  v_note text := left(btrim(coalesce(p_note, '')), 500);
begin
  if not public.has_role('admin') then raise exception 'Accès refusé' using errcode = '42501'; end if;
  if char_length(v_note) < 3 then raise exception 'Indiquez la référence du paiement vérifié.' using errcode = '22023'; end if;
  select * into o from public.orders where id = p_order;
  if not found then raise exception 'Commande introuvable' using errcode = 'P0002'; end if;
  if o.provider is distinct from 'manual' then
    raise exception 'Seules les commandes en paiement manuel se valident à la main.' using errcode = '22023';
  end if;
  r := public.fulfill_order(o.id, o.amount, o.currency, left(v_note, 120));
  if r = 'paid' then
    update public.orders set admin_note = v_note where id = o.id;
    insert into public.order_events (order_id, actor, kind, details) values (o.id, auth.uid(), 'manual_confirmed', jsonb_build_object('note', v_note));
    perform public.write_audit('confirm_manual_payment', 'orders', o.id::text, jsonb_build_object('note', v_note, 'montant', o.amount, 'devise', o.currency));
  end if;
  return r;
end $$;

-- Remboursement : enregistré ici, effectué chez le prestataire (ou à la main) par l'administrateur.
-- L'accès acheté est retiré : abonnement annulé, téléchargement du guide refusé.
create or replace function public.admin_refund_order(p_order uuid, p_amount numeric, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  v_reason text := left(btrim(coalesce(p_reason, '')), 500);
begin
  if not public.has_role('admin') then raise exception 'Accès refusé' using errcode = '42501'; end if;
  if char_length(v_reason) < 3 then raise exception 'Indiquez le motif du remboursement.' using errcode = '22023'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'Commande introuvable' using errcode = 'P0002'; end if;
  if o.status <> 'paid' then raise exception 'Seule une commande payée peut être remboursée.' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > o.amount then
    raise exception 'Montant de remboursement invalide.' using errcode = '22023';
  end if;
  update public.orders set status = 'refunded', refunded_amount = p_amount, refunded_at = now(), refund_reason = v_reason
    where id = o.id;
  update public.subscriptions set status = 'cancelled', updated_at = now() where order_id = o.id and status = 'active';
  insert into public.order_events (order_id, actor, kind, details)
    values (o.id, auth.uid(), 'refund', jsonb_build_object('montant', p_amount, 'motif', v_reason));
  perform public.write_audit('refund', 'orders', o.id::text, jsonb_build_object('montant', p_amount, 'devise', o.currency, 'motif', v_reason));
end $$;

-- Annulation d'une commande en attente (ex. paiement manuel jamais reçu).
create or replace function public.admin_cancel_order(p_order uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_reason text := left(btrim(coalesce(p_reason, '')), 500);
begin
  if not public.has_role('admin') then raise exception 'Accès refusé' using errcode = '42501'; end if;
  update public.orders set status = 'cancelled', admin_note = nullif(v_reason, '') where id = p_order and status = 'pending';
  if not found then raise exception 'Seule une commande en attente peut être annulée.' using errcode = '22023'; end if;
  perform public.write_audit('cancel_order', 'orders', p_order::text, jsonb_build_object('motif', v_reason));
end $$;

-- ═══════════════════════════════ Version pilote : accès testeurs ═══════════════════════════════
create or replace function public.admin_grant_pilot(p_user uuid, p_tier text, p_days int, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.has_role('admin') then raise exception 'Accès refusé' using errcode = '42501'; end if;
  if p_tier not in ('premium', 'family') then raise exception 'Offre invalide' using errcode = '22023'; end if;
  if p_days is null or p_days not between 1 and 90 then raise exception 'Durée invalide : de 1 à 90 jours.' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Compte introuvable' using errcode = 'P0002'; end if;
  insert into public.subscriptions (user_id, tier, status, current_period_end, provider, note, granted_by)
    values (p_user, p_tier, 'active', now() + make_interval(days => p_days), 'pilot', left(btrim(coalesce(p_note, '')), 200), auth.uid())
    returning id into v_id;
  return v_id;
end $$;

create or replace function public.admin_end_subscription(p_sub uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('admin') then raise exception 'Accès refusé' using errcode = '42501'; end if;
  update public.subscriptions set status = 'cancelled', updated_at = now() where id = p_sub and status = 'active';
  if not found then raise exception 'Abonnement introuvable ou déjà terminé.' using errcode = 'P0002'; end if;
end $$;

-- ═══════════════════════════════ Statistiques ═══════════════════════════════
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_admin boolean := public.has_role('admin');
  v_users bigint := (select count(*) from public.profiles);
  v_paying bigint := (select count(distinct user_id) from public.orders where status = 'paid' and user_id is not null);
begin
  if not public.is_staff() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', v_users,
    'onboarded', (select count(*) from public.household_preferences where onboarded),
    'recipes_published', (select count(*) from public.recipes where published),
    'recipes_demo', (select count(*) from public.recipes where editorial_status = 'demo'),
    'meal_plans', (select count(*) from public.meal_plans),
    'favorites', (select count(*) from public.favorites),
    'health_published', (select count(*) from public.health_articles where status = 'published'),
    'health_pending', (select count(*) from public.health_articles where status in ('in_review', 'approved')),
    'support_open', case when public.can_support() then (select count(*) from public.support_requests where status = 'new') end,
    'orders_paid', case when v_admin then (select count(*) from public.orders where status = 'paid') end,
    'orders_to_review', case when v_admin then (select count(*) from public.orders
        where (status = 'pending' and provider = 'manual') or (review_reason is not null and status = 'paid')) end,
    'guides_sold', case when v_admin then (select count(*) from public.orders where status = 'paid' and kind = 'guide') end,
    'active_subscriptions', case when v_admin then (select count(*) from public.subscriptions
        where status = 'active' and current_period_end > now() and provider is distinct from 'pilot') end,
    'pilot_testers', case when v_admin then (select count(distinct user_id) from public.subscriptions
        where status = 'active' and current_period_end > now() and provider = 'pilot') end,
    'paying_users', case when v_admin then v_paying end,
    'conversion_pct', case when v_admin and v_users > 0 then round(100.0 * v_paying / v_users, 1) end,
    'not_renewed_30d', case when v_admin then (select count(distinct s.user_id) from public.subscriptions s
        where s.provider is distinct from 'pilot' and s.status <> 'cancelled'
          and s.current_period_end between now() - interval '30 days' and now()
          and public.current_tier(s.user_id) = 'free') end,
    'refunds', case when v_admin then (select count(*) from public.orders where status = 'refunded') end,
    'revenue_xof', case when v_admin then (select coalesce(sum(amount), 0) from public.orders where status = 'paid' and currency = 'XOF') end,
    'revenue_xaf', case when v_admin then (select coalesce(sum(amount), 0) from public.orders where status = 'paid' and currency = 'XAF') end,
    'revenue_eur', case when v_admin then (select coalesce(sum(amount), 0) from public.orders where status = 'paid' and currency = 'EUR') end
  );
end $$;

-- ═══════════════════════════════ Droits d'exécution ═══════════════════════════════
revoke execute on function public.can_support() from public, anon;
grant execute on function public.can_support() to authenticated;
revoke execute on function public.guard_last_super_admin() from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array[
    'set_order_customer_reference(uuid, text)', 'admin_confirm_manual_order(uuid, text)', 'admin_refund_order(uuid, numeric, text)',
    'admin_cancel_order(uuid, text)', 'admin_grant_pilot(uuid, text, int, text)', 'admin_end_subscription(uuid)',
    'admin_stats()', 'admin_list_users()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
