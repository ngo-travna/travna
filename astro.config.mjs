// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://travna.org',
  integrations: [
    sitemap({
      i18n: {
        defaultLocale: 'bg',
        locales: { bg: 'bg-BG', en: 'en-GB' },
      },
    }),
  ],
  image: {
    domains: ['zxnrevcjthhzeczrkhtf.supabase.co'],
  },
  security: {
    // Content Security Policy: Astro hashes the inline scripts and styles at build time.
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data: blob: https://zxnrevcjthhzeczrkhtf.supabase.co https://tiles.openfreemap.org https://bgmtile.kade.si",
        "font-src 'self'",
        // MapLibre loads the map style, glyphs and tiles from OpenFreeMap, and the
        // optional topographic tiles from BGMountains (bgmtile.kade.si);
        // the trail page fetches its GPX file from Supabase Storage
        "connect-src 'self' https://tiles.openfreemap.org https://bgmtile.kade.si https://zxnrevcjthhzeczrkhtf.supabase.co",
        "worker-src 'self' blob:",
        "child-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
    },
  },
  vite: {
    optimizeDeps: {
      exclude: ['maplibre-gl'],
    },
  },
});
