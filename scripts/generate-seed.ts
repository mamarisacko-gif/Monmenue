/**
 * Génère supabase/seed.sql à partir des données de démonstration TypeScript.
 * Usage : npm run seed:generate
 */
import { writeFileSync } from 'node:fs';
import { DEMO_RECIPES } from '../src/data/recipes';
import { INGREDIENTS } from '../src/data/ingredients';
import { CUISINES, COUNTRIES } from '../src/data/reference';
import { DEFAULT_GUIDES } from '../src/data/guides';
import { DEFAULT_OFFERS } from '../src/lib/entitlements';
import { SEED_HEALTH_ARTICLES } from '../src/data/health';

/** Valeur JSON (tableau compris) à insérer dans une colonne jsonb. */
class Json { constructor(readonly value: unknown) {} }
const q = (v: unknown): string => {
  if (v === null || v === undefined) return 'null';
  if (v instanceof Json) return `${q(JSON.stringify(v.value))}::jsonb`;
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (Array.isArray(v)) return v.length ? `array[${v.map(q).join(', ')}]::text[]` : `'{}'::text[]`;
  if (typeof v === 'object') return `${q(JSON.stringify(v))}::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
};
const row = (vals: unknown[]) => `(${vals.map(q).join(', ')})`;

const out: string[] = [
  '-- Données de DÉMONSTRATION générées par scripts/generate-seed.ts — ne pas modifier à la main.',
  '-- Les recettes ont le statut éditorial « demo » jusqu’à validation.',
  'begin;',
];

out.push(`insert into public.countries (code, name, currency, pricing_zone) values\n${COUNTRIES.map((c) => row([c.code, c.name, c.currency, c.zone])).join(',\n')}\non conflict (code) do nothing;`);
out.push(`insert into public.cuisines (id, label, countries, sort_order) values\n${CUISINES.map((c, i) => row([c.id, c.label, c.countries, i])).join(',\n')}\non conflict (id) do nothing;`);
out.push(`insert into public.ingredients (id, name, category, kind, allergens, may_contain, staple) values\n${INGREDIENTS.map((i) => row([i.id, i.name, i.category, i.kind, i.allergens ?? [], i.mayContain ?? [], Boolean(i.staple)])).join(',\n')}\non conflict (id) do nothing;`);
out.push(`insert into public.recipes (id, name, country, cuisine_id, category, slots, description, servings, prep_minutes, cook_minutes, difficulty, cost_level, tags, is_free, editorial_status, published, equipment, author_name) values\n${DEMO_RECIPES.map((r) => row([r.id, r.name, r.country, r.cuisine, r.category, r.slots, r.description, r.servings, r.prepMinutes, r.cookMinutes, r.difficulty, r.costLevel, r.tags, r.free, 'demo', true, r.equipment ?? [], r.authorName ?? null])).join(',\n')}\non conflict (id) do nothing;`);
out.push(`insert into public.recipe_ingredients (recipe_id, position, ingredient_id, quantity, unit, optional) values\n${DEMO_RECIPES.flatMap((r) => r.ingredients.map((i, p) => row([r.id, p, i.ingredientId, i.quantity, i.unit, Boolean(i.optional)]))).join(',\n')}\non conflict do nothing;`);
out.push(`insert into public.recipe_steps (recipe_id, position, body) values\n${DEMO_RECIPES.flatMap((r) => r.steps.map((s, p) => row([r.id, p, s]))).join(',\n')}\non conflict do nothing;`);
out.push(`insert into public.guides (id, title, subtitle, description, highlights, extract_title, extract_body, extract_is_demo, price_fcfa, price_eur, cover, storage_path, published, exclusive_family, benefit, contents, audience, pages, faq) values\n${DEFAULT_GUIDES.map((g) => row([g.id, g.title, g.subtitle, g.description, g.highlights, g.extract.title, g.extract.body, g.extract.isDemo, g.priceFcfa, g.priceEur, g.cover, null, g.published, g.exclusiveFamily, g.benefit, g.contents, g.audience, g.pages, new Json(g.faq)])).join(',\n')}\non conflict (id) do nothing;`);
// Phase 3 : complète les fiches commerciales des guides déjà en base, sans écraser ce qu'un administrateur a saisi.
out.push(DEFAULT_GUIDES.map((g) => `update public.guides set benefit = ${q(g.benefit)}, contents = ${q(g.contents)}, audience = ${q(g.audience)}, faq = ${q(new Json(g.faq))} where id = ${q(g.id)} and benefit = '' and audience = '' and cardinality(contents) = 0 and faq = '[]'::jsonb;`).join('\n'));
out.push(`insert into public.plan_offers (id, name, tagline, features, price_fcfa, price_eur) values\n${DEFAULT_OFFERS.map((o) => row([o.id, o.name, o.tagline, o.features, o.priceFcfa, o.priceEur])).join(',\n')}\non conflict (id) do nothing;`);
out.push(`insert into public.app_settings (key, value) values ('preview_unlock_all', 'false'::jsonb) on conflict (key) do nothing;`);
out.push(`insert into public.health_articles (section, kind, title, summary, body, author_name, author_qualification, sources) values\n${SEED_HEALTH_ARTICLES.map((a) => row([a.section, a.kind, a.title, a.summary, a.body, a.authorName, a.authorQualification, a.sources])).join(',\n')};`);
out.push('commit;');

writeFileSync(new URL('../supabase/seed.sql', import.meta.url), out.join('\n\n') + '\n');
console.log(`seed.sql : ${DEMO_RECIPES.length} recettes, ${INGREDIENTS.length} ingrédients, ${DEFAULT_GUIDES.length} guides.`);
