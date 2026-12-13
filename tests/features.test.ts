import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildBookmarklet, parseCaptureUrl, parsePastedUrl } from '../src/workspace/capture.ts'
import { decodeNetscapeBookmarks, isNetscapeBookmarksHtml } from '../src/workspace/codec.ts'
import { defaultPreferences, type Workspace } from '../src/workspace/model.ts'
import { dedupePageLinks, sortPageLinks } from '../src/workspace/operations.ts'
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
