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
  /** Homepage (online CV) section labels and link texts */
  cv: {
    nav: string
    about: string
    experience: string
    projects: string
    principles: string
    stack: string
    live: string
    code: string
    email: string
    print: string
    colophon: string
  }
}

export const UI: Record<Locale, UiStrings> = {
  cs: {
    siteName: 'Marek Melichar',
    tagline: 'Senior frontend developer',
    nav: [
      { label: 'Domů', path: '/' },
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
      description: 'Články o frontendové architektuře a vývoji webových aplikací.',
      published: 'Publikováno',
      updated: 'Aktualizováno',
    },
    cv: {
      nav: 'Obsah stránky',
      about: 'O mně',
      experience: 'Zkušenosti',
      projects: 'Projekty',
      principles: 'Na čem mi záleží',
      stack: 'Technologie',
      live: 'Aplikace',
      code: 'Kód',
      email: 'E-mail',
      print: 'Vytisknout CV',
      colophon:
        'Sázeno písmy Literata a JetBrains Mono. Postaveno v Astru, běží na mém serveru. Kód je na GitHubu.',
    },
  },
  en: {
    siteName: 'Marek Melichar',
    tagline: 'Senior frontend developer',
    nav: [
      { label: 'Home', path: '/' },
      { label: 'Contact', path: '/contact' },
    ],
    blogLabel: 'Blog',
    skipToContent: 'Skip to content',
    switchLanguage: 'Česká verze',
    mainNav: 'Main navigation',
    footerNote: 'Marek Melichar · Business ID (IČ) 76334813',
    notFound: {
      title: 'Page not found',
      text: 'This page does not exist or has been moved.',
      back: 'Back to home',
    },
    blog: {
      title: 'Blog',
      description: 'Articles on frontend architecture and building web applications.',
      published: 'Published',
      updated: 'Updated',
    },
    cv: {
      nav: 'On this page',
      about: 'About',
      experience: 'Experience',
      projects: 'Projects',
      principles: 'What I care about',
      stack: 'Stack',
      live: 'App',
      code: 'Code',
      email: 'Email',
      print: 'Print CV',
      colophon:
        'Set in Literata and JetBrains Mono. Built with Astro, running on my own server. The code is on GitHub.',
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
