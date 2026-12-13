import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const outDir = 'dist-extension'
rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })

// Copy the built Vesper web app into the extension package.
cpSync('dist', outDir, { recursive: true })

// Copy the MV3 extension runtime and icons.
for (const entry of ['background.js', 'options.html', 'options.js', 'icons']) {
  cpSync(join('extension', entry), join(outDir, entry), { recursive: true })
}

// Enable Chrome New Tab override in the bundled standalone extension package.
const manifest = JSON.parse(readFileSync(join('extension', 'manifest.json'), 'utf8'))
manifest.name = 'Vesper · Bookmarks'
manifest.chrome_url_overrides = { newtab: 'index.html' }
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

console.log(`Built Chrome extension package in ${outDir}/ (New Tab + Quick Save + local favicon capture).`)
