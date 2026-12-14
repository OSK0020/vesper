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

// Keep manifest.json 100% valid MV3 with NO chrome_url_overrides so normal Ctrl+T stays Chrome's default.
// background.js detects bundled mode by probing chrome.runtime.getURL('index.html').
const manifest = JSON.parse(readFileSync(join('extension', 'manifest.json'), 'utf8'))
manifest.name = 'Vesper · Bookmarks'
manifest.description =
  'Your private offline Vesper bookmark workspace — opens once as a pinned tab and saves pages with local favicon capture.'
delete manifest.chrome_url_overrides
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

console.log(
  `Built Chrome extension package in ${outDir}/ (Singleton Pinned Tab + Quick Save + local favicon capture; Ctrl+T untouched).`,
)
