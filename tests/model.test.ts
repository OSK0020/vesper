import assert from 'node:assert/strict'
import { test } from 'node:test'
import { timeGreeting } from '../src/workspace/greeting.ts'
import {
  domain,
  isBoardColor,
  isColumn,
  isEmbeddedLogo,
  normalizeUrl,
  safeHttpUrl,
} from '../src/workspace/model.ts'
import { isLocalWallpaper, wallpaperKind } from '../src/workspace/wallpaper.ts'

test('normalizeUrl validates schemes, ports, credentials and control characters', () => {
  assert.equal(normalizeUrl('example.com'), 'https://example.com/')
  assert.equal(normalizeUrl('  http://localhost:3000/app?x=1  '), 'http://localhost:3000/app?x=1')
  assert.equal(normalizeUrl('localhost:5173/test'), 'https://localhost:5173/test')

  for (const bad of [
    '',
    '   ',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'file:///C:/Windows/System32',
    'ftp://example.com/file',
    'https://user:pass@example.com/',
    'https://user@example.com/',
    'https://example.com/a\\b',
    'https://example.com/\nheader',
  ]) {
    assert.equal(normalizeUrl(bad), null, `expected "${bad}" to be rejected`)
  }

  assert.equal(safeHttpUrl('https://github.com/OSK0020/vesper'), 'https://github.com/OSK0020/vesper')
  assert.equal(safeHttpUrl('http://localhost:5173/'), 'http://localhost:5173/')
  assert.equal(safeHttpUrl('javascript:alert(1)'), undefined)
  assert.equal(safeHttpUrl('data:text/html,<script>1</script>'), undefined)
  assert.equal(safeHttpUrl('https://user:pass@example.com/'), undefined)
})

test('isEmbeddedLogo accepts only bounded raster data URLs', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo='
  const webp = 'data:image/webp;base64,UklGRg=='
  const ico = 'data:image/x-icon;base64,AAABAAE='
  assert.equal(isEmbeddedLogo(png), true)
  assert.equal(isEmbeddedLogo(webp), true)
  assert.equal(isEmbeddedLogo(ico), true)

  const oversized = 'data:image/png;base64,' + 'A'.repeat(128 * 1024)
  for (const bad of [
    undefined,
    '',
    'https://example.com/icon.png',
    'data:image/svg+xml;base64,PHN2Zy8+',
    'data:text/html;base64,PHNjcmlwdD4=',
    oversized,
  ]) {
    assert.equal(isEmbeddedLogo(bad), false)
  }
})

test('domain strips www prefix, preserves subdomains and caches results', () => {
  assert.equal(domain('https://www.example.com/docs'), 'example.com')
  assert.equal(domain('https://www.example.com/docs'), 'example.com')
  assert.equal(domain('https://docs.github.com/en'), 'docs.github.com')
  assert.throws(() => domain('not-a-url'))
})

test('board validators enforce hex colors and column bounds', () => {
  assert.equal(isBoardColor('#a1B2c3'), true)
  assert.equal(isBoardColor('#fff'), false)
  assert.equal(isBoardColor('rgb(0,0,0)'), false)
  assert.equal(isColumn(0), true)
  assert.equal(isColumn(3), true)
  assert.equal(isColumn(-1), false)
  assert.equal(isColumn(4), false)
  assert.equal(isColumn(1.5), false)
})

test('wallpaperKind and isLocalWallpaper reject remote, oversized and non-raster sources', () => {
  const localJpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
  assert.equal(isLocalWallpaper(localJpeg), true)
  assert.equal(wallpaperKind(localJpeg), 'custom')
  assert.equal(wallpaperKind('dusk'), 'dusk')
  assert.equal(wallpaperKind('night'), 'night')
  assert.equal(wallpaperKind('ocean'), 'ocean')
  assert.equal(wallpaperKind('plain'), 'plain')

  const oversized = 'data:image/jpeg;base64,' + 'A'.repeat(1024 * 1024)
  assert.equal(isLocalWallpaper(oversized), false)
  assert.equal(isLocalWallpaper('data:image/svg+xml;base64,PHN2Zy8+'), false)
  assert.equal(isLocalWallpaper('data:image/gif;base64,R0lGODlh'), false)

  // Remote URLs, unknown themes and Object.prototype keys must safely fall back to dusk.
  assert.equal(wallpaperKind('https://example.com/bg.jpg'), 'dusk')
  assert.equal(wallpaperKind('toString'), 'dusk')
  assert.equal(wallpaperKind('constructor'), 'dusk')
  assert.equal(wallpaperKind(''), 'dusk')
})

test('timeGreeting covers all four time bands and formats optional names', () => {
  const at = (hour: number) => new Date(2026, 5, 15, hour, 30)

  for (const hour of [5, 8, 11]) {
    assert.deepEqual(timeGreeting(at(hour)), {
      headline: 'Good morning',
      note: 'Everything is saved locally.',
    })
  }
  for (const hour of [12, 15, 17]) {
    assert.deepEqual(timeGreeting(at(hour)), {
      headline: 'Good afternoon',
      note: 'Your links are right where you left them.',
    })
  }
  for (const hour of [18, 20, 21]) {
    assert.deepEqual(timeGreeting(at(hour)), {
      headline: 'Good evening',
      note: 'Saved locally in your browser.',
    })
  }
  for (const hour of [22, 23, 0, 2, 4]) {
    assert.deepEqual(timeGreeting(at(hour)), {
      headline: 'Late night',
      note: 'Saved locally in your browser.',
    })
  }

  assert.equal(timeGreeting(at(9), '').headline, 'Good morning')
  assert.equal(timeGreeting(at(9), '   ').headline, 'Good morning')
  assert.equal(timeGreeting(at(9), '  Ori  ').headline, 'Good morning, Ori')
  assert.equal(timeGreeting(at(14), 'Dana').headline, 'Good afternoon, Dana')
  assert.equal(timeGreeting(at(19), 'Alex').headline, 'Good evening, Alex')
  assert.equal(timeGreeting(at(1), '  Sam ').headline, 'Late night, Sam')
})
