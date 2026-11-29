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
      { path: '/', heading: /Frontend architektura pro aplikace, které mají vydržet/ },
      { path: '/portfolio', heading: /Portfolio/ },
      { path: '/kontakt', heading: /Kontakt/ },
    ],
  },
  en: {
    lang: 'en',
    origin: 'https://marekmelichar.com',
    otherOrigin: 'https://marekmelichar.cz',
    pages: [
      { path: '/', heading: /Frontend architecture for applications built to last/ },
      { path: '/portfolio', heading: /Portfolio/ },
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

  test('navigation links resolve and mark the current page', async ({ page }, info) => {
    const site = siteFor(info.project.name)
    await page.goto('/')
    const nav = page.getByRole('navigation')
    for (const { path } of site.pages.slice(1)) {
      await nav.locator(`a[href="${path}"]`).click()
      await expect(page).toHaveURL(new RegExp(`${path}/?$`))
      await expect(nav.locator(`a[href="${path}"]`)).toHaveAttribute('aria-current', 'page')
    }
  })

  test('language switch points to the translated page', async ({ page }, info) => {
    const site = siteFor(info.project.name)
    const contact = site.pages[2]
    if (!contact) throw new Error('missing contact page')
    await page.goto(contact.path)
    const href = await page.locator('nav a[hreflang]').getAttribute('href')
    expect(href).toMatch(new RegExp(`^${site.otherOrigin}/(kontakt|contact)$`))
  })

  test('portfolio images load', async ({ page }) => {
    await page.goto('/portfolio')
    const images = page.locator('figure img')
    await expect(images).toHaveCount(6)
    for (const img of await images.all()) {
      await img.scrollIntoViewIfNeeded()
      await expect(img).toHaveJSProperty('complete', true)
      expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0)
    }
  })

  test('no horizontal overflow', async ({ page }, info) => {
    for (const { path } of siteFor(info.project.name).pages) {
      await page.goto(path)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, path).toBeLessThanOrEqual(0)
    }
  })

  test('ships no JavaScript', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('script')).toHaveCount(0)
  })
})

test('robots.txt points at this domain sitemap', async ({ request }, info) => {
  const site = siteFor(info.project.name)
  const body = await (await request.get('/robots.txt')).text()
  expect(body).toContain(`Sitemap: ${site.origin}/sitemap-index.xml`)
})
