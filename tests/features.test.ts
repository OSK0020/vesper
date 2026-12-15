import assert from 'node:assert/strict'
import { test } from 'node:test'
import { faviconCandidates } from '../src/ui/extensionFavicon.ts'
import { isPublicFaviconHost, onlineFaviconUrls } from '../src/ui/onlineFavicon.ts'
import { splitSyncChunks } from '../src/workspace/browserSync.ts'
import { buildBookmarklet, parseCaptureUrl, parsePastedUrl } from '../src/workspace/capture.ts'
import { chromeTreeToWorkspace } from '../src/workspace/chromeBookmarks.ts'
import {
  backupFilename,
  decodeNetscapeBookmarks,
  isBackupDue,
  isNetscapeBookmarksHtml,
} from '../src/workspace/codec.ts'
import { defaultPreferences, type Workspace } from '../src/workspace/model.ts'
import { dedupePageLinks, mergeWorkspaces, sortPageLinks } from '../src/workspace/operations.ts'
import { buildSyncUrl, decodeSyncToken, extractSyncToken } from '../src/workspace/syncLink.ts'
import { boardAt } from './fixtures.ts'

test('parseCaptureUrl accepts hash fragments, query params and Web Share params while blocking unsafe URLs', () => {
  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  assert.deepEqual(
    parseCaptureUrl(
      '',
      '#add=' +
        new URLSearchParams({
          url: 'https://canva.com/design',
          title: 'Canva',
          note: 'Design deck',
          icon: png,
        }).toString(),
    ),
    {
      url: 'https://canva.com/design',
      title: 'Canva',
      description: 'Design deck',
      icon: png,
    },
  )

  assert.deepEqual(parseCaptureUrl('?add=example.com/path&title=Example', ''), {
    url: 'https://example.com/path',
    title: 'Example',
  })

  assert.deepEqual(parseCaptureUrl('?url=https://runwayml.com&title=Runway&text=Video+AI', ''), {
    url: 'https://runwayml.com/',
    title: 'Runway',
    description: 'Video AI',
  })

  // Unsafe schemes or non-raster icon values are rejected or stripped.
  assert.equal(parseCaptureUrl('?add=javascript:alert(1)', ''), null)
  assert.deepEqual(
    parseCaptureUrl(
      '',
      '#add=' +
        new URLSearchParams({ url: 'https://example.org', icon: 'https://evil.test/x.png' }).toString(),
    ),
    { url: 'https://example.org/' },
  )
})

test('parsePastedUrl only triggers on single explicit HTTP or HTTPS URLs', () => {
  assert.deepEqual(parsePastedUrl('  https://midjourney.com/explore  '), {
    url: 'https://midjourney.com/explore',
  })
  assert.equal(parsePastedUrl('hello world'), null)
  assert.equal(parsePastedUrl('example.com'), null)
  assert.equal(parsePastedUrl('https://a.com https://b.com'), null)
  assert.equal(parsePastedUrl('javascript:alert(1)'), null)
})

test('buildBookmarklet targets the local hash capture route without leaking URLs in query strings', () => {
  const code = buildBookmarklet('https://vesper.example/')
  assert.ok(code.startsWith('javascript:'))
  assert.ok(code.includes('https://vesper.example/#add='))
  assert.ok(!code.includes('?add='))
})

test('decodeNetscapeBookmarks imports folders, HTML entities and embedded icons while ignoring unsafe links', () => {
  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
  <META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
  <TITLE>Bookmarks</TITLE>
  <DL><p>
    <DT><H3>AI &amp; Video</H3>
    <DL><p>
      <DT><A HREF="https://canva.com/" ICON="${png}">Canva &amp; Docs</A>
      <DT><A HREF="javascript:void(0)">Bookmarklet</A>
      <DT><A HREF="https://runwayml.com/">Runway&#39;s Studio</A>
    </DL><p>
    <DT><H3>Design</H3>
    <DL><p>
      <DT><A HREF="https://figma.com/">Figma</A>
    </DL><p>
  </DL><p>`

  assert.equal(isNetscapeBookmarksHtml(html), true)
  const imported = decodeNetscapeBookmarks(html, defaultPreferences)
  assert.equal(imported.pages.length, 1)
  const aiBoard = boardAt(imported, 0, 0)
  assert.equal(aiBoard.name, 'AI & Video')
  assert.deepEqual(
    aiBoard.links.map(link => [link.title, link.url, link.icon]),
    [
      ['Canva & Docs', 'https://canva.com/', png],
      ["Runway's Studio", 'https://runwayml.com/', undefined],
    ],
  )
  const designBoard = boardAt(imported, 0, 1)
  assert.equal(designBoard.name, 'Design')
  assert.equal(designBoard.links[0]?.title, 'Figma')

  assert.throws(() => decodeNetscapeBookmarks('<html><body>Not bookmarks</body></html>'))
  assert.throws(() =>
    decodeNetscapeBookmarks('<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><A HREF="javascript:1">x</A></DL>'),
  )
})

test('sortPageLinks and dedupePageLinks operate cleanly per board on the active page', () => {
  const ws: Workspace = {
    activePageId: 'home',
    preferences: defaultPreferences,
    pages: [
      {
        id: 'home',
        name: 'Home',
        icon: 'home',
        boards: [
          {
            id: 'b1',
            name: 'Media',
            icon: 'play',
            color: '#b09aff',
            column: 0,
            links: [
              { id: '1', title: 'Runway', url: 'https://runwayml.com/' },
              { id: '2', title: 'canva', url: 'https://canva.com/' },
              { id: '3', title: 'Canva Copy', url: 'https://canva.com' },
            ],
          },
          {
            id: 'b2',
            name: 'Other',
            icon: 'folder',
            color: '#81bafa',
            column: 1,
            links: [{ id: '4', title: 'Canva Elsewhere', url: 'https://canva.com/' }],
          },
        ],
      },
    ],
  }

  const sorted = sortPageLinks(ws, 'home')
  assert.deepEqual(
    boardAt(sorted, 0, 0).links.map(l => l.title),
    ['canva', 'Canva Copy', 'Runway'],
  )
  // Sorting an already-sorted page returns the original reference.
  assert.equal(sortPageLinks(sorted, 'home'), sorted)

  const { workspace: deduped, removed } = dedupePageLinks(sorted, 'home')
  assert.equal(removed, 1)
  assert.deepEqual(
    boardAt(deduped, 0, 0).links.map(l => l.id),
    ['2', '1'],
  )
  // Intentional duplicate in another board is untouched.
  assert.equal(boardAt(deduped, 0, 1).links.length, 1)
  assert.equal(dedupePageLinks(deduped, 'home').removed, 0)
})

test('mergeWorkspaces adds only new links without duplicating existing URLs', () => {
  const base: Workspace = {
    activePageId: 'home',
    preferences: defaultPreferences,
    pages: [
      {
        id: 'home',
        name: 'Home',
        icon: 'home',
        boards: [
          {
            id: 'b1',
            name: 'Media',
            icon: 'play',
            color: '#b09aff',
            column: 0,
            links: [{ id: '1', title: 'Canva', url: 'https://canva.com/' }],
          },
        ],
      },
    ],
  }
  const incoming: Workspace = {
    activePageId: 'h2',
    preferences: defaultPreferences,
    pages: [
      {
        id: 'h2',
        name: 'HOME',
        icon: 'home',
        boards: [
          {
            id: 'b2',
            name: 'Media',
            icon: 'folder',
            color: '#ff9dbe',
            column: 1,
            links: [
              { id: 'x1', title: 'Canva Dup', url: 'https://canva.com' },
              { id: 'x2', title: 'Runway', url: 'https://runwayml.com/' },
            ],
          },
        ],
      },
    ],
  }

  const first = mergeWorkspaces(base, incoming)
  assert.equal(first.addedLinks, 1)
  assert.equal(first.skippedDuplicates, 1)
  assert.equal(boardAt(first.workspace, 0, 0).links.length, 2)

  // Merging the same file a second time adds 0 links and skips 2 duplicates.
  const second = mergeWorkspaces(first.workspace, incoming)
  assert.equal(second.addedLinks, 0)
  assert.equal(second.skippedDuplicates, 2)
  assert.equal(second.workspace, first.workspace)
})

test('chromeTreeToWorkspace maps Chrome bookmark folders into clean boards and filters unsafe URLs', () => {
  const base: Workspace = {
    activePageId: 'home',
    preferences: defaultPreferences,
    pages: [{ id: 'home', name: 'Home', icon: 'home', boards: [] }],
  }
  const mapped = chromeTreeToWorkspace(
    [
      {
        title: '',
        children: [
          {
            title: 'Bookmarks bar',
            children: [
              {
                title: 'AI Tools',
                children: [
                  { title: 'Claude', url: 'https://claude.ai/' },
                  { title: 'Bad', url: 'javascript:alert(1)' },
                ],
              },
            ],
          },
        ],
      },
    ],
    base,
  )
  assert.equal(boardAt(mapped, 0, 0).name, 'AI Tools')
  assert.equal(boardAt(mapped, 0, 0).links.length, 1)
  assert.equal(boardAt(mapped, 0, 0).links[0]?.title, 'Claude')
})

test('backupFilename and isBackupDue schedule local backup reminders cleanly', () => {
  const name = backupFilename(new Date(2026, 11, 15, 9, 5))
  assert.equal(name, 'vesper-backup-2026-12-15_09-05.json')

  assert.equal(isBackupDue({ ...defaultPreferences, backupIntervalDays: 0 }), false)
  assert.equal(isBackupDue({ ...defaultPreferences, backupIntervalDays: 7, lastBackupAt: '' }), true)
  const now = Date.parse('2026-12-15T12:00:00Z')
  assert.equal(
    isBackupDue({ ...defaultPreferences, backupIntervalDays: 7, lastBackupAt: '2026-12-12T12:00:00Z' }, now),
    false,
  )
  assert.equal(
    isBackupDue({ ...defaultPreferences, backupIntervalDays: 7, lastBackupAt: '2026-12-01T12:00:00Z' }, now),
    true,
  )
})

test('faviconCandidates generates www, root and https fallback URLs for Chrome cache lookups', () => {
  const fromBare = faviconCandidates('https://landing.love')
  assert.deepEqual(fromBare, ['https://landing.love', 'https://landing.love/', 'https://www.landing.love/'])

  const fromDeepHttp = faviconCandidates('http://www.saaspo.com/gallery')
  assert.ok(fromDeepHttp.includes('https://www.saaspo.com/'))
  assert.ok(fromDeepHttp.includes('https://saaspo.com/'))
  assert.ok(fromDeepHttp.includes('https://saaspo.com/gallery'))
})

test('onlineFaviconUrls serves public domains only and skips local or invalid hosts', () => {
  assert.equal(isPublicFaviconHost('localhost'), false)
  assert.equal(isPublicFaviconHost('127.0.0.1'), false)
  assert.equal(isPublicFaviconHost('missing.invalid'), false)
  assert.equal(isPublicFaviconHost('dev.local'), false)
  assert.equal(isPublicFaviconHost('landing.love'), true)

  assert.deepEqual(onlineFaviconUrls('missing.invalid'), [])
  assert.deepEqual(onlineFaviconUrls('landing.love'), [
    'https://www.google.com/s2/favicons?domain=landing.love&sz=64',
    'https://icons.duckduckgo.com/ip3/landing.love.ico',
  ])
})

test('syncLink encodes and decodes compressed #sync= URLs cleanly across devices', async () => {
  const url = await buildSyncUrl(
    [
      {
        id: 'p1',
        name: 'Home',
        icon: 'home',
        boards: [
          {
            id: 'b1',
            name: 'Dev',
            icon: 'code',
            color: '#c4b2ff',
            column: 0,
            links: [
              { id: 'l1', title: 'GitHub', url: 'https://github.com/' },
              { id: 'l2', title: 'Example', url: 'https://example.com/' },
            ],
          },
        ],
      },
    ],
    'https://vesper.example.com',
  )

  assert.ok(url.startsWith('https://vesper.example.com/#sync='))
  const token = extractSyncToken(new URL(url).hash)
  assert.ok(token)
  const decoded = await decodeSyncToken(token, defaultPreferences)
  assert.equal(decoded.pages.length, 1)
  assert.equal(decoded.pages[0]?.boards[0]?.links.length, 2)
  assert.equal(decoded.pages[0]?.boards[0]?.links[0]?.url, 'https://github.com/')

  // Large workspace (250 links) must compress and decompress without Web Streams backpressure deadlock.
  const manyLinks = Array.from({ length: 250 }, (_, i) => ({
    id: `l${i}`,
    title: `Example Tool ${i}`,
    url: `https://tool-${i}.example.com/workspace/item-${i}`,
  }))
  const bigUrl = await buildSyncUrl(
    [{ id: 'p2', name: 'DevTools', icon: 'code', boards: [{ id: 'b2', name: 'Tools', icon: 'code', color: '#81bafa', column: 0, links: manyLinks }] }],
    'https://vesper.example.com',
  )
  const bigToken = extractSyncToken(new URL(bigUrl).hash)
  assert.ok(bigToken)
  const bigDecoded = await decodeSyncToken(bigToken, defaultPreferences)
  assert.equal(bigDecoded.pages[0]?.boards[0]?.links.length, 250)

  // Chunking respects Chrome storage.sync per-item and total quota ceilings.
  const chunks = splitSyncChunks('a'.repeat(13_500))
  assert.equal(chunks?.length, 3)
  assert.equal(chunks?.join('').length, 13_500)
  assert.equal(splitSyncChunks('a'.repeat(90_000)), null)
})
