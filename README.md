# marekmelichar.cz / marekmelichar.com

Personal website of Marek Melichar: Czech on **marekmelichar.cz**, English on **marekmelichar.com**.
Built with [Astro](https://astro.build) as fully static HTML (no client JavaScript), served by Caddy on a VPS.

## Stack

| Layer     | Choice                                                                             |
| --------- | ---------------------------------------------------------------------------------- |
| Framework | Astro 7, static output, TypeScript strict                                          |
| Content   | MDX + typed content collections (Zod)                                              |
| Styling   | Plain CSS with design tokens, automatic light/dark                                 |
| Images    | `astro:assets` → AVIF/WebP                                                         |
| Quality   | Biome (lint + format), `astro check`, Playwright smoke tests                       |
| Delivery  | GitHub Actions → rsync → atomic release switch on the VPS                          |
| Hosting   | Caddy (auto-TLS, HTTP/3, strict CSP) on Contabo, DNS on Cloudflare, mail on Migadu |

## How the two languages work

Each locale is a **separate static build** for its own domain:

```
SITE_LOCALE=cs astro build   →  dist/cs  →  https://marekmelichar.cz
SITE_LOCALE=en astro build   →  dist/en  →  https://marekmelichar.com
```

- Content lives in `src/content/<collection>/<locale>/`. A page exists only on the domain whose folder contains it.
- Pages that are translations of each other share a `translationKey`. That produces `hreflang` links, and the language switch goes straight to the counterpart. Without a counterpart, the switch goes to the other site's home page.
- Navigation and fixed UI strings per language: `src/i18n/ui.ts`. Domains: `src/i18n/locales.ts`.

## Project structure

```
src/
  content/
    pages/{cs,en}/*.mdx   site pages; frontmatter `path` sets the URL
    blog/{cs,en}/*.mdx    blog posts → /blog/<file-name>  (Blog appears in the menu after the first post)
    projects.yaml         portfolio items (shared by both languages)
  components/content/     building blocks for MDX: Hero, Features/Feature, Section,
                          PortfolioGrid, PageIntro, ContactCards, CallToAction
  i18n/                   locales, UI strings, routing helpers
  layouts/Base.astro      <head>, SEO, hreflang, header, footer
  pages/                  routes ([...slug] renders the `pages` collection)
  styles/global.css       design tokens + base styles
infra/                    VPS, Caddy, deploy and DNS (see infra/README.md)
tests/                    Playwright smoke tests
```

## Everyday tasks

```bash
npm install
npm run dev          # Czech site on http://localhost:4321
npm run dev:en       # English site on http://localhost:4322
npm run verify       # lint + type check + build + smoke tests (same as CI)
```

**New blog post:** create `src/content/blog/en/my-post.mdx`:

```mdx
---
title: My post
description: One-sentence summary for search and social previews.
pubDate: 2026-12-01
translationKey: my-post   # optional: only if a Czech version exists
---

Text in **Markdown**.
```

Commit, push and merge to `master`. The post is live about a minute later.

**New page:** add `src/content/pages/<locale>/<name>.mdx` with `title`, `description` and `path`. Add it to the menu in `src/i18n/ui.ts`.

**New portfolio item:** add the image to `src/assets/portfolio/` and an entry in `src/content/projects.yaml`.

## Deployment

Pushing to `master` runs CI, deploys a new release, health-checks it, and rolls back automatically if the check fails.
Manual rollback: _Actions → Deploy → Run workflow → rollback: previous_. Server setup and secrets: [`infra/README.md`](infra/README.md).
