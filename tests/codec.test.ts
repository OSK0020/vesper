import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decodeWorkspace, encodeWorkspace } from '../src/workspace/codec.ts'
import { defaultPreferences, type Workspace } from '../src/workspace/model.ts'
import { loadWorkspace, saveWorkspace, storageKey } from '../src/workspace/storage.ts'
import { boardAt, pageAt } from './fixtures.ts'

const seed: Workspace = {
  activePageId: 'p2',
  pages: [
    { id: 'p1', name: 'Home', icon: 'home', boards: [] },
    {
      id: 'p2',
      name: 'Study',
      icon: 'book',
      boards: [
        { id: 'b1', name: 'Courses', icon: 'folder', color: '#113355', column: 2, links: [] },
        {
          id: 'b2',
          name: 'Reading',
          icon: 'book',
          color: '#22AA77',
          column: 3,
          links: [
            {
              id: 'l1',
              title: 'Library',
              url: 'https://example.org/',
              description: 'For later',
              icon: 'book',
              category: 'Research',
              createdAt: '2026-09-19',
              updatedAt: '2026-11-19',
            },
          ],
        },
      ],
    },
  ],
  preferences: {
    ...defaultPreferences,
    privacy: true,
    clock: 'hidden',
    view: 'list',
    wallpaper: 'https://example.org/landscape.png',
    blur: 4,
    opacity: 70,
  },
}

function backupOf(workspace: Workspace): unknown {
  return JSON.parse(encodeWorkspace(workspace))
}

test('a full backup keeps link metadata, empty pages, empty boards and preferences', () => {
  assert.deepEqual(decodeWorkspace(backupOf(seed)), seed)
})

test('older preferences cannot enable network requests after restore', () => {
  const backup = { ...seed, exportVersion: 3, exportType: 'vesper-full-workspace-backup' }
  const restored = decodeWorkspace({ ...backup, preferences: { ...seed.preferences, remoteIcons: true } })
  assert.equal(restored.preferences.remoteIcons, false)
  assert.equal(restored.preferences.wallpaper, seed.preferences.wallpaper)
})

test('v3 repairs colliding identifiers without deleting links or losing the active page', () => {
  const copy = structuredClone(seed)
  const board = boardAt(copy, 1, 1)
  board.id = 'p2'
  const [original] = board.links
  assert.ok(original)
  board.links.push({ ...original })
  const restored = decodeWorkspace(backupOf(copy))
  const page = pageAt(restored, 1)
  const { id, links } = boardAt(restored, 1, 1)
  assert.equal(restored.activePageId, page.id)
  assert.equal(links.length, 2)
  assert.equal(new Set([id, page.id, ...links.map(link => link.id)]).size, 4)
})

test('invalid inputs cannot silently become an empty workspace', () => {
  const backup = backupOf(seed)
  assert.ok(backup && typeof backup === 'object' && !Array.isArray(backup))
  const board = boardAt(seed, 1, 1)
  const page = pageAt(seed, 1)
  for (const input of [
    null,
    {},
    [],
    { bookmarks: [null] },
    { bookmarks: [{ url: 'javascript:alert(1)' }] },
    { importedBookmarks: [], importedBoardsMeta: [{ column: 2 }] },
    { exportType: 'lumilist-bookmark-portability', bookmarks: [{ status: 'deleted' }] },
    { ...backup, exportVersion: 4, bookmarks: [] },
    { ...backup, pages: [] },
    { ...backup, activePageId: 'missing' },
    { ...backup, preferences: { ...seed.preferences, wallpaper: 'http://example.org/' } },
    { ...backup, preferences: { ...seed.preferences, remoteIcons: 'false' } },
    { ...backup, pages: [{ ...page, boards: [{ ...board, column: 4 }] }] },
    { ...backup, pages: [{ ...page, boards: [{ ...board, color: 'red' }] }] },
    { ...backup, pages: [{ ...page, boards: [{ ...board, links: [{ url: 'https://example.org' }] }] }] },
  ])
    assert.throws(() => decodeWorkspace(input))
})

test('LumiList imports active rows in page, column, board, then link order', () => {
  const active = { status: 'active', url: 'https://example.org/', pageName: 'Notes', pageOrder: 1 }
  const result = decodeWorkspace(
    {
      exportType: 'lumilist-bookmark-portability',
      bookmarks: [
        { ...active, pageName: 'Work', pageOrder: 2 },
        { ...active, boardName: 'Later', boardColumnIndex: 2 },
        { ...active, boardName: 'Read', boardOrder: 3 },
        { ...active, boardName: 'Daily', bookmarkOrder: 2, title: 'Second', boardAccentHex: '#dA4590' },
        { ...active, boardName: 'Daily', bookmarkOrder: 1, title: 'First' },
        null,
        { ...active, url: ' ' },
        { ...active, status: 'trashed' },
        { ...active, status: 'deleted' },
        { ...active, status: undefined },
      ],
    },
    seed.preferences,
  )
  assert.deepEqual(result.preferences, seed.preferences)
  assert.deepEqual(
    result.pages.map(page => page.name),
    ['Notes', 'Work'],
  )
  const boards = pageAt(result).boards
  assert.deepEqual(
    boards.map(board => board.name),
    ['Daily', 'Read', 'Later'],
  )
  const daily = boardAt(result)
  assert.equal(daily.color, '#dA4590')
  assert.deepEqual(
    daily.links.map(link => link.title),
    ['First', 'Second'],
  )
})

test('legacy imports prefer embedded logos and ignore external favicon addresses', () => {
  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  const gif = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
  const remote = 'https://example.org/favicon.ico'
  const bookmarks = [
    { icon: png, favicon: gif },
    { icon: 'book', favicon: gif, faviconUrl: png },
    { favicon: remote, faviconUrl: png, favIconUrl: gif },
    { faviconUrl: null, favIconUrl: gif },
    { icon: 'book', faviconUrl: remote },
    { favicon: remote, favIconUrl: 'data:image/svg+xml;base64,PHN2Zy8+' },
  ].map(fields => ({ ...fields, status: 'active', url: 'https://example.org/' }))
  for (const raw of [
    { importedBookmarks: bookmarks },
    { bookmarks },
    { exportType: 'lumilist-bookmark-portability', bookmarks },
  ]) {
    const { links } = boardAt(decodeWorkspace(raw))
    assert.deepEqual(
      links.map(link => link.icon),
      [png, gif, png, gif, 'book', undefined],
    )
  }

  const v3 = structuredClone(seed)
  const [link] = boardAt(v3, 1, 1).links
  assert.ok(link)
  Object.assign(link, { favicon: gif })
  assert.deepEqual(decodeWorkspace(backupOf(v3)), seed)
})

test('old Vesper backups preserve duplicate URLs, page-scoped boards and style overrides', () => {
  const link = { id: 'same', url: 'example.com', boardName: 'Media' }
  const workspace = decodeWorkspace(
    {
      importedBookmarks: [link, { ...link, pageName: 'school' }, { ...link, status: 'trashed' }],
      importedBoardsMeta: [
        { name: 'MEDIA', pageName: 'HOME', accentHex: '#ff0000' },
        { name: 'Media', pageName: 'School', accentHex: '#0000ff', columnIndex: 12 },
      ],
      importedPreferences: { glassMode: 'solid', brightnessMode: 'dim' },
    },
    seed.preferences,
  )
  assert.deepEqual(workspace.preferences, { ...seed.preferences, glassMode: 'solid', brightnessMode: 'dim' })
  const home = boardAt(workspace)
  const school = boardAt(workspace, 1)
  assert.equal(home.color, '#ff0000')
  assert.equal(school.color, '#0000ff')
  assert.equal(school.column, 3)
  assert.equal(home.links.length, 1)
  const [homeLink] = home.links
  const [schoolLink] = school.links
  assert.ok(homeLink && schoolLink)
  assert.notEqual(homeLink.id, schoolLink.id)
  assert.equal(homeLink.title, 'example.com')
  assert.equal(homeLink.url, 'https://example.com/')
})

test('v2 imports metadata-only pages, even when no bookmarks remain', () => {
  const { pages } = decodeWorkspace({
    exportType: 'vesper-full-workspace-backup',
    exportVersion: 2,
    bookmarks: [],
    customBoardsMeta: [
      { name: 'Reading', pageName: 'HOME' },
      { name: 'Reading', pageName: 'Work' },
    ],
  })
  assert.deepEqual(
    pages.map(page => [page.name, page.boards.length]),
    [
      ['Home', 1],
      ['Work', 1],
    ],
  )
})

test('storage migration never writes on read and preserves empty data and legacy keys', t => {
  const storage = new Map<string, string>()
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  })
  assert.deepEqual(loadWorkspace(seed), { workspace: seed })
  storage.set('vesper_bookmarks_data', '[]')
  storage.set('vesper_glass_mode', 'solid')
  const { workspace } = loadWorkspace(seed)
  assert.equal(workspace.preferences.glassMode, 'solid')
  assert.equal(pageAt(workspace).boards.length, 0)
  assert.equal(storage.size, 2)
  saveWorkspace(workspace)
  assert.equal(storage.size, 3)
  assert.equal(storage.get('vesper_bookmarks_data'), '[]')
  assert.deepEqual(loadWorkspace(seed), { workspace })

  storage.set(storageKey, '{')
  assert.ok(loadWorkspace(seed).error)
  assert.equal(storage.get(storageKey), '{')
  Object.defineProperty(globalThis, 'localStorage', {
    get() {
      throw new Error('Disabled')
    },
  })
  assert.ok(loadWorkspace(seed).error)
  assert.throws(() => saveWorkspace(seed), /Disabled/)
})

test('older v3 backups omitting new preference keys default cleanly and sanitize greetingName', () => {
  const legacyV3Prefs = {
    glassMode: 'frosted',
    brightnessMode: 'dim',
    view: 'list',
    wallpaper: 'night',
    blur: 8,
    opacity: 85,
    clock: '12h',
    privacy: true,
    remoteIcons: false,
  }
  const restored = decodeWorkspace({
    exportType: 'vesper-full-workspace-backup',
    exportVersion: 3,
    activePageId: seed.activePageId,
    pages: seed.pages,
    preferences: legacyV3Prefs,
  })
  assert.deepEqual(restored.preferences, {
    ...defaultPreferences,
    ...legacyV3Prefs,
  })

  const customPrefs = {
    ...defaultPreferences,
    superDark: true,
    density: 'compact' as const,
    monoFont: true,
    showDomains: false,
    showCounts: false,
    showGreeting: false,
    greetingName: '   ' + 'a'.repeat(50) + '   ',
    confirmClose: 'always' as const,
    mobileSinglePage: false,
    mobilePageId: 'p1',
  }
  const withCustom = decodeWorkspace({
    exportType: 'vesper-full-workspace-backup',
    exportVersion: 3,
    activePageId: seed.activePageId,
    pages: seed.pages,
    preferences: customPrefs,
  })
  assert.deepEqual(withCustom.preferences, {
    ...customPrefs,
    greetingName: 'a'.repeat(40),
  })

  const trimmedName = decodeWorkspace({
    exportType: 'vesper-full-workspace-backup',
    exportVersion: 3,
    activePageId: seed.activePageId,
    pages: seed.pages,
    preferences: { ...defaultPreferences, greetingName: '  Ori  ' },
  })
  assert.equal(trimmedName.preferences.greetingName, 'Ori')
})

test('v3 backups reject invalid types or values for new preference keys', () => {
  const backup = backupOf(seed)
  assert.ok(backup && typeof backup === 'object' && !Array.isArray(backup))
  const invalidPrefs: Record<string, unknown>[] = [
    { superDark: 'true' },
    { superDark: null },
    { density: 'cozy' },
    { density: 1 },
    { monoFont: 'false' },
    { monoFont: null },
    { showDomains: 1 },
    { showDomains: null },
    { showCounts: 'yes' },
    { showCounts: null },
    { showGreeting: 0 },
    { showGreeting: null },
    { greetingName: 123 },
    { greetingName: null },
    { confirmClose: 'never' },
    { confirmClose: false },
    { mobileSinglePage: 'true' },
    { mobileSinglePage: null },
    { mobilePageId: 42 },
    { mobilePageId: null },
  ]
  for (const override of invalidPrefs) {
    assert.throws(
      () => decodeWorkspace({ ...backup, preferences: { ...seed.preferences, ...override } }),
      /Invalid workspace preferences\./,
      `expected ${JSON.stringify(override)} to throw`,
    )
  }
})
