import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Client Supabase côté navigateur. Seules l'URL du projet et la clé PUBLIQUE (anon) sont utilisées :
 * elles sont conçues pour être exposées, la sécurité reposant sur les politiques RLS.
 * La clé « service_role » ne doit JAMAIS apparaître dans le frontend.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, flowType: 'pkce', detectSessionInUrl: true } }) : null;

export const isSupabaseConfigured = Boolean(supabase);

/** URL publique d'une photo de recette stockée dans le bucket « recipe-photos ». */
export function photoPublicUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//.test(path) || path.startsWith('data:')) return path;
  if (!supabase) return undefined;
  return supabase.storage.from('recipe-photos').getPublicUrl(path).data.publicUrl;
}

export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<{ data?: T; error?: string; code?: string }> {
  if (!supabase) return { error: 'Serveur non configuré.', code: 'NOT_CONFIGURED' };
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let message = error.message;
    let code: string | undefined;
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        const j = await ctx.json();
        message = j.error ?? message;
        code = j.code;
      }
    } catch {
      /* corps illisible */
    }
    return { error: message, code };
  }
  return { data: data as T };
}
