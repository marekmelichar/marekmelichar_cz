import { defineConfig, devices } from '@playwright/test'

/**
 * Smoke tests against the production builds (`npm run build` first).
 * Each locale is served by `astro preview` on its own port, mirroring the two domains.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { trace: 'off' },
  projects: [
    { name: 'cs', use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4321' } },
    { name: 'en', use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4322' } },
    { name: 'cs-mobile', use: { ...devices['Pixel 7'], baseURL: 'http://localhost:4321' } },
  ],
  webServer: [
    { command: 'npm run preview:cs', url: 'http://localhost:4321', reuseExistingServer: !process.env.CI },
    { command: 'npm run preview:en', url: 'http://localhost:4322', reuseExistingServer: !process.env.CI },
  ],
})
