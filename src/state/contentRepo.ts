import type {
  AuditEntry, EditorialReview, Guide, HealthArticle, HealthStatus, Ingredient, ManualPaymentSettings, Order, OrderEvent, PlanOffer,
  Promotion, Recipe, Role, SellerSettings, Subscription, Unit,
} from '../lib/types';
import { DEMO_RECIPES } from '../data/recipes';
import { INGREDIENTS } from '../data/ingredients';
import { DEFAULT_GUIDES } from '../data/guides';
import { SEED_HEALTH_ARTICLES } from '../data/health';
import { DEFAULT_OFFERS } from '../lib/entitlements';
import { canTransition } from '../lib/permissions';
import { photoPublicUrl, supabase } from '../lib/supabase';
import { uid } from '../lib/util';
import { SUPPORT_LIMITS, type ContactSettings, type SupportRequest, type SupportRequestInput } from '../lib/contact';

export interface NotificationTemplate {
  id: string;
  topic: 'daily_menu' | 'weekly_plan' | 'shopping' | 'new_recipe' | 'education';
  channel: 'in_app' | 'push' | 'email' | 'whatsapp';
  title: string;
  body: string;
  active: boolean;
}

export interface AdminUser {
  id: string;
  email: string;
  displayName: string | null;
  country: string;
  createdAt: string;
  roles: Role[];
  tier: string;
}

export interface AppSettings {
  /** Version pilote : toutes les fonctionnalités débloquées pour tous, le temps des tests. */
  previewUnlockAll: boolean;
  contact?: ContactSettings;
  manualPayment?: ManualPaymentSettings;
  seller?: SellerSettings;
}

export type SettingKey = 'preview_unlock_all' | 'manual_payment' | 'seller';

export interface ContentSnapshot {
  recipes: Recipe[];
  ingredients: Ingredient[];
  guides: Guide[];
  health: HealthArticle[];
  offers: PlanOffer[];
  settings: AppSettings;
}

export interface Actor {
  id: string;
  name: string;
  roles: Role[];
}

/** Interface commune : stockage local (démonstration) ou Supabase (production). */
export interface ContentRepo {
  mode: 'local' | 'supabase';
  load(): Promise<ContentSnapshot>;
  saveRecipe(r: Recipe): Promise<void>;
  deleteRecipe(id: string): Promise<void>;
  saveIngredient(i: Ingredient): Promise<void>;
  saveGuide(g: Guide): Promise<void>;
  saveOffer(o: PlanOffer): Promise<void>;
  saveHealth(a: HealthArticle, actor: Actor): Promise<HealthArticle>;
  deleteHealth(id: string): Promise<void>;
  transitionHealth(id: string, to: HealthStatus, comment: string, actor: Actor): Promise<void>;
  listReviews(articleId: string): Promise<EditorialReview[]>;
  listPromotions(): Promise<Promotion[]>;
  savePromotion(p: Promotion): Promise<void>;
  deletePromotion(id: string): Promise<void>;
  listTemplates(): Promise<NotificationTemplate[]>;
  saveTemplate(t: NotificationTemplate): Promise<void>;
  deleteTemplate(id: string): Promise<void>;
  listOrders(): Promise<Order[]>;
  listOrderEvents(orderId: string): Promise<OrderEvent[]>;
  confirmManualOrder(orderId: string, note: string): Promise<string>;
  refundOrder(orderId: string, amount: number, reason: string): Promise<void>;
  cancelOrder(orderId: string, reason: string): Promise<void>;
  listSubscriptions(): Promise<Subscription[]>;
  grantPilot(userId: string, tier: 'premium' | 'family', days: number, note: string): Promise<void>;
  endSubscription(id: string): Promise<void>;
  listAudit(): Promise<AuditEntry[]>;
  listUsers(): Promise<AdminUser[]>;
  setRole(userId: string, role: Role, enabled: boolean): Promise<void>;
  setSetting(key: SettingKey, value: boolean | ManualPaymentSettings | SellerSettings): Promise<void>;
  saveContact(c: ContactSettings): Promise<void>;
  /** Formulaire de contact : enregistré côté serveur (table support_requests), jamais simulé. */
  sendSupportRequest(r: SupportRequestInput): Promise<void>;
  listSupportRequests(): Promise<SupportRequest[]>;
  setSupportRequestStatus(id: string, status: SupportRequest['status']): Promise<void>;
  stats(): Promise<Record<string, number | null>>;
  uploadPhoto(file: File, recipeId: string): Promise<string>;
  uploadGuidePdf(file: File, guideId: string): Promise<string>;
}

// ═══════════════════════════════ Mode local ═══════════════════════════════

const LS_KEY = 'monmenu.content.v1';

interface LocalOverlay {
  recipes?: Recipe[];
  ingredients?: Ingredient[];
  guides?: Guide[];
  health?: HealthArticle[];
  reviews?: EditorialReview[];
  offers?: PlanOffer[];
  promotions?: Promotion[];
  templates?: NotificationTemplate[];
  settings?: AppSettings;
}

function readOverlay(): LocalOverlay {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? '{}');
  } catch {
    return {};
  }
}
function writeOverlay(o: LocalOverlay) {
  localStorage.setItem(LS_KEY, JSON.stringify(o));
}
function patch<K extends keyof LocalOverlay>(key: K, fn: (v: NonNullable<LocalOverlay[K]>) => NonNullable<LocalOverlay[K]>, fallback: NonNullable<LocalOverlay[K]>) {
  const o = readOverlay();
  o[key] = fn((o[key] ?? fallback) as NonNullable<LocalOverlay[K]>);
  writeOverlay(o);
}
const upsert = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]);

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

/**
 * Catalogue intégré à l'application : affiché immédiatement au premier chargement (réseau lent,
 * hors connexion) en attendant la réponse du serveur, pour qu'aucune page ne reste blanche.
 */
export function bundledSnapshot(): ContentSnapshot {
  return {
    recipes: DEMO_RECIPES,
    ingredients: INGREDIENTS.slice(),
    guides: DEFAULT_GUIDES,
    health: SEED_HEALTH_ARTICLES,
    offers: DEFAULT_OFFERS,
    settings: { previewUnlockAll: false },
  };
}

const NEEDS_SERVER = 'Les paiements et abonnements nécessitent le serveur Supabase : rien n’est simulé en démonstration.';

export const localRepo: ContentRepo = {
  mode: 'local',
  async load() {
    const o = readOverlay();
    return {
      recipes: o.recipes ?? DEMO_RECIPES,
      ingredients: o.ingredients ?? INGREDIENTS.slice(),
      guides: o.guides ?? DEFAULT_GUIDES,
      health: o.health ?? SEED_HEALTH_ARTICLES,
      offers: o.offers ?? DEFAULT_OFFERS,
      settings: o.settings ?? { previewUnlockAll: true },
    };
  },
  async saveRecipe(r) { patch('recipes', (l) => upsert(l, r), DEMO_RECIPES); },
  async deleteRecipe(id) { patch('recipes', (l) => l.filter((r) => r.id !== id), DEMO_RECIPES); },
  async saveIngredient(i) { patch('ingredients', (l) => upsert(l, i), INGREDIENTS.slice()); },
  async saveGuide(g) { patch('guides', (l) => upsert(l, g), DEFAULT_GUIDES); },
  async saveOffer(of) { patch('offers', (l) => upsert(l, of), DEFAULT_OFFERS); },
  async saveHealth(a, actor) {
    const list = readOverlay().health ?? SEED_HEALTH_ARTICLES;
    const existing = list.find((x) => x.id === a.id);
    if (existing && existing.status !== 'draft') throw new Error('Un contenu santé n’est modifiable qu’au statut brouillon.');
    const saved: HealthArticle = existing
      ? { ...a, status: existing.status }
      : { ...a, id: a.id && !a.id.startsWith('new') ? a.id : uid(), status: 'draft', authorId: actor.id, reviewedAt: null, publishedAt: null, reviewerId: null, reviewerName: null };
    patch('health', (l) => upsert(l, saved), SEED_HEALTH_ARTICLES);
    return saved;
  },
  async deleteHealth(id) { patch('health', (l) => l.filter((a) => a.id !== id || a.status !== 'draft'), SEED_HEALTH_ARTICLES); },
  async transitionHealth(id, to, comment, actor) {
    const list = readOverlay().health ?? SEED_HEALTH_ARTICLES;
    const a = list.find((x) => x.id === id);
    if (!a) throw new Error('Contenu introuvable');
    const check = canTransition(a, to, actor);
    if (!check.ok) throw new Error(check.reason);
    const now = new Date().toISOString();
    const next: HealthArticle = {
      ...a,
      status: to,
      ...(to === 'approved' ? { reviewerId: actor.id, reviewerName: actor.name, reviewedAt: now } : {}),
      ...(to === 'published' ? { publishedAt: now } : {}),
      ...(to === 'draft' ? { reviewerId: null, reviewerName: null, reviewedAt: null, publishedAt: null } : {}),
    };
    patch('health', (l) => upsert(l, next), SEED_HEALTH_ARTICLES);
    patch('reviews', (l) => [...l, { id: uid(), articleId: id, fromStatus: a.status, toStatus: to, actorId: actor.id, actorName: actor.name, comment, createdAt: now }], []);
  },
  async listReviews(articleId) { return (readOverlay().reviews ?? []).filter((r) => r.articleId === articleId); },
  async listPromotions() { return readOverlay().promotions ?? []; },
  async savePromotion(p) { patch('promotions', (l) => upsert(l, p), []); },
  async deletePromotion(id) { patch('promotions', (l) => l.filter((p) => p.id !== id), []); },
  async listTemplates() { return readOverlay().templates ?? []; },
  async saveTemplate(t) { patch('templates', (l) => upsert(l, t), []); },
  async deleteTemplate(id) { patch('templates', (l) => l.filter((t) => t.id !== id), []); },
  async listOrders() { return []; },
  async listOrderEvents() { return []; },
  async confirmManualOrder() { throw new Error(NEEDS_SERVER); },
  async refundOrder() { throw new Error(NEEDS_SERVER); },
  async cancelOrder() { throw new Error(NEEDS_SERVER); },
  async listSubscriptions() { return []; },
  async grantPilot() { throw new Error(NEEDS_SERVER); },
  async endSubscription() { throw new Error(NEEDS_SERVER); },
  async listAudit() { return []; },
  async listUsers() { return []; },
  async setRole() { throw new Error('La gestion des rôles nécessite Supabase.'); },
  async setSetting(key, value) {
    const o = readOverlay();
    const cur: AppSettings = { previewUnlockAll: o.settings?.previewUnlockAll ?? false, ...o.settings };
    if (key === 'preview_unlock_all') cur.previewUnlockAll = value as boolean;
    else if (key === 'manual_payment') cur.manualPayment = value as ManualPaymentSettings;
    else cur.seller = value as SellerSettings;
    o.settings = cur;
    writeOverlay(o);
  },
  async saveContact(c) { const o = readOverlay(); o.settings = { previewUnlockAll: o.settings?.previewUnlockAll ?? true, contact: c }; writeOverlay(o); },
  async sendSupportRequest() {
    throw new Error('L’envoi de messages n’est pas disponible dans la version de démonstration : utilisez WhatsApp ou l’e-mail indiqués sur cette page.');
  },
  async listSupportRequests() { return []; },
  async setSupportRequestStatus() {},
  async stats() {
    const s = await this.load();
    return {
      recipes_published: s.recipes.filter((r) => r.published).length,
      recipes_demo: s.recipes.filter((r) => r.editorialStatus === 'demo').length,
      health_published: s.health.filter((a) => a.status === 'published').length,
      health_pending: s.health.filter((a) => a.status === 'in_review' || a.status === 'approved').length,
      users: null, orders_paid: null, active_subscriptions: null,
    };
  },
  async uploadPhoto(file) {
    if (file.size > 400_000) throw new Error('En mode démonstration, les photos sont limitées à 400 Ko (stockage du navigateur).');
    return fileToDataUrl(file);
  },
  async uploadGuidePdf() { throw new Error('Le dépôt des PDF nécessite le stockage privé Supabase.'); },
};

// ═══════════════════════════════ Mode Supabase ═══════════════════════════════

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

const toRecipe = (r: Row, ings: Row[], steps: Row[]): Recipe => ({
  id: r.id, name: r.name, country: r.country, cuisine: r.cuisine_id, category: r.category, slots: r.slots ?? [],
  description: r.description, servings: r.servings, prepMinutes: r.prep_minutes, cookMinutes: r.cook_minutes,
  difficulty: r.difficulty, costLevel: r.cost_level, tags: r.tags ?? [], free: r.is_free, photoUrl: photoPublicUrl(r.photo_path),
  editorialStatus: r.editorial_status, published: r.published,
  history: r.history ?? undefined, equipment: r.equipment ?? [], storage: r.storage ?? undefined,
  authorName: r.author_name ?? undefined, createdAt: r.created_at ?? undefined, updatedAt: r.updated_at ?? undefined,
  ingredients: ings.filter((i) => i.recipe_id === r.id).sort((a, b) => a.position - b.position)
    .map((i) => ({ ingredientId: i.ingredient_id, quantity: Number(i.quantity), unit: i.unit as Unit, ...(i.optional ? { optional: true } : {}) })),
  steps: steps.filter((s) => s.recipe_id === r.id).sort((a, b) => a.position - b.position).map((s) => s.body),
});

const toGuide = (g: Row): Guide => ({
  id: g.id, title: g.title, subtitle: g.subtitle, description: g.description, highlights: g.highlights ?? [],
  extract: { title: g.extract_title, body: g.extract_body, isDemo: g.extract_is_demo }, priceFcfa: g.price_fcfa,
  benefit: g.benefit ?? '', contents: g.contents ?? [], audience: g.audience ?? '', pages: g.pages ?? null,
  faq: Array.isArray(g.faq) ? g.faq.filter((f: Row) => f && typeof f.q === 'string' && typeof f.a === 'string') : [],
  priceEur: g.price_eur === null ? null : Number(g.price_eur), cover: g.cover, storagePath: g.storage_path, published: g.published,
  exclusiveFamily: g.exclusive_family,
});

export const toOrder = (o: Row): Order => ({
  id: o.id, userId: o.user_id, userEmail: o.user_email, kind: o.kind, productId: o.product_id, amount: Number(o.amount), currency: o.currency,
  provider: o.provider, providerRef: o.provider_ref, status: o.status, createdAt: o.created_at, paidAt: o.paid_at ?? null,
  receiptNumber: o.receipt_number ?? null, reviewReason: o.review_reason ?? null, customerReference: o.customer_reference ?? null,
  refundedAmount: o.refunded_amount === null || o.refunded_amount === undefined ? null : Number(o.refunded_amount),
  refundedAt: o.refunded_at ?? null, refundReason: o.refund_reason ?? null, adminNote: o.admin_note ?? null, promotionCode: o.promotion_code ?? null,
});

export const toSubscription = (s: Row): Subscription => ({
  id: s.id, userId: s.user_id, tier: s.tier, status: s.status, currentPeriodEnd: s.current_period_end, orderId: s.order_id,
  provider: s.provider, note: s.note ?? null, createdAt: s.created_at,
});

const toHealth = (a: Row): HealthArticle => ({
  id: a.id, section: a.section, kind: a.kind, title: a.title, summary: a.summary, body: a.body, videoUrl: a.video_url ?? undefined,
  authorId: a.author_id, authorName: a.author_name, authorQualification: a.author_qualification, sources: a.sources ?? [],
  publishedAt: a.published_at, reviewedAt: a.reviewed_at, status: a.status, reviewerId: a.reviewer_id, reviewerName: a.reviewer_name,
});

export function supabaseRepo(): ContentRepo {
  const db = supabase!;
  return {
    mode: 'supabase',
    async load() {
      const [recipes, ings, steps, ingredients, guides, health, offers, settings] = await Promise.all([
        db.from('recipes').select('*').order('name'),
        db.from('recipe_ingredients').select('*'),
        db.from('recipe_steps').select('*'),
        db.from('ingredients').select('*').order('name'),
        db.from('guides').select('*'),
        db.from('health_articles').select('*').order('updated_at', { ascending: false }),
        db.from('plan_offers').select('*'),
        db.from('app_settings').select('key, value'),
      ]);
      const ingRows = must(ings);
      const stepRows = must(steps);
      return {
        recipes: must(recipes).map((r: Row) => toRecipe(r, ingRows, stepRows)),
        ingredients: must(ingredients).map((i: Row) => ({
          id: i.id, name: i.name, category: i.category, kind: i.kind, allergens: i.allergens, mayContain: i.may_contain, staple: i.staple,
        })),
        guides: must(guides).map(toGuide),
        health: must(health).map(toHealth),
        offers: must(offers).map((o: Row) => ({
          id: o.id, name: o.name, tagline: o.tagline, features: o.features, priceFcfa: o.price_fcfa, priceEur: o.price_eur === null ? null : Number(o.price_eur),
        })),
        settings: {
          previewUnlockAll: must(settings).find((s: Row) => s.key === 'preview_unlock_all')?.value === true,
          contact: (must(settings).find((s: Row) => s.key === 'contact')?.value as ContactSettings | undefined) ?? undefined,
          manualPayment: (must(settings).find((s: Row) => s.key === 'manual_payment')?.value as ManualPaymentSettings | undefined) ?? undefined,
          seller: (must(settings).find((s: Row) => s.key === 'seller')?.value as SellerSettings | undefined) ?? undefined,
        },
      };
    },
    async saveRecipe(r) {
      const photoPath = r.photoUrl?.includes('/recipe-photos/') ? r.photoUrl.split('/recipe-photos/')[1] : r.photoUrl ?? null;
      must(await db.from('recipes').upsert({
        id: r.id, name: r.name, country: r.country, cuisine_id: r.cuisine, category: r.category, slots: r.slots, description: r.description,
        servings: r.servings, prep_minutes: r.prepMinutes, cook_minutes: r.cookMinutes, difficulty: r.difficulty, cost_level: r.costLevel,
        tags: r.tags, is_free: r.free, photo_path: photoPath, editorial_status: r.editorialStatus, published: r.published,
        history: r.history?.trim() || null, equipment: r.equipment ?? [], storage: r.storage?.trim() || null,
        author_name: r.authorName?.trim() || null, updated_at: new Date().toISOString(),
      }));
      must(await db.from('recipe_ingredients').delete().eq('recipe_id', r.id));
      must(await db.from('recipe_steps').delete().eq('recipe_id', r.id));
      if (r.ingredients.length) {
        must(await db.from('recipe_ingredients').insert(r.ingredients.map((i, position) => ({
          recipe_id: r.id, position, ingredient_id: i.ingredientId, quantity: i.quantity, unit: i.unit, optional: Boolean(i.optional),
        }))));
      }
      if (r.steps.length) must(await db.from('recipe_steps').insert(r.steps.map((body, position) => ({ recipe_id: r.id, position, body }))));
    },
    async deleteRecipe(id) { must(await db.from('recipes').delete().eq('id', id)); },
    async saveIngredient(i) {
      must(await db.from('ingredients').upsert({
        id: i.id, name: i.name, category: i.category, kind: i.kind, allergens: i.allergens ?? [], may_contain: i.mayContain ?? [], staple: Boolean(i.staple),
      }));
    },
    async saveGuide(g) {
      must(await db.from('guides').upsert({
        id: g.id, title: g.title, subtitle: g.subtitle, description: g.description, highlights: g.highlights, extract_title: g.extract.title,
        extract_body: g.extract.body, extract_is_demo: g.extract.isDemo, price_fcfa: g.priceFcfa, price_eur: g.priceEur, cover: g.cover,
        storage_path: g.storagePath, published: g.published, exclusive_family: g.exclusiveFamily, updated_at: new Date().toISOString(),
        benefit: g.benefit, contents: g.contents, audience: g.audience, pages: g.pages, faq: g.faq,
      }));
    },
    async saveOffer(o) {
      must(await db.from('plan_offers').upsert({
        id: o.id, name: o.name, tagline: o.tagline, features: o.features, price_fcfa: o.priceFcfa, price_eur: o.priceEur, updated_at: new Date().toISOString(),
      }));
    },
    async saveHealth(a) {
      const row = {
        section: a.section, kind: a.kind, title: a.title, summary: a.summary, body: a.body, video_url: a.videoUrl || null,
        author_name: a.authorName, author_qualification: a.authorQualification, sources: a.sources.filter((s) => s.trim()),
      };
      const isNew = !a.id || a.id.startsWith('new');
      const res = isNew
        ? await db.from('health_articles').insert(row).select('*').single()
        : await db.from('health_articles').update(row).eq('id', a.id).select('*').single();
      return toHealth(must(res));
    },
    async deleteHealth(id) { must(await db.from('health_articles').delete().eq('id', id)); },
    async transitionHealth(id, to, comment) {
      must(await db.rpc('transition_health_article', { article: id, to_status: to, comment }));
    },
    async listReviews(articleId) {
      const rows = must(await db.from('editorial_reviews').select('*').eq('article_id', articleId).order('created_at'));
      return rows.map((r: Row) => ({
        id: r.id, articleId: r.article_id, fromStatus: r.from_status, toStatus: r.to_status, actorId: r.actor_id, actorName: r.actor_name,
        comment: r.comment, createdAt: r.created_at,
      }));
    },
    async listPromotions() {
      const rows = must(await db.from('promotions').select('*').order('created_at', { ascending: false }));
      return rows.map((p: Row) => ({ id: p.id, code: p.code, description: p.description, percentOff: p.percent_off, validUntil: p.valid_until, active: p.active, maxRedemptions: p.max_redemptions ?? null }));
    },
    async savePromotion(p) {
      const row = { code: p.code, description: p.description, percent_off: p.percentOff, valid_until: p.validUntil || null, active: p.active, max_redemptions: p.maxRedemptions || null };
      if (p.id.startsWith('new')) must(await db.from('promotions').insert(row));
      else must(await db.from('promotions').update(row).eq('id', p.id));
    },
    async deletePromotion(id) { must(await db.from('promotions').delete().eq('id', id)); },
    async listTemplates() {
      const rows = must(await db.from('notification_templates').select('*').order('updated_at', { ascending: false }));
      return rows.map((t: Row) => ({ id: t.id, topic: t.topic, channel: t.channel, title: t.title, body: t.body, active: t.active }));
    },
    async saveTemplate(t) {
      const row = { topic: t.topic, channel: t.channel, title: t.title, body: t.body, active: t.active, updated_at: new Date().toISOString() };
      if (t.id.startsWith('new')) must(await db.from('notification_templates').insert(row));
      else must(await db.from('notification_templates').update(row).eq('id', t.id));
    },
    async deleteTemplate(id) { must(await db.from('notification_templates').delete().eq('id', id)); },
    async listOrders() {
      const rows = must(await db.from('orders').select('*').order('created_at', { ascending: false }).limit(500));
      return rows.map(toOrder);
    },
    async listOrderEvents(orderId) {
      const rows = must(await db.from('order_events').select('*').eq('order_id', orderId).order('at'));
      return rows.map((e: Row) => ({ id: e.id, orderId: e.order_id, at: e.at, actor: e.actor, kind: e.kind, details: e.details ?? {} }));
    },
    async confirmManualOrder(orderId, note) {
      return must(await db.rpc('admin_confirm_manual_order', { p_order: orderId, p_note: note })) as string;
    },
    async refundOrder(orderId, amount, reason) { must(await db.rpc('admin_refund_order', { p_order: orderId, p_amount: amount, p_reason: reason })); },
    async cancelOrder(orderId, reason) { must(await db.rpc('admin_cancel_order', { p_order: orderId, p_reason: reason })); },
    async listSubscriptions() {
      const rows = must(await db.from('subscriptions').select('*').order('current_period_end', { ascending: false }).limit(500));
      return rows.map(toSubscription);
    },
    async grantPilot(userId, tier, days, note) { must(await db.rpc('admin_grant_pilot', { p_user: userId, p_tier: tier, p_days: days, p_note: note })); },
    async endSubscription(id) { must(await db.rpc('admin_end_subscription', { p_sub: id })); },
    async listAudit() {
      const rows = must(await db.from('admin_audit_log').select('*').order('at', { ascending: false }).limit(300));
      return rows.map((a: Row) => ({
        id: a.id, at: a.at, actorEmail: a.actor_email, action: a.action, targetTable: a.target_table, targetId: a.target_id, details: a.details ?? {},
      }));
    },
    async listUsers() {
      const rows = must(await db.rpc('admin_list_users'));
      return (rows as Row[]).map((u) => ({ id: u.id, email: u.email, displayName: u.display_name, country: u.country, createdAt: u.created_at, roles: u.roles, tier: u.tier }));
    },
    async setRole(userId, role, enabled) {
      if (enabled) must(await db.from('user_roles').insert({ user_id: userId, role }));
      else must(await db.from('user_roles').delete().eq('user_id', userId).eq('role', role));
    },
    async setSetting(key, value) { must(await db.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString() })); },
    async saveContact(c) { must(await db.from('app_settings').upsert({ key: 'contact', value: c, updated_at: new Date().toISOString() })); },
    async sendSupportRequest(r) {
      const { error } = await db.from('support_requests').insert({
        name: r.name.trim().slice(0, SUPPORT_LIMITS.name),
        reply_to: r.replyTo.trim().slice(0, SUPPORT_LIMITS.replyTo),
        topic: r.topic,
        message: r.message.trim().slice(0, SUPPORT_LIMITS.messageMax),
        consent_at: new Date().toISOString(),
      });
      if (error) {
        if (/trop de messages/i.test(error.message)) throw new Error('Trop de messages envoyés en peu de temps. Réessayez dans une heure, ou écrivez-nous sur WhatsApp.');
        throw new Error('Le message n’a pas pu être envoyé. Vérifiez votre connexion et réessayez.');
      }
    },
    async listSupportRequests() {
      const rows = must(await db.from('support_requests').select('*').order('created_at', { ascending: false }).limit(200));
      return rows.map((r: Row) => ({ id: r.id, createdAt: r.created_at, status: r.status, name: r.name, replyTo: r.reply_to, topic: r.topic, message: r.message }));
    },
    async setSupportRequestStatus(id, status) { must(await db.from('support_requests').update({ status }).eq('id', id)); },
    async stats() { return must(await db.rpc('admin_stats')) as Record<string, number | null>; },
    async uploadPhoto(file, recipeId) {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg';
      const path = `${recipeId}/${Date.now()}.${ext}`;
      must(await db.storage.from('recipe-photos').upload(path, file, { upsert: true, contentType: file.type }));
      return photoPublicUrl(path)!;
    },
    async uploadGuidePdf(file, guideId) {
      if (file.type !== 'application/pdf') throw new Error('Le fichier doit être un PDF.');
      const path = `${guideId}/${Date.now()}.pdf`;
      must(await db.storage.from('guides').upload(path, file, { upsert: true, contentType: 'application/pdf' }));
      return path;
    },
  };
}
