import type { HealthArticle, HealthStatus, Role } from './types';

/**
 * Matrice des permissions de l'administration.
 * IMPORTANT : cette matrice ne sert qu'à l'affichage. La sécurité réelle est appliquée côté
 * serveur par les politiques Row Level Security et les fonctions SQL (supabase/migrations).
 * Toute modification ici doit être répercutée dans la migration SQL correspondante.
 */
export type AdminResource =
  | 'stats' | 'users' | 'recipes' | 'ingredients' | 'cuisines' | 'photos' | 'guides'
  | 'pricing' | 'orders' | 'health' | 'promotions' | 'notifications' | 'messages' | 'audit';

export const ROLE_LABEL: Record<Role, string> = {
  user: 'Utilisateur',
  super_admin: 'Super-administrateur',
  admin: 'Administrateur',
  culinary_editor: 'Éditeur culinaire',
  health_reviewer: 'Relecteur santé',
  support: 'Assistance client',
};

const ADMIN_RIGHTS: Partial<Record<AdminResource, 'read' | 'write'>> = {
  stats: 'write', users: 'write', recipes: 'write', ingredients: 'write', cuisines: 'write', photos: 'write', guides: 'write',
  pricing: 'write', orders: 'write', health: 'write', promotions: 'write', notifications: 'write', messages: 'write', audit: 'read',
};

const MATRIX: Record<Exclude<Role, 'user'>, Partial<Record<AdminResource, 'read' | 'write'>>> = {
  super_admin: ADMIN_RIGHTS,
  admin: ADMIN_RIGHTS,
  culinary_editor: { stats: 'read', recipes: 'write', ingredients: 'write', cuisines: 'write', photos: 'write', guides: 'read' },
  health_reviewer: { stats: 'read', health: 'write', recipes: 'read' },
  // Assistance client : consulter un compte et ses commandes pour répondre, traiter les messages.
  support: { stats: 'read', users: 'read', orders: 'read', messages: 'write' },
};

/**
 * Rôles qu'un membre de l'équipe peut attribuer ou retirer (identique aux politiques SQL de user_roles) :
 * seul le super-administrateur gère les administrateurs.
 */
export function canGrantRole(actorRoles: Role[], role: Role): boolean {
  if (role === 'user') return false;
  if (role === 'admin' || role === 'super_admin') return actorRoles.includes('super_admin');
  return actorRoles.includes('admin') || actorRoles.includes('super_admin');
}

export function can(roles: Role[], resource: AdminResource, action: 'read' | 'write' = 'read'): boolean {
  return roles.some((r) => {
    if (r === 'user') return false;
    const level = MATRIX[r][resource];
    return action === 'read' ? Boolean(level) : level === 'write';
  });
}

export function isStaff(roles: Role[]): boolean {
  return roles.some((r) => r !== 'user');
}

export const HEALTH_STATUS_LABEL: Record<HealthStatus, string> = {
  draft: 'Brouillon',
  in_review: 'En révision',
  approved: 'Approuvé',
  published: 'Publié',
  archived: 'Archivé',
};

interface Actor {
  id: string;
  roles: Role[];
}

/**
 * Circuit éditorial santé : brouillon → en révision → approuvé → publié.
 * Règles (identiques à la fonction SQL public.transition_health_article) :
 * - seuls l'administrateur et le relecteur santé interviennent ;
 * - l'approbation est réservée au relecteur santé et doit venir d'une personne
 *   différente de l'auteur (principe des quatre yeux) ;
 * - la publication exige un article approuvé, avec auteur, qualification et au moins une source.
 */
export function canTransition(article: HealthArticle, to: HealthStatus, actor: Actor): { ok: boolean; reason?: string } {
  const isAdmin = actor.roles.includes('admin');
  const isReviewer = actor.roles.includes('health_reviewer');
  if (!isAdmin && !isReviewer) return { ok: false, reason: 'Réservé à l’administrateur et au relecteur santé.' };
  const from = article.status;
  const allowed: Record<HealthStatus, HealthStatus[]> = {
    draft: ['in_review'],
    in_review: ['approved', 'draft'],
    approved: ['published', 'draft'],
    published: ['archived'],
    archived: ['draft'],
  };
  if (!allowed[from].includes(to)) return { ok: false, reason: `Transition impossible : ${HEALTH_STATUS_LABEL[from]} → ${HEALTH_STATUS_LABEL[to]}.` };
  if (to === 'in_review') {
    const missing = missingForPublication(article);
    if (missing.length) return { ok: false, reason: `Champs obligatoires manquants : ${missing.join(', ')}.` };
  }
  if (to === 'approved') {
    if (!isReviewer) return { ok: false, reason: 'Seul un relecteur santé peut approuver un contenu.' };
    if (article.authorId === actor.id) return { ok: false, reason: 'L’auteur ne peut pas approuver son propre contenu.' };
  }
  if (to === 'published') {
    const missing = missingForPublication(article);
    if (missing.length) return { ok: false, reason: `Champs obligatoires manquants : ${missing.join(', ')}.` };
  }
  return { ok: true };
}

export function missingForPublication(a: HealthArticle): string[] {
  const m: string[] = [];
  if (!a.title.trim()) m.push('titre');
  if (!a.authorName.trim()) m.push('nom de l’auteur');
  if (!a.authorQualification.trim()) m.push('qualification professionnelle');
  if (!a.sources.filter((s) => s.trim()).length) m.push('au moins une source');
  if (!a.body.trim() && !a.videoUrl) m.push('contenu');
  return m;
}
