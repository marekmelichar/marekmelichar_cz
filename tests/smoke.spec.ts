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
    pages: [{ path: '/', heading: /Marek Melichar/ }],
  },
  en: {
    lang: 'en',
    origin: 'https://marekmelichar.com',
    otherOrigin: 'https://marekmelichar.cz',
    pages: [{ path: '/', heading: /Marek Melichar/ }],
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

  test('CV homepage: sections, contact links, print helper', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('section#about p').first()).not.toBeEmpty()
    await expect(page.locator('section#experience .entry').first()).toBeVisible()
    await expect(page.locator('#projects, .project')).toHaveCount(0)
    await expect(page.locator('#stack')).toBeVisible()
    await expect(page.locator('main img, main picture, main figure')).toHaveCount(0)
    await expect(page.locator('#contact a[rel~="me"]')).toHaveCount(2)
    await expect(page.locator('a[href^="mailto:"]').first()).toBeVisible()
    // print.js reveals the print button
    await expect(page.locator('[data-print]')).toBeVisible()
  })

  test('automatic monochrome theme and print colors', async ({ page }) => {
    await page.goto('/')
    const body = page.locator('body')
    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(body).toHaveCSS('background-color', 'rgb(23, 23, 23)')
    await expect(body).toHaveCSS('color', 'rgb(242, 242, 242)')
    await page.emulateMedia({ media: 'print' })
    await expect(body).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(page.locator('.contact-print')).toBeVisible()
    await page.emulateMedia({ media: 'screen', colorScheme: 'light' })
    await expect(body).toHaveCSS('color', 'rgb(0, 0, 0)')
    await expect(body).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  })

  test('language switch points to the other homepage', async ({ page }, info) => {
    const site = siteFor(info.project.name)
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
