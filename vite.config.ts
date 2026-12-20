import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Chemin de publication : « /Monmenue/ » sur GitHub Pages, « / » le jour où MonMenu aura son propre domaine
// (VITE_BASE_PATH=/ et VITE_SITE_URL=https://votre-domaine). Rien d'autre à modifier dans le code.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = env.VITE_BASE_PATH || '/Monmenue/';
  return {
    plugins: [react()],
    base: base.endsWith('/') ? base : `${base}/`,
    build: {
      target: 'es2019',
      chunkSizeWarningLimit: 900,
      // Bibliothèques dans des fichiers séparés : une mise à jour de MonMenu ne fait pas retélécharger React ni Supabase.
      rollupOptions: {
        output: {
          manualChunks: (id: string) => {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('@supabase')) return 'supabase';
            if (/[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react';
            return undefined;
          },
        },
      },
    },
    test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  } as never;
});
