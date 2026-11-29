import { defineCollection } from 'astro:content'
import { file, glob } from 'astro/loaders'
import { z } from 'astro/zod'

/**
 * Content is organised per locale: `src/content/<collection>/<locale>/<file>.mdx`.
 * The locale is taken from the first path segment of the entry id.
 *
 * Pages in the two languages are independent. They may be translations of each
 * other (same `translationKey`) or completely different content.
 */
const routePath = z
  .string()
  .regex(/^\/([a-z0-9-]+(\/[a-z0-9-]+)*)?$/, 'Use a lowercase path like "/" or "/kontakt"')

const pages = defineCollection({
  loader: glob({ base: './src/content/pages', pattern: '{cs,en}/**/*.{md,mdx}' }),
  schema: z.object({
    title: z.string(),
    /** <title> override; defaults to `title · site name` */
    metaTitle: z.string().optional(),
    description: z.string().max(170),
    /** URL path on this locale's domain */
    path: routePath,
    /** Links translations across domains (hreflang + language switcher) */
    translationKey: z.string().optional(),
    noindex: z.boolean().default(false),
  }),
})

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '{cs,en}/**/*.{md,mdx}' }),
  schema: z.object({
    title: z.string(),
    description: z.string().max(170),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    translationKey: z.string().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
})

const projects = defineCollection({
  loader: file('src/content/projects.yaml'),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      image: image(),
      url: z.url().optional(),
      order: z.number().int(),
    }),
})

export const collections = { pages, blog, projects }
