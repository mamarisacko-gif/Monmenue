-- Phase 3 : nouveaux rôles d'administration.
-- Fichier séparé : une valeur ajoutée à un type énuméré ne peut être utilisée qu'après validation
-- de la transaction qui l'ajoute.
alter type public.app_role add value if not exists 'super_admin';
alter type public.app_role add value if not exists 'support';
