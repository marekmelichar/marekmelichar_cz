import { expect, test } from '@playwright/test'

type Expectations = {
  lang: string
  origin: string
  otherOrigin: string
  pages: { path: string; heading: RegExp }[]
}

const SITES: Record<string, Expectations> = {
  cs: {
    lang: 'cs',
    origin: 'https://marekmelichar.cz',
    otherOrigin: 'https://marekmelichar.com',
    pages: [
      { path: '/', heading: /Marek Melichar/ },
      { path: '/kontakt', heading: /Kontakt/ },
    ],
  },
  en: {
    lang: 'en',
    origin: 'https://marekmelichar.com',
    otherOrigin: 'https://marekmelichar.cz',
    pages: [
      { path: '/', heading: /Marek Melichar/ },
      { path: '/contact', heading: /Contact/ },
    ],
  },
}

const siteFor = (projectName: string) => {
  const site = SITES[projectName.split('-')[0] ?? '']
  if (!site) throw new Error(`No expectations for project ${projectName}`)
  return site
}

test.describe('pages', () => {
  test('render with correct lang, heading, canonical and hreflang', async ({ page }, info) => {
    const site = siteFor(info.project.name)
    for (const { path, heading } of site.pages) {
      const errors: string[] = []
      page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()))

      const res = await page.goto(path)
      expect(res?.status(), path).toBe(200)
      await expect(page.locator('html')).toHaveAttribute('lang', site.lang)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
      await expect(page.locator('h1')).toHaveCount(1)

      // Clean URL: no .html, no trailing slash (matches infra/web/nginx.conf and the sitemap)
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
        'href',
        path === '/' ? `${site.origin}/` : `${site.origin}${path}`,
      )
      // Every ported page has a translation, so it must link to the other domain.
      await expect(
        page.locator(`link[rel=alternate][hreflang]:not([hreflang="${site.lang}"])`).first(),
      ).toHaveAttribute('href', new RegExp(`^${site.otherOrigin}`))
      expect(errors, `${path} console errors`).toEqual([])
    }
  })

  test('CV homepage: sections, projects with live links, print helper', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('section#about p').first()).not.toBeEmpty()
    await expect(page.locator('section#experience .entry').first()).toBeVisible()
    const projectLinks = page.locator('section#projects h3 a')
    expect(await projectLinks.count()).toBeGreaterThanOrEqual(1)
    for (const a of await projectLinks.all()) {
      await expect(a).toHaveAttribute('href', /^https:\/\//)
    }
    // Screenshots load
    for (const img of await page.locator('figure.shot img').all()) {
      await img.scrollIntoViewIfNeeded()
      // loading="lazy": the fetch starts on scroll, so wait for it instead of reading at once
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => (el.complete ? el.naturalWidth : 0)))
        .toBeGreaterThan(0)
    }
    await expect(page.locator('a[href^="mailto:"]').first()).toBeVisible()
    // print.js reveals the print button
    await expect(page.locator('[data-print]')).toBeVisible()
  })

  test('header links home from the contact page', async ({ page }, info) => {
    const site = siteFor(info.project.name)
    const contact = site.pages[1]
    if (!contact) throw new Error('missing contact page')
    await page.goto(contact.path)
    const nav = page.getByRole('navigation')
    await expect(nav.locator(`a[href="${contact.path}"]`)).toHaveAttribute('aria-current', 'page')
    await nav.locator('a[href="/"]').click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Marek Melichar/)
  })

  test('language switch points to the translated page', async ({ page }, info) => {
    const site = siteFor(info.project.name)
    const contact = site.pages[1]
    if (!contact) throw new Error('missing contact page')
    await page.goto(contact.path)
    expect(await page.locator('nav a[hreflang]').getAttribute('href')).toMatch(
      new RegExp(`^${site.otherOrigin}/(kontakt|contact)$`),
    )
    await page.goto('/')
    expect(await page.locator('a[hreflang]').first().getAttribute('href')).toBe(`${site.otherOrigin}/`)
  })

  test('no horizontal overflow', async ({ page }, info) => {
    for (const { path } of siteFor(info.project.name).pages) {
      await page.goto(path)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, path).toBeLessThanOrEqual(0)
    }
  })

  test('no inline scripts; only the external print helper', async ({ page }) => {
    await page.goto('/')
    const scripts = page.locator('script')
    for (const script of await scripts.all()) {
      await expect(script).toHaveAttribute('src', '/print.js')
      expect(await script.evaluate((el) => el.textContent?.trim())).toBe('')
    }
    expect(await scripts.count()).toBeLessThanOrEqual(1)
  })
})

test('robots.txt points at this domain sitemap', async ({ request }, info) => {
  const site = siteFor(info.project.name)
  const body = await (await request.get('/robots.txt')).text()
  expect(body).toContain(`Sitemap: ${site.origin}/sitemap-index.xml`)
})
