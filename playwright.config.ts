import { defineConfig } from '@playwright/test'

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH

export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e/server.ts',
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL: 'http://127.0.0.1:5178',
    viewport: { width: 1440, height: 960 },
    launchOptions: executablePath ? { executablePath } : {},
    trace: 'retain-on-failure',
  },
})
