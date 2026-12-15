import { execFileSync } from 'node:child_process'
import { existsSync, rmSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

const sourceDir = resolve('dist-extension')
const outFile = resolve('vesper-extension.zip')

if (!existsSync(sourceDir)) {
  throw new Error('dist-extension/ does not exist. Run "npm run build:extension" first.')
}

if (existsSync(outFile)) rmSync(outFile, { force: true })

if (process.platform === 'win32') {
  execFileSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path '${sourceDir}\\*' -DestinationPath '${outFile}' -Force`,
    ],
    { stdio: 'inherit' },
  )
} else {
  execFileSync('zip', ['-rq', outFile, '.'], { cwd: sourceDir, stdio: 'inherit' })
}

const kb = (statSync(outFile).size / 1024).toFixed(1)
console.log(`Packaged Chrome Web Store upload archive: vesper-extension.zip (${kb} KB)`)
