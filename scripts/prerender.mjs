// Pré-rendu des pages publiques après `vite build`.
// Chaque page publique est ouverte dans Chromium, puis son HTML final (titre, description, canonique,
// Open Graph, JSON-LD et contenu visible) est enregistré dans dist/. Les moteurs de recherche et les
// aperçus de liens (WhatsApp, Facebook, LinkedIn) lisent ainsi une vraie page, sans attendre le JavaScript.
// Le même script écrit sitemap.xml et robots.txt avec l'adresse publique (VITE_SITE_URL).
//
// Les pages personnelles (menus, courses, compte…) ne sont pas pré-rendues : elles sont servies par
// 404.html, copie de l'application, et portent la balise noindex.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, preview } from 'vite';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const env = loadEnv(process.env.NODE_ENV === 'development' ? 'development' : 'production', root, '');
const base = ((env.VITE_BASE_PATH || '/Monmenue/').replace(/\/?$/, '/'));
const siteUrl = (env.VITE_SITE_URL || 'https://mamarisacko-gif.github.io/Monmenue').replace(/\/+$/, '');

/** Pages publiques : point de départ du parcours, puis liens internes qui correspondent à PUBLIC. */
const SEEDS = ['/', '/app/recettes', '/app/boutique', '/app/offres', '/contact', '/legal/conditions', '/legal/confidentialite', '/legal/sante'];
const PUBLIC = /^\/(?:app\/recettes(?:\/[\w-]+)?|app\/boutique(?:\/[\w-]+)?|app\/offres|contact|legal\/[\w-]+)?$/;

// Copie de l'application avant pré-rendu : GitHub Pages la sert pour toute adresse sans fichier.
cpSync(join(dist, 'index.html'), join(dist, '404.html'));

const server = await preview({ root, preview: { port: 4179, strictPort: true }, logLevel: 'error' });
const origin = 'http://localhost:4179';
const browser = await chromium.launch();
const context = await browser.newContext({ serviceWorkers: 'block', locale: 'fr-FR', viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
page.on('pageerror', (e) => console.warn(`  erreur JavaScript : ${e.message}`));

const pages = new Map(); // chemin -> HTML
const indexable = [];
const skipped = [];
const queue = [...SEEDS];
const seen = new Set(queue);

try {
  while (queue.length) {
    const path = queue.shift();
    await page.goto(origin + base + path.replace(/^\//, ''), { waitUntil: 'load' });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    const ok = await page
      .waitForFunction(() => document.querySelector('#root')?.childElementCount && document.querySelector('link[rel="canonical"]'), null, { timeout: 15000 })
      .then(() => true, () => false);
    const robots = ok ? await page.getAttribute('meta[name="robots"]', 'content') : null;
    if (!ok || robots?.includes('noindex')) {
      skipped.push(`${path}${ok ? ' (noindex)' : ' (rendu incomplet)'}`);
      continue;
    }
    // Liens internes à suivre.
    const links = await page.$$eval('a[href]', (as) => as.map((a) => new URL(a.href).pathname));
    for (const href of links) {
      if (!href.startsWith(base)) continue;
      const p = ('/' + href.slice(base.length)).replace(/\/+$/, '') || '/';
      if (PUBLIC.test(p) && !seen.has(p)) { seen.add(p); queue.push(p); }
    }
    const html = '<!doctype html>\n' + (await page.evaluate(() => document.documentElement.outerHTML));
    pages.set(path, html);
    indexable.push(path);
  }
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}

// Écriture à la fin seulement : pendant le parcours, le serveur doit servir l'application d'origine.
for (const [path, html] of pages) {
  if (path === '/') { writeFileSync(join(dist, 'index.html'), html); continue; }
  const rel = path.slice(1);
  // « chemin.html » pour l'adresse sans barre finale, « chemin/index.html » si l'hébergeur ajoute la barre.
  mkdirSync(dirname(join(dist, rel)), { recursive: true });
  writeFileSync(join(dist, `${rel}.html`), html);
  mkdirSync(join(dist, rel), { recursive: true });
  writeFileSync(join(dist, rel, 'index.html'), html);
}

const today = new Date().toISOString().slice(0, 10);
const urls = indexable.sort().map((p) => `  <url><loc>${siteUrl}${p === '/' ? '/' : p}</loc><lastmod>${today}</lastmod></url>`);
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);

// robots.txt : valable à la racine d'un domaine. Sur github.io (sous-dossier), les moteurs lisent celui
// du domaine github.io ; le fichier est tout de même fourni pour le futur domaine.
writeFileSync(join(dist, 'robots.txt'), [
  'User-agent: *',
  `Disallow: ${base}admin`,
  `Disallow: ${base}paiement/`,
  `Disallow: ${base}imprimer/`,
  '',
  `Sitemap: ${siteUrl}/sitemap.xml`,
  '',
].join('\n'));

const size = readFileSync(join(dist, 'sitemap.xml')).length;
console.log(`Pré-rendu : ${indexable.length} pages publiques, sitemap ${size} octets.`);
if (skipped.length) console.log(`Non pré-rendues : ${skipped.join(', ')}`);
