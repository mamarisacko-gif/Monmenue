/**
 * Adresses du site. Rien n'est lié en dur à GitHub Pages :
 * - VITE_BASE_PATH : chemin sous lequel le site est servi (« /Monmenue/ » sur GitHub Pages, « / » sur un domaine propre) ;
 * - VITE_SITE_URL : adresse publique complète, utilisée pour les liens canoniques, le partage et le plan du site.
 */
export const BASE_PATH = import.meta.env.BASE_URL;

export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) || 'https://mamarisacko-gif.github.io/Monmenue').replace(/\/+$/, '');

/** Fichier du dossier public (photos, icônes) quel que soit l'écran affiché. */
export const asset = (path: string) => BASE_PATH + path.replace(/^\.?\//, '');

/** Chemin interne vers une adresse absolue (partage, canonique). */
export const absoluteUrl = (path = '/') => SITE_URL + (path.startsWith('/') ? path : `/${path}`);

/** Adresse complète d'un écran sur le site en cours (redirections d'authentification). */
export const currentSiteUrl = (path = '') => `${window.location.origin}${BASE_PATH}${path.replace(/^\//, '')}`;
