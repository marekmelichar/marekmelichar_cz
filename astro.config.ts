import mdx from '@astrojs/mdx'
import sitemap from '@astrojs/sitemap'
import { defineConfig, envField } from 'astro/config'
import { isLocale, LOCALE_META, LOCALES } from './src/i18n/locales'

/**
 * One build per locale: `SITE_LOCALE=cs|en astro build`.
 * Each build is a standalone static site for its own domain, written to dist/<locale>.
 */
const locale = process.env.SITE_LOCALE ?? 'cs'
if (!isLocale(locale)) {
  throw new Error(`SITE_LOCALE must be one of ${LOCALES.join(', ')}, got "${locale}"`)
}

export default defineConfig({
  site: LOCALE_META[locale].origin,
  outDir: `dist/${locale}`,
  // Clean URLs without a trailing slash (/kontakt). Files are emitted as kontakt.html;
  // nginx (infra/web/nginx.conf) maps /kontakt → kontakt.html and redirects /kontakt/ → /kontakt.
  trailingSlash: 'never',
  build: {
    format: 'file',
    // Keep all CSS in external files so the CSP can stay strict (no 'unsafe-inline').
    inlineStylesheets: 'never',
  },
  // Static site: nothing is prefetched or run on the client unless a page opts in.
  prefetch: false,
  devToolbar: { enabled: false },
  env: {
    schema: {
      SITE_LOCALE: envField.enum({
        context: 'server',
        access: 'public',
        values: [...LOCALES],
        default: 'cs',
      }),
    },
  },
  integrations: [mdx(), sitemap()],
})
