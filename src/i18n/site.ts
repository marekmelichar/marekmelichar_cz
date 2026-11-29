import { type CollectionEntry, getCollection } from 'astro:content'
import { SITE_LOCALE } from 'astro:env/server'
import { LOCALE_META, LOCALES, type Locale } from './locales'
import { UI } from './ui'

/** Locale of the site being built (one build per domain). */
export const locale: Locale = SITE_LOCALE
export const meta = LOCALE_META[locale]
export const ui = UI[locale]
export const otherLocales = LOCALES.filter((l) => l !== locale)

export const localeOf = (id: string): Locale => {
  const prefix = id.split('/')[0]
  if (prefix !== 'cs' && prefix !== 'en') {
    throw new Error(`Content entry "${id}" must live in a cs/ or en/ folder`)
  }
  return prefix
}

export const absoluteUrl = (l: Locale, path: string) => new URL(path, LOCALE_META[l].origin).href

/**
 * Public URL path of the page being rendered: "/kontakt.html" → "/kontakt", "/index.html" → "/".
 * Matches what the web container serves (clean URLs, no trailing slash).
 */
export const cleanPath = (pathname: string) =>
  pathname
    .replace(/(^|\/)index\.html$/, '$1')
    .replace(/\.html$/, '')
    .replace(/(.)\/$/, '$1') || '/'

/** Slug of a blog entry without the locale prefix: "en/my-post" → "my-post". */
export const blogSlug = (entry: CollectionEntry<'blog'>) => entry.id.split('/').slice(1).join('/')

export const getPages = async (l: Locale = locale) => getCollection('pages', (p) => localeOf(p.id) === l)

// Loaded once per build: avoids repeated work (and repeated "empty collection" warnings).
let allPosts: Promise<CollectionEntry<'blog'>[]> | undefined
const loadPosts = () => {
  allPosts ??= getCollection('blog', (p) => import.meta.env.DEV || !p.data.draft)
  return allPosts
}

export const getPosts = async (l: Locale = locale) =>
  (await loadPosts())
    .filter((p) => localeOf(p.id) === l)
    .sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf())

export interface Alternate {
  locale: Locale
  href: string
}

/**
 * Finds translations of the current page on the other domains via `translationKey`.
 * Pages without a counterpart get no hreflang, as Google recommends.
 */
export async function findAlternates(translationKey: string | undefined): Promise<Alternate[]> {
  if (!translationKey) return []
  const alternates: Alternate[] = []
  for (const l of otherLocales) {
    const page = (await getPages(l)).find((p) => p.data.translationKey === translationKey)
    if (page) {
      alternates.push({ locale: l, href: absoluteUrl(l, page.data.path) })
      continue
    }
    const post = (await getPosts(l)).find((p) => p.data.translationKey === translationKey)
    if (post) alternates.push({ locale: l, href: absoluteUrl(l, `/blog/${blogSlug(post)}`) })
  }
  return alternates
}

export interface LanguageSwitch {
  locale: Locale
  label: string
  lang: string
  href: string
}

/** Link to the other language: the translated page if there is one, otherwise that site's home. */
export const languageSwitch = (alternates: Alternate[]): LanguageSwitch | undefined =>
  otherLocales
    .map((l) => ({
      locale: l,
      label: LOCALE_META[l].label,
      lang: LOCALE_META[l].lang,
      href: alternates.find((a) => a.locale === l)?.href ?? `${LOCALE_META[l].origin}/`,
    }))
    .at(0)
