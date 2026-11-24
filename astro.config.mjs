// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://travna.org',
  image: {
    domains: ['zxnrevcjthhzeczrkhtf.supabase.co'],
  },
  vite: {
    optimizeDeps: {
      exclude: ['maplibre-gl'],
    },
  },
});
