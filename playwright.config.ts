import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

// SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD, already set by the job in CI
if (existsSync('.env')) process.loadEnvFile('.env')

const externalUrl = process.env.E2E_BASE_URL

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: externalUrl ?? 'http://localhost:5173',
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: 'auth.setup.ts' },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
  ],
  // Without E2E_BASE_URL, serve the production builds (needs a migrated and seeded database)
  webServer: externalUrl
    ? undefined
    : [
        {
          command: 'npm run build && npm run start:prod',
          cwd: 'backend',
          url: 'http://localhost:3000/api/health',
          // NODE_ENV=test: no rate limit and no real email
          env: { NODE_ENV: 'test' },
          timeout: 120_000,
        },
        {
          command: 'npm run build && npm run preview -- --port 5173 --strictPort',
          cwd: 'frontend',
          url: 'http://localhost:5173',
          env: { NODE_ENV: 'production' },
          timeout: 120_000,
        },
      ],
})
