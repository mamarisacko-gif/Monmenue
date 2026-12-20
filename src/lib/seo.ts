import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { absoluteUrl, BASE_PATH, SITE_URL } from './site';

/**
 * Métadonnées de page (titre, description, canonique, Open Graph, Twitter, JSON-LD).
 * Les pages publiques sont pré-rendues au moment de la construction (scripts/prerender.mjs) :
 * ce qui est écrit ici se retrouve dans le HTML lu par les moteurs et par WhatsApp, Facebook ou LinkedIn.
 */
export interface SeoInput {
  title: string;
  description: string;
  /** Image de partage (adresse absolue ou chemin du dossier public). Par défaut : l'image 1200 × 630 du site. */
  image?: string;
  imageAlt?: string;
  /** Pages personnelles (menus, courses, compte…) : à ne pas indexer. */
  noindex?: boolean;
  type?: 'website' | 'article';
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

export const SITE_NAME = 'MonMenu';
export const DEFAULT_DESCRIPTION =
  'MonMenu prépare vos idées de repas, votre semaine et votre liste de courses selon votre foyer, vos goûts et votre budget. Cuisines du Mali, d’Afrique de l’Ouest et centrale, du Maghreb et d’Europe.';
export const SHARE_IMAGE = 'og/monmenu-partage.jpg';

/** Adresse absolue sur le domaine public (SITE_URL), jamais sur l'hôte local du pré-rendu. */
export const toAbsolute = (img: string) => {
  if (/^https?:\/\//.test(img)) return img;
  const rel = img.startsWith(BASE_PATH) ? img.slice(BASE_PATH.length) : img.replace(/^\.?\//, '');
  return absoluteUrl(rel);
};

function setMeta(attr: 'name' | 'property', key: string, content: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (content === null) { el?.remove(); return; }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

export function useSeo(input: SeoInput) {
  const { pathname } = useLocation();
  const key = JSON.stringify(input);
  useEffect(() => {
    const title = input.title === SITE_NAME ? input.title : `${input.title} | ${SITE_NAME}`;
    const url = absoluteUrl(pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname);
    const image = toAbsolute(input.image ?? SHARE_IMAGE);
    document.title = title;
    setMeta('name', 'description', input.description);
    setMeta('name', 'robots', input.noindex ? 'noindex, follow' : 'index, follow');
    setLink('canonical', url);
    setMeta('property', 'og:site_name', SITE_NAME);
    setMeta('property', 'og:locale', 'fr_FR');
    setMeta('property', 'og:type', input.type ?? 'website');
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', input.description);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:image', image);
    setMeta('property', 'og:image:alt', input.imageAlt ?? 'MonMenu : des plats africains et européens prêts pour la semaine');
    const isDefaultImage = !input.image;
    setMeta('property', 'og:image:width', isDefaultImage ? '1200' : null);
    setMeta('property', 'og:image:height', isDefaultImage ? '630' : null);
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', input.description);
    setMeta('name', 'twitter:image', image);

    document.head.querySelectorAll('script[data-seo="jsonld"]').forEach((s) => s.remove());
    const blocks = input.jsonLd ? (Array.isArray(input.jsonLd) ? input.jsonLd : [input.jsonLd]) : [];
    for (const block of blocks) {
      const s = document.createElement('script');
      s.type = 'application/ld+json';
      s.dataset.seo = 'jsonld';
      // « < » échappé : un texte de recette ne peut pas fermer la balise script.
      s.textContent = JSON.stringify(block).replace(/</g, '\\u003c');
      document.head.appendChild(s);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, pathname]);
}

/** Composant pratique pour les pages qui préfèrent le JSX. */
export function Seo(props: SeoInput) {
  useSeo(props);
  return null;
}

export const organizationJsonLd = () => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organisation`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/icons/icon-512.png`,
      description: 'Assistant culinaire familial né à Bamako, au Mali : menus, recettes africaines et européennes, liste de courses.',
      address: { '@type': 'PostalAddress', addressLocality: 'Bamako', addressCountry: 'ML' },
    },
    { '@type': 'WebSite', '@id': `${SITE_URL}/#site`, name: SITE_NAME, url: `${SITE_URL}/`, inLanguage: 'fr', publisher: { '@id': `${SITE_URL}/#organisation` } },
  ],
});

/** Texte d'une durée ISO 8601 (PT1H20M) pour les données structurées. */
export function isoDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `PT${h ? `${h}H` : ''}${m || !h ? `${m}M` : ''}`;
}
