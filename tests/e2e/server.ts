import type { FullConfig } from '@playwright/test'
import { preview } from 'vite'

// Keep Vite in the test process so teardown can close it directly on Windows.
export default async function startServer(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL
  if (!baseURL) throw new Error('Configure a Playwright baseURL to start the preview server.')
  const { hostname, port } = new URL(baseURL)
  const server = await preview({
    configFile: 'vite.config.ts',
    preview: { host: hostname, port: Number(port), strictPort: true },
    logLevel: 'error',
  })
  return () => server.close()
}
