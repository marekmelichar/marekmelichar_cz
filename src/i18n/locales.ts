/**
 * Locale ↔ domain mapping. Imported by astro.config.ts (Node) and by site code,
 * so it must stay free of `astro:*` imports.
 *
 * Each locale is built as a separate static site (see package.json `build:*`)
 * and served on its own domain by the web container (infra/web/nginx.conf).
 */
export const LOCALES = ['cs', 'en'] as const
export type Locale = (typeof LOCALES)[number]

export interface LocaleMeta {
  /** BCP 47 tag for <html lang> and hreflang */
  lang: string
  /** Open Graph locale */
  ogLocale: string
  /** Production origin, no trailing slash */
  origin: string
  /** Native language name (language switcher) */
  label: string
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  cs: {
    lang: 'cs',
    ogLocale: 'cs_CZ',
    origin: 'https://marekmelichar.cz',
    label: 'Česky',
  },
  en: {
    lang: 'en',
    ogLocale: 'en_US',
    origin: 'https://marekmelichar.com',
    label: 'English',
  },
}

export const isLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
