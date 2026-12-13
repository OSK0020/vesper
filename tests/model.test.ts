import assert from 'node:assert/strict'
import { test } from 'node:test'
import { domain, isBoardColor, isColumn, isEmbeddedLogo, normalizeUrl } from '../src/workspace/model.ts'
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
