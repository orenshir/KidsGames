import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: 'http://127.0.0.1:4173/KidsGames/',
    viewport: { width: 480, height: 854 },
    trace: 'retain-on-failure',
  },
  projects: [{
    name: 'chromium',
    use: {
      ...devices['Desktop Chrome'],
      viewport: { width: 480, height: 854 },
      channel: process.env.PLAYWRIGHT_CHANNEL,
    },
  }],
  webServer: {
    command: 'node tools/serve.mjs',
    url: 'http://127.0.0.1:4173/KidsGames/',
    reuseExistingServer: !process.env.CI,
  },
})
