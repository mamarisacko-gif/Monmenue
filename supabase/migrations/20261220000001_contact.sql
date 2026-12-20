-- Phase 1 : contact réel.
-- 1. Réglage « contact » (WhatsApp, e-mail, ville, pays, délai de réponse) saisi par l'administrateur, lisible par tous
--    puisqu'il s'affiche sur la page Contact.
-- 2. Table support_requests : messages du formulaire de contact. Tout le monde peut écrire (avec bornes et limite
--    d'envoi), seul l'administrateur peut lire et traiter.

alter table public.app_settings drop constraint if exists app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check
  check (key in ('preview_unlock_all', 'support_email', 'payment_providers', 'contact'));

drop policy if exists settings_read on public.app_settings;
create policy settings_read on public.app_settings for select
  using (key in ('preview_unlock_all', 'support_email', 'contact') or public.has_role('admin'));

create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  reply_to text not null check (char_length(btrim(reply_to)) between 3 and 120),
  topic text not null check (topic in ('question', 'compte', 'abonnement', 'contenu', 'partenariat', 'autre')),
  message text not null check (char_length(btrim(message)) between 10 and 2000),
  consent_at timestamptz not null,
  status text not null default 'new' check (status in ('new', 'done'))
);
create index if not exists support_requests_created_idx on public.support_requests (created_at desc);
create index if not exists support_requests_reply_idx on public.support_requests (lower(reply_to), created_at desc);

alter table public.support_requests enable row level security;

-- Écriture : visiteurs et membres. Un membre ne peut pas se faire passer pour un autre ; le statut part toujours de « new ».
create policy support_insert on public.support_requests for insert to anon, authenticated
  with check (status = 'new' and (user_id is null or user_id = auth.uid()));
-- Lecture et traitement : administrateur uniquement.
create policy support_admin_select on public.support_requests for select to authenticated using (public.has_role('admin'));
create policy support_admin_update on public.support_requests for update to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));
create policy support_admin_delete on public.support_requests for delete to authenticated using (public.has_role('admin'));

-- Limite d'envoi (anti-abus) : 3 messages par heure pour une même adresse de réponse, 30 messages en 10 minutes au total.
create or replace function public.support_requests_rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  new.status := 'new';
  if (select count(*) from public.support_requests
        where lower(reply_to) = lower(new.reply_to) and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.support_requests where created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Trop de messages envoyés en peu de temps' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.support_requests_rate_limit() from public, anon, authenticated;

drop trigger if exists support_requests_rate_limit on public.support_requests;
create trigger support_requests_rate_limit before insert on public.support_requests
  for each row execute function public.support_requests_rate_limit();

-- Droits de table (les nouveaux projets Supabase n'en donnent aucun par défaut). La RLS fait le reste.
revoke all on public.support_requests from anon, authenticated;
grant insert on public.support_requests to anon, authenticated;
grant select, update, delete on public.support_requests to authenticated;
