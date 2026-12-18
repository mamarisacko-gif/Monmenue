// Régénère src/data/photos.ts à partir des fichiers présents dans public/photos.
// Une recette n'est listée que si ses deux tailles (640 et 1280) existent : jamais de lien vers une image absente.
// Usage : node scripts/photos.mjs
import { readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = new Set(readdirSync(`${root}public/photos`));
const ids = [...files]
  .map((f) => f.match(/^(.+)-1280\.webp$/)?.[1])
  .filter((id) => id && id !== 'hero-table' && files.has(`${id}-640.webp`))
  .sort();

const body = `// Fichier généré par scripts/photos.mjs : ne pas modifier à la main.
// Recettes qui disposent d'une photo d'illustration générée (public/photos/{id}-640.webp et -1280.webp).
export const GENERATED_PHOTOS: ReadonlySet<string> = new Set([
${ids.map((id) => `  '${id}',`).join('\n')}
]);
`;
writeFileSync(`${root}src/data/photos.ts`, body);
console.log(`${ids.length} photos de recettes listées.`);
