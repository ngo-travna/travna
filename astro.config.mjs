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
        // Cloudflare Web Analytics sends its measurements to cloudflareinsights.com
        "connect-src 'self' https://tiles.openfreemap.org https://bgmtile.kade.si https://zxnrevcjthhzeczrkhtf.supabase.co https://cloudflareinsights.com",
        "worker-src 'self' blob:",
        "child-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      // Cloudflare Web Analytics script, added to every page by Cloudflare Pages
      scriptDirective: {
        resources: ["'self'", 'https://static.cloudflareinsights.com'],
      },
    },
  },
  vite: {
    build: {
      // Keep font files as separate files: a small font inlined into the CSS as
      // a data: URL would be blocked by "font-src 'self'".
      assetsInlineLimit: (filePath) => (/\.(woff2?|ttf|otf)$/.test(filePath) ? false : undefined),
    },
    optimizeDeps: {
      exclude: ['maplibre-gl'],
    },
  },
});
