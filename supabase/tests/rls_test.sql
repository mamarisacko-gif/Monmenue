-- Tests des permissions : chaque bloc échoue (exception) si une règle n'est pas respectée.
\set ON_ERROR_STOP on
set client_min_messages = warning;

-- Comptes de test
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', '{"country":"SN","terms_accepted":true,"privacy_accepted":true}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local', '{}'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@test.local', '{}'),
  ('00000000-0000-0000-0000-0000000000ed', 'editor@test.local', '{}'),
  ('00000000-0000-0000-0000-0000000000e1', 'reviewer1@test.local', '{}'),
  ('00000000-0000-0000-0000-0000000000e2', 'reviewer2@test.local', '{}');
insert into public.user_roles (user_id, role) values
  ('00000000-0000-0000-0000-0000000000ad', 'admin'),
  ('00000000-0000-0000-0000-0000000000ed', 'culinary_editor'),
  ('00000000-0000-0000-0000-0000000000e1', 'health_reviewer'),
  ('00000000-0000-0000-0000-0000000000e2', 'health_reviewer');

\o /dev/null
create or replace function pg_temp.act(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), false);
end $$;

-- 1. Le déclencheur crée profil, préférences et consentements.
do $$ begin
  assert (select country from public.profiles where email = 'alice@test.local') = 'SN', 'profil non créé';
  assert (select count(*) from public.household_preferences) = 6, 'préférences non créées';
  assert (select count(*) from public.consent_events where user_id = '00000000-0000-0000-0000-00000000000a') = 2, 'consentements non journalisés';
end $$;

-- 2. Isolation des données personnelles entre utilisateurs.
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
set role authenticated;
insert into public.favorites (user_id, recipe_id) values ('00000000-0000-0000-0000-00000000000a', 'garba');
insert into public.meal_plans (id, user_id, name, start_date, days, household_size) values ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000a', 'Semaine', '2027-01-04', 7, 4);
insert into public.meal_plan_items (plan_id, date, slot, recipe_id) values ('11111111-1111-1111-1111-111111111111', '2027-01-04', 'lunch', 'garba');
update public.household_preferences set household_size = 6 where user_id = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  begin
    insert into public.favorites (user_id, recipe_id) values ('00000000-0000-0000-0000-00000000000b', 'garba');
    raise exception 'ÉCHEC : écriture dans les favoris d''un autre utilisateur';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000a', 'admin');
    raise exception 'ÉCHEC : auto-attribution d''un rôle';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.orders (user_id, kind, product_id, amount, currency, status) values ('00000000-0000-0000-0000-00000000000a', 'guide', 'menus-africains-30j', 0, 'XOF', 'paid');
    raise exception 'ÉCHEC : un client a pu créer une commande payée';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.subscriptions (user_id, tier, current_period_end) values ('00000000-0000-0000-0000-00000000000a', 'family', now() + interval '1 year');
    raise exception 'ÉCHEC : un client a pu s''attribuer un abonnement';
  exception when insufficient_privilege then null; end;
  begin
    update public.household_preferences set household_size = 99 where user_id = '00000000-0000-0000-0000-00000000000a';
    raise exception 'ÉCHEC : validation serveur de la taille du foyer';
  exception when check_violation then null; end;
  begin
    update public.notification_preferences set channels = '{"email": true}' where user_id = '00000000-0000-0000-0000-00000000000a';
    raise exception 'ÉCHEC : notification activée sans consentement';
  exception when check_violation then null; end;
end $$;
update public.notification_preferences set consent_given_at = now(), channels = '{"in_app": true, "email": false, "push": false, "whatsapp": false}' where user_id = '00000000-0000-0000-0000-00000000000a';
reset role;

select pg_temp.act('00000000-0000-0000-0000-00000000000b');
set role authenticated;
do $$ begin
  assert (select count(*) from public.favorites) = 0, 'ÉCHEC : Bob voit les favoris d''Alice';
  assert (select count(*) from public.meal_plans) = 0, 'ÉCHEC : Bob voit les menus d''Alice';
  assert (select count(*) from public.meal_plan_items) = 0, 'ÉCHEC : Bob voit les repas d''Alice';
  assert (select count(*) from public.profiles) = 1, 'ÉCHEC : Bob voit d''autres profils';
  assert (select count(*) from public.household_preferences) = 1, 'ÉCHEC : préférences visibles';
  -- Offre gratuite : fiches visibles, contenu complet uniquement pour les recettes gratuites.
  assert (select count(*) from public.recipes) = 60, 'catalogue public incomplet';
  assert (select count(distinct recipe_id) from public.recipe_steps) = (select count(*) from public.recipes where is_free), 'ÉCHEC : étapes premium visibles par un compte gratuit';
  assert (select count(*) from public.health_articles) = 0, 'ÉCHEC : brouillons santé visibles par le public';
end $$;
reset role;

-- 3. Un abonnement actif (créé côté serveur) débloque le catalogue complet.
insert into public.subscriptions (user_id, tier, current_period_end) values ('00000000-0000-0000-0000-00000000000b', 'premium', now() + interval '30 days');
set role authenticated;
do $$ begin
  begin
    perform public.current_tier('00000000-0000-0000-0000-0000000000ad');
    raise exception 'ÉCHEC : current_tier appelable par un client';
  exception when insufficient_privilege then null; end;
  assert (select count(distinct recipe_id) from public.recipe_steps) = 60, 'catalogue complet non débloqué';
end $$;
reset role;

-- 4. Anonyme : lecture du catalogue public seulement.
select pg_temp.act(null);
set role anon;
do $$ begin
  assert (select count(*) from public.recipes) = 60, 'catalogue anonyme';
  -- Aucun droit sur ces tables pour un visiteur : refus d'accès (ou, à défaut, aucune ligne).
  begin
    assert (select count(*) from public.profiles) = 0, 'ÉCHEC : profils visibles anonymement';
  exception when insufficient_privilege then null; end;
  begin
    assert (select count(*) from public.orders) = 0, 'ÉCHEC : commandes visibles';
  exception when insufficient_privilege then null; end;
  begin
    perform public.export_my_data();
    raise exception 'ÉCHEC : export anonyme possible';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 5. Éditeur culinaire : recettes oui, santé et utilisateurs non.
select pg_temp.act('00000000-0000-0000-0000-0000000000ed');
set role authenticated;
update public.recipes set description = 'Description relue' where id = 'garba';
do $$ begin
  assert (select count(*) from public.health_articles) = 0, 'ÉCHEC : l''éditeur culinaire voit les brouillons santé';
  begin
    perform public.admin_list_users();
    raise exception 'ÉCHEC : l''éditeur liste les utilisateurs';
  exception when insufficient_privilege then null; end;
  begin
    update public.plan_offers set price_fcfa = 1 where id = 'premium';
    if found then raise exception 'ÉCHEC : l''éditeur modifie les tarifs'; end if;
  end;
end $$;
reset role;

-- 6. Circuit éditorial santé.
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
insert into public.health_articles (id, section, title, body, author_name, author_qualification, sources)
values ('22222222-2222-2222-2222-222222222222', 'equilibre', 'Article test', 'Contenu', 'Relecteur 1', 'Pharmacien', array['OMS']);
do $$ begin
  begin
    update public.health_articles set status = 'published' where id = '22222222-2222-2222-2222-222222222222';
    raise exception 'ÉCHEC : publication directe sans circuit';
  exception when raise_exception then
    if sqlerrm like 'ÉCHEC%' then raise; end if;
  end;
  perform public.transition_health_article('22222222-2222-2222-2222-222222222222', 'in_review', 'Prêt');
  begin
    perform public.transition_health_article('22222222-2222-2222-2222-222222222222', 'approved', '');
    raise exception 'ÉCHEC : l''auteur a approuvé son propre article';
  exception when insufficient_privilege then null; end;
  begin
    update public.health_articles set body = 'Modifié en révision' where id = '22222222-2222-2222-2222-222222222222';
    raise exception 'ÉCHEC : modification hors brouillon';
  exception when raise_exception then
    if sqlerrm like 'ÉCHEC%' then raise; end if;
  end;
end $$;
reset role;

select pg_temp.act('00000000-0000-0000-0000-0000000000e2');
set role authenticated;
do $$ begin
  begin
    perform public.transition_health_article('22222222-2222-2222-2222-222222222222', 'published', '');
    raise exception 'ÉCHEC : publication sans approbation';
  exception when raise_exception then
    if sqlerrm like 'ÉCHEC%' then raise; end if;
  end;
  perform public.transition_health_article('22222222-2222-2222-2222-222222222222', 'approved', 'Relu');
  perform public.transition_health_article('22222222-2222-2222-2222-222222222222', 'published', '');
  assert (select status from public.health_articles where id = '22222222-2222-2222-2222-222222222222') = 'published';
  assert (select count(*) from public.editorial_reviews where article_id = '22222222-2222-2222-2222-222222222222') = 3, 'historique incomplet';
end $$;
reset role;

select pg_temp.act('00000000-0000-0000-0000-00000000000b');
set role authenticated;
do $$ begin
  assert (select count(*) from public.health_articles) = 1, 'article publié invisible';
  assert (select reviewed_at is not null and published_at is not null from public.health_articles), 'dates manquantes';
end $$;
reset role;

-- 7. Administrateur : statistiques, rôles, tarifs.
select pg_temp.act('00000000-0000-0000-0000-0000000000ad');
set role authenticated;
update public.plan_offers set price_eur = 2.99 where id = 'premium';
insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000b', 'culinary_editor');
do $$ begin
  assert (public.admin_stats()->>'users')::int = 6, 'stats';
  assert (select count(*) from public.admin_list_users()) = 6, 'liste utilisateurs';
end $$;
reset role;

-- 8. Export et suppression de compte (commandes anonymisées).
insert into public.orders (user_id, user_email, kind, product_id, amount, currency, status) values ('00000000-0000-0000-0000-00000000000a', 'alice@test.local', 'guide', 'menus-africains-30j', 2500, 'XOF', 'paid');
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
set role authenticated;
do $$ declare d jsonb; begin
  d := public.export_my_data();
  assert jsonb_array_length(d->'favorites') = 1, 'export favoris';
  assert jsonb_array_length(d->'meal_plans') = 1, 'export menus';
  assert jsonb_array_length(d->'orders') = 1, 'export commandes';
end $$;
select public.delete_my_account();
reset role;
do $$ begin
  assert not exists (select 1 from public.profiles where email = 'alice@test.local'), 'profil non supprimé';
  assert not exists (select 1 from public.meal_plans where user_id = '00000000-0000-0000-0000-00000000000a'), 'menus non supprimés';
  assert (select count(*) from public.orders where user_id is null and user_email is null) = 1, 'commande non anonymisée';
end $$;

-- 9. Durcissement : colonnes du profil protégées, un seul abonnement par commande.
select pg_temp.act('00000000-0000-0000-0000-00000000000b');
set role authenticated;
update public.profiles set country = 'SN', language = 'fr' where id = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  begin
    update public.profiles set email = 'pirate@test.local' where id = '00000000-0000-0000-0000-00000000000b';
    raise exception 'email modifiable';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
do $$ declare o uuid; begin
  assert (select country from public.profiles where id = '00000000-0000-0000-0000-00000000000b') = 'SN', 'pays non modifiable';
  insert into public.orders (user_id, kind, product_id, amount, currency, status) values ('00000000-0000-0000-0000-00000000000b', 'subscription', 'premium', 1500, 'XOF', 'paid') returning id into o;
  insert into public.subscriptions (user_id, tier, current_period_end, order_id) values ('00000000-0000-0000-0000-00000000000b', 'premium', now() + interval '30 days', o);
  begin
    insert into public.subscriptions (user_id, tier, current_period_end, order_id) values ('00000000-0000-0000-0000-00000000000b', 'premium', now() + interval '60 days', o);
    raise exception 'double abonnement';
  exception when unique_violation then null;
  end;
end $$;
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000ee', 'meta@test.local', '{"country":"fr","terms_accepted":"oui","language":"xx"}');
do $$ begin
  assert (select country from public.profiles where id = '00000000-0000-0000-0000-0000000000ee') = 'FR', 'pays normalisé';
  assert (select terms_accepted_at is null from public.profiles where id = '00000000-0000-0000-0000-0000000000ee'), 'conditions';
end $$;

-- 10. Contact : tout le monde écrit, seul l'administrateur lit ; bornes et limite d'envoi.
select pg_temp.act(null);
set role anon;
insert into public.support_requests (name, reply_to, topic, message, consent_at) values ('Awa', 'awa@test.local', 'question', 'Bonjour, une question sur les menus.', now());
do $$ begin
  assert (select count(*) from public.app_settings where key = 'contact') = 0, 'lecture contact';
  begin
    perform 1 from public.support_requests;
    raise exception 'lecture des messages par un visiteur';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.support_requests (name, reply_to, topic, message, consent_at) values ('X', 'x@test.local', 'question', 'court', now());
    raise exception 'message trop court accepté';
  exception when check_violation then null;
  end;
  begin
    insert into public.support_requests (name, reply_to, topic, message, consent_at, status) values ('X', 'x@test.local', 'question', 'Message assez long pour passer.', now(), 'done');
  exception when others then null;
  end;
end $$;
insert into public.support_requests (name, reply_to, topic, message, consent_at) values ('Awa', 'AWA@test.local', 'question', 'Deuxième message de test.', now());
insert into public.support_requests (name, reply_to, topic, message, consent_at) values ('Awa', 'awa@test.local', 'question', 'Troisième message de test.', now());
do $$ begin
  begin
    insert into public.support_requests (name, reply_to, topic, message, consent_at) values ('Awa', 'awa@test.local', 'question', 'Quatrième message de test.', now());
    raise exception 'limite d envoi non appliquée';
  exception when raise_exception then
    if sqlerrm not like 'Trop de messages%' then raise; end if;
  end;
end $$;
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000b');
set role authenticated;
do $$ begin
  assert (select count(*) from public.support_requests) = 0, 'un membre lit les messages';
  begin
    insert into public.support_requests (user_id, name, reply_to, topic, message, consent_at) values ('00000000-0000-0000-0000-0000000000ad', 'Usurpation', 'b@test.local', 'autre', 'Je me fais passer pour un autre.', now());
    raise exception 'usurpation acceptée';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select pg_temp.act('00000000-0000-0000-0000-0000000000ad');
set role authenticated;
insert into public.app_settings (key, value) values ('contact', '{"city":"Bamako","country":"Mali","whatsapp":"","email":"","responseTime":""}');
update public.support_requests set status = 'done' where reply_to = 'awa@test.local';
do $$ begin
  assert (select count(*) from public.support_requests) = 4, 'administrateur : messages invisibles';
  assert (select count(*) from public.support_requests where status = 'done') = 2, 'traitement';
  assert (select count(*) from public.support_requests where status = 'new') = 2, 'statut forcé à new';
end $$;
reset role;
select pg_temp.act(null);
set role anon;
do $$ begin assert (select count(*) from public.app_settings where key = 'contact') = 1, 'contact public illisible'; end $$;
reset role;

-- ───────────── Phase 2 : frigo, notes personnelles, nouvelles préférences ─────────────
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000c1', 'carla@test.local', '{"country":"CI","terms_accepted":true,"privacy_accepted":true}');
select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
set role authenticated;
insert into public.pantry_items (user_id, ingredient_id, quantity, unit, expires_on) values ('00000000-0000-0000-0000-0000000000c1', 'riz_brise', 2, 'kg', current_date + 2);
insert into public.recipe_notes (user_id, recipe_id, rating, note) values ('00000000-0000-0000-0000-0000000000c1', 'garba', 5, 'Un peu moins de piment.');
update public.household_preferences set allergies = '{arachides}', equipment = '{four}', meal_slots = '{lunch,dinner}', plan_days = 30, skill_level = 'debutant'
  where user_id = '00000000-0000-0000-0000-0000000000c1';
do $$ begin
  assert (select count(*) from public.pantry_items) = 1, 'frigo : propre ligne invisible';
  assert (select rating from public.recipe_notes where recipe_id = 'garba') = 5, 'note invisible';
  begin
    insert into public.recipe_notes (user_id, recipe_id, rating) values ('00000000-0000-0000-0000-0000000000c1', 'mafe', 6);
    raise exception 'note hors bornes acceptée';
  exception when check_violation then null;
  end;
  begin
    update public.household_preferences set allergies = '{poussiere}' where user_id = '00000000-0000-0000-0000-0000000000c1';
    raise exception 'allergène inconnu accepté';
  exception when check_violation then null;
  end;
  assert (select jsonb_array_length(public.export_my_data() -> 'pantry_items')) = 1, 'export : frigo absent';
  assert (select jsonb_array_length(public.export_my_data() -> 'recipe_notes')) = 1, 'export : notes absentes';
end $$;
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000b');
set role authenticated;
do $$ begin
  assert (select count(*) from public.pantry_items) = 0, 'frigo d’un autre membre lisible';
  assert (select count(*) from public.recipe_notes) = 0, 'notes d’un autre membre lisibles';
  begin
    insert into public.pantry_items (user_id, ingredient_id) values ('00000000-0000-0000-0000-0000000000c1', 'oignon');
    raise exception 'écriture dans le frigo d’un autre acceptée';
  exception when insufficient_privilege then null;
  end;
  update public.recipe_notes set note = 'piraté' where user_id = '00000000-0000-0000-0000-0000000000c1';
  delete from public.pantry_items where user_id = '00000000-0000-0000-0000-0000000000c1';
end $$;
reset role;
do $$ begin
  assert (select note from public.recipe_notes where user_id = '00000000-0000-0000-0000-0000000000c1' and recipe_id = 'garba') = 'Un peu moins de piment.', 'note modifiée par un autre';
  assert (select count(*) from public.pantry_items where user_id = '00000000-0000-0000-0000-0000000000c1') = 1, 'frigo supprimé par un autre';
  assert (select count(*) from public.ingredients where category = 'viandes_poissons') = 0, 'ancien rayon restant';
  assert (select count(*) from public.recipes where is_free and cuisine_id = 'afrique_centrale') >= 3, 'moins de 3 recettes gratuites';
end $$;
select pg_temp.act(null);
set role anon;
do $$ begin
  begin
    perform 1 from public.pantry_items;
    raise exception 'frigo lisible sans compte';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

\o
select 'Tous les tests SQL/RLS sont passés' as resultat;
