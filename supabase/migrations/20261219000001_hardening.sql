-- ════════════════════════════════════════════════════════════════════════════
-- MonMenu — durcissement avant mise en ligne (audit OWASP Top 10:2025)
-- ════════════════════════════════════════════════════════════════════════════

-- OWASP-A08-001 : un utilisateur ne peut modifier que les colonnes prévues de son profil.
-- L'adresse e-mail (recopiée de auth.users), les dates d'acceptation des conditions
-- et les horodatages de création ne sont plus modifiables par le client.
revoke update on public.profiles from anon, authenticated;
grant update (display_name, country, language, marketing_consent, updated_at) on public.profiles to authenticated;

-- OWASP-A06-001 : une commande ne peut ouvrir qu'un seul abonnement, même si deux
-- notifications de paiement valides arrivent en même temps.
create unique index if not exists subscriptions_order_unique on public.subscriptions (order_id) where order_id is not null;

-- OWASP-A10-002 : des métadonnées d'inscription mal formées ne bloquent plus la création du compte.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  c text := upper(coalesce(meta->>'country', ''));
  l text := lower(coalesce(meta->>'language', ''));
  terms boolean := coalesce(meta->>'terms_accepted', '') = 'true';
  privacy boolean := coalesce(meta->>'privacy_accepted', '') = 'true';
begin
  if c !~ '^[A-Z]{2}$' then c := 'ML'; end if;
  if l not in ('fr', 'en') then l := 'fr'; end if;
  insert into public.profiles (id, email, country, language, terms_accepted_at, privacy_accepted_at, marketing_consent)
  values (new.id, new.email, c, l,
          case when terms then now() end,
          case when privacy then now() end,
          coalesce(meta->>'marketing_consent', '') = 'true');
  insert into public.household_preferences (user_id) values (new.id);
  insert into public.notification_preferences (user_id) values (new.id);
  if terms then
    insert into public.consent_events (user_id, kind, granted) values (new.id, 'terms', true), (new.id, 'privacy', true);
  end if;
  return new;
end $$;
