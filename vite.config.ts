import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'vesper-public-assets',
      apply: 'build',
      generateBundle() {
        // A local export accidentally saved under public/ must never ship with the app.
        for (const fileName of [
          'dusk.webp',
          'favicon.svg',
          'Inter-LICENSE.txt',
          'manifest.webmanifest',
          'sw.js',
          'icons/icon-192.png',
          'icons/icon-512.png',
        ]) {
          this.emitFile({ type: 'asset', fileName, source: readFileSync('public/' + fileName) })
        }
      },
    },
  ],
  build: {
    copyPublicDir: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 20,
            },
            {
              name: 'brand-logos',
              test: /[\\/]src[\\/](assets[\\/]brands[\\/]|ui[\\/]siteLogos\.ts)/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
  server: {
    watch: {
      ignored: ['**/homepage/**', '**/test-results/**', '**/playwright-report/**', '**/dist-extension/**'],
    },
    fs: {
      deny: [
        '.env*',
        '*.{crt,pem,key,p12,pfx,cer,der,jks,kdbx}',
        '.npmrc',
        '.yarnrc.yml',
        '**/{.git,.aws,.ssh,secrets,homepage,backups,exports}/**',
        '**/*{bookmark,backup,export}*.{json,jsonl,csv,htm,html,yml,yaml,zip}',
        '**/desktop.ini',
      ],
    },
  },
})
