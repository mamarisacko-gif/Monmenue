-- Suites du conseiller de sécurité Supabase.
-- Fonctions de trigger : chemin de recherche figé.
alter function public.guard_health_article() set search_path = public;
alter function public.guard_health_insert() set search_path = public;
-- handle_new_user n'est appelée que par le trigger sur auth.users : aucun appel direct via l'API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
-- Les fonctions has_role, is_staff, can_edit_catalog, can_edit_health, is_family_member et
-- can_access_recipe restent exécutables : les politiques RLS les appellent avec le rôle de
-- l'utilisateur, et elles ne renseignent que sur l'utilisateur qui appelle.
-- admin_stats, admin_list_users, transition_health_article vérifient le rôle en interne ;
-- export_my_data et delete_my_account n'agissent que sur auth.uid().
