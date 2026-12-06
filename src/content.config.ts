import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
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

/**
 * Structured CV data, one YAML file per locale: src/content/cv/{cs,en}.yaml (entry id = locale).
 * The homepage renders it; sections with no entries (e.g. an empty `experience`) are omitted.
 */
const tag = z.string().min(1)
const cv = defineCollection({
  loader: glob({ base: './src/content/cv', pattern: '{cs,en}.yaml' }),
  schema: ({ image }) =>
    z.object({
      role: z.string(),
      /** One scannable line under the role: years, focus, location (shown in mono) */
      summary: z.string(),
      /** Optional portrait, path relative to the YAML file */
      photo: image().optional(),
      experience: z
        .array(
          z.object({
            period: z.string(),
            role: z.string(),
            company: z.string(),
            url: z.url().optional(),
            /** Plain prose, a few sentences. In a `>-` block, a blank line starts a new paragraph. */
            description: z.string().optional(),
            stack: z.array(tag).default([]),
          }),
        )
        .default([]),
      projects: z.array(
        z.object({
          name: z.string(),
          url: z.url().optional(),
          repo: z.url().optional(),
          description: z.string(),
          /** Screenshot, path relative to the YAML file */
          image: image().optional(),
          imageAlt: z.string().optional(),
          stack: z.array(tag).default([]),
          /** Include in the printed CV (false = web only) */
          print: z.boolean().default(true),
        }),
      ),
      principles: z.array(z.string()).default([]),
      stack: z.array(z.object({ group: z.string(), items: z.string() })).default([]),
    }),
})

export const collections = { pages, blog, cv }
