import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './e2e',
  timeout: 45000,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:42876',
    channel: process.env.PW_CHANNEL || undefined,
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'npm run preview -- --port 42876 --strictPort',
    url: 'http://127.0.0.1:42876',
    reuseExistingServer: false,
  },
})
