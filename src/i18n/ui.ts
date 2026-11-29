import type { Locale } from './locales'

/**
 * Per-locale site chrome: navigation, footer, fixed UI strings.
 * Navigation is defined separately per language, so menus can differ.
 */
export interface NavItem {
  label: string
  path: string
}

export interface UiStrings {
  siteName: string
  tagline: string
  nav: NavItem[]
  /** Nav label for the blog; the link only appears once a post exists */
  blogLabel: string
  skipToContent: string
  switchLanguage: string
  mainNav: string
  footerNote: string
  notFound: { title: string; text: string; back: string }
  blog: { title: string; description: string; published: string; updated: string }
}

export const UI: Record<Locale, UiStrings> = {
  cs: {
    siteName: 'Marek Melichar',
    tagline: 'Senior frontend developer',
    nav: [
      { label: 'Domů', path: '/' },
      { label: 'Portfolio', path: '/portfolio' },
      { label: 'Kontakt', path: '/kontakt' },
    ],
    blogLabel: 'Blog',
    skipToContent: 'Přejít na obsah',
    switchLanguage: 'English version',
    mainNav: 'Hlavní navigace',
    footerNote: 'Marek Melichar · IČ 76334813',
    notFound: {
      title: 'Stránka nenalezena',
      text: 'Tato stránka neexistuje nebo byla přesunuta.',
      back: 'Zpět na úvod',
    },
    blog: {
      title: 'Blog',
      description: 'Články o vývoji webů a webových aplikací.',
      published: 'Publikováno',
      updated: 'Aktualizováno',
    },
  },
  en: {
    siteName: 'Marek Melichar',
    tagline: 'Senior frontend developer',
    nav: [
      { label: 'Home', path: '/' },
      { label: 'Portfolio', path: '/portfolio' },
      { label: 'Contact', path: '/contact' },
    ],
    blogLabel: 'Blog',
    skipToContent: 'Skip to content',
    switchLanguage: 'Česká verze',
    mainNav: 'Main navigation',
    footerNote: 'Marek Melichar · Brno, Czech Republic',
    notFound: {
      title: 'Page not found',
      text: 'This page does not exist or has been moved.',
      back: 'Back to home',
    },
    blog: {
      title: 'Blog',
      description: 'Articles about building websites and web applications.',
      published: 'Published',
      updated: 'Updated',
    },
  },
}

export const SOCIAL_LINKS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/melicharmarek/' },
  { label: 'GitHub', href: 'https://github.com/marekmelichar' },
] as const

export const CONTACT = {
  email: 'marek@marekmelichar.cz',
  phone: '+420 774 982 478',
} as const
