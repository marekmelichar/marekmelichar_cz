# marekmelichar.cz / marekmelichar.com

Personal website of Marek Melichar: Czech on **marekmelichar.cz**, English on **marekmelichar.com**.
Built with [Astro](https://astro.build) as fully static HTML (no client JavaScript), served from a small nginx container on the shared VPS.

## Stack

| Layer     | Choice                                                                                               |
| --------- | ---------------------------------------------------------------------------------------------------- |
| Framework | Astro 7, static output, TypeScript strict                                                            |
| Content   | MDX + typed content collections (Zod)                                                                |
| Styling   | Plain CSS with design tokens, automatic light/dark                                                   |
| Images    | `astro:assets` → AVIF/WebP                                                                           |
| Quality   | Biome (lint + format), `astro check`, Playwright smoke tests                                         |
| Delivery  | GitHub Actions → image on GHCR → restricted deploy hook on the VPS                                   |
| Hosting   | nginx-unprivileged behind edge-nginx (nettio-platform) on Contabo, DNS on Cloudflare, mail on Migadu |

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
    cv/{cs,en}.yaml       homepage CV facts: role, experience, projects, principles, stack
  components/content/     building blocks for MDX pages: PageIntro, ContactCards
  i18n/                   locales, UI strings, routing helpers
  layouts/Base.astro      <head>, SEO, hreflang, header, footer
  pages/                  routes ([...slug] renders the `pages` collection)
  styles/global.css       design tokens + base styles
infra/                    container nginx config, DNS (see infra/README.md)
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

**Homepage (online CV):** the About text is `src/content/pages/<locale>/index.mdx`. Everything else (role, experience, projects, how I work, stack, an optional photo) is in `src/content/cv/<locale>.yaml`. Sections with no entries are left out automatically. The template is `src/pages/index.astro`.

## Deployment

Same model as the notes and brno-cycle-explorer projects on the shared VPS:

- **Deploy:** pushing to `master` runs CI, builds `ghcr.io/marekmelichar/marekmelichar_cz/web:<sha>`, and triggers the restricted deploy hook on the VPS (`docker compose pull && up -d`).
- **Roll back:** `git revert` the bad commit and push.
- **Preview before go-live:** password-protected `marek-cz.nettio.eu` / `marek-en.nettio.eu` (no DNS change needed).

One-time setup (VPS-manager hook, nettio-platform edge config, secrets): [`infra/README.md`](infra/README.md).
