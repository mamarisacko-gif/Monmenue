/**
 * Coordonnées de contact de MonMenu.
 * Source : réglage « contact » saisi dans l'administration (table app_settings), puis, à défaut,
 * les variables publiques VITE_CONTACT_* au moment de la construction. Aucune coordonnée n'est inventée :
 * un canal non renseigné n'est simplement pas affiché.
 */
export interface ContactSettings {
  /** Numéro WhatsApp au format international, par exemple +223 70 00 00 00. */
  whatsapp: string;
  email: string;
  city: string;
  country: string;
  /** Délai de réponse ou horaires, en clair (« Réponse sous 48 h, du lundi au vendredi »). */
  responseTime: string;
}

const env = import.meta.env as Record<string, string | undefined>;

export const ENV_CONTACT: ContactSettings = {
  whatsapp: env.VITE_CONTACT_WHATSAPP ?? '',
  email: env.VITE_SUPPORT_EMAIL ?? '',
  city: env.VITE_CONTACT_CITY || 'Bamako',
  country: env.VITE_CONTACT_COUNTRY || 'Mali',
  responseTime: env.VITE_CONTACT_RESPONSE_TIME ?? '',
};

/** Valeurs de l'administration, complétées par celles de la construction. */
export function resolveContact(saved?: Partial<ContactSettings> | null): ContactSettings {
  const out = { ...ENV_CONTACT };
  for (const k of Object.keys(out) as (keyof ContactSettings)[]) {
    const v = saved?.[k];
    if (typeof v === 'string' && v.trim()) out[k] = v.trim();
  }
  return out;
}

export const whatsappDigits = (n: string) => n.replace(/\D/g, '');
export const isWhatsappNumber = (n: string) => /^\+?\d[\d\s.-]{6,18}\d$/.test(n.trim());
export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

export function whatsappUrl(number: string, text?: string) {
  return `https://wa.me/${whatsappDigits(number)}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export const SUPPORT_TOPICS = {
  question: 'Question sur MonMenu',
  compte: 'Compte et connexion',
  abonnement: 'Abonnement et paiement',
  contenu: 'Recette ou contenu',
  partenariat: 'Partenariat ou presse',
  autre: 'Autre demande',
} as const;
export type SupportTopic = keyof typeof SUPPORT_TOPICS;

export interface SupportRequestInput {
  name: string;
  replyTo: string;
  topic: SupportTopic;
  message: string;
}

export interface SupportRequest extends SupportRequestInput {
  id: string;
  createdAt: string;
  status: 'new' | 'done';
}

/** Mêmes bornes que les contraintes de la table support_requests. */
export const SUPPORT_LIMITS = { name: 80, replyTo: 120, messageMin: 10, messageMax: 2000 };
