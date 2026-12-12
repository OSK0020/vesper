import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Keep tiny vectors inline. Larger logos are cacheable and only requested when shown.
  build: {
    assetsInlineLimit(file, content) {
      if (!file.includes('/brands/')) return undefined
      return file.endsWith('.svg') && content.length <= 1024
    },
  },
  // A synced checkout can restore the separate Homepage project and old Playwright traces.
  server: { watch: { ignored: ['**/homepage/**', '**/test-results/**', '**/playwright-report/**'] } },
})
