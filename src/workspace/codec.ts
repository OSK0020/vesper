import {
  accentAt,
  defaultPreferences,
  domain,
  isBoardColor,
  isColumn,
  isEmbeddedLogo,
  normalizeUrl,
  uid,
} from './model.ts'
import type { Board, Bookmark, Page, Preferences, Workspace } from './model.ts'
import { isLocalWallpaper } from './wallpaper.ts'

const format = 'vesper-full-workspace-backup'
const lumiList = 'lumilist-bookmark-portability'
type Row = Record<string, unknown>

export function encodeWorkspace(workspace: Workspace): string {
  return JSON.stringify({ exportType: format, exportVersion: 3, ...workspace })
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function isRow(value: unknown): value is Row {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function rows(value: unknown, label: string): Row[] {
  check(Array.isArray(value) && value.every(isRow), 'Invalid ' + label + ' in this workspace.')
  return value
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function required(value: unknown, label: string): string {
  const result = text(value)
  check(result, 'Missing ' + label + ' in this workspace.')
  return result
}

function choice<T extends string>(value: unknown, values: readonly T[]): T | undefined {
  return values.find(option => option === value)
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(n, max))
}

function optionalBoolean(value: unknown, fallback: boolean): boolean {
  if (value === undefined) return fallback
  check(typeof value === 'boolean', 'Invalid workspace preferences.')
  return value
}

function optionalChoice<T extends string>(value: unknown, values: readonly T[], fallback: T): T {
  if (value === undefined) return fallback
  const matched = choice(value, values)
  check(matched !== undefined, 'Invalid workspace preferences.')
  return matched
}

function optionalString(value: unknown, fallback: string): string {
  if (value === undefined) return fallback
  check(typeof value === 'string', 'Invalid workspace preferences.')
  return value
}

function optionalNumberRange(value: unknown, min: number, max: number, fallback: number): number {
  if (value === undefined) return fallback
  check(typeof value === 'number' && Number.isFinite(value), 'Invalid workspace preferences.')
  return clamp(Math.round(value), min, max)
}

export function backupFilename(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}`
  return `vesper-backup-${stamp}.json`
}

export function isBackupDue(preferences: Preferences, now = Date.now()): boolean {
  if (preferences.backupIntervalDays <= 0) return false
  if (!preferences.lastBackupAt) return true
  const last = Date.parse(preferences.lastBackupAt)
  if (!Number.isFinite(last)) return true
  return now - last >= preferences.backupIntervalDays * 86_400_000
}

function readPreferences(raw: unknown, fallback?: Preferences): Preferences {
  if (fallback && raw == null) return { ...fallback }
  check(isRow(raw), 'Invalid workspace preferences.')
  const glassMode = choice(raw.glassMode, ['crystal', 'frosted', 'solid'])
  const brightnessMode = choice(raw.brightnessMode, ['dim', 'normal', 'luminous'])
  if (fallback) {
    return {
      ...fallback,
      glassMode: glassMode ?? fallback.glassMode,
      brightnessMode: brightnessMode ?? fallback.brightnessMode,
    }
  }

  const view = choice(raw.view, ['grid', 'list'])
  const clock = choice(raw.clock, ['12h', '24h', 'hidden'])
  const { blur, opacity, privacy, remoteIcons } = raw
  const source = text(raw.wallpaper)
  // Preserve older HTTPS preferences for backup compatibility. Rendering only accepts local images.
  const wallpaper = isLocalWallpaper(source)
    ? source
    : (choice(source, ['dusk', 'night', 'ocean', 'plain']) ??
      (/^https:\/\//i.test(source) && normalizeUrl(source)))
  check(
    glassMode &&
      brightnessMode &&
      view &&
      clock &&
      wallpaper &&
      typeof blur === 'number' &&
      Number.isFinite(blur) &&
      typeof opacity === 'number' &&
      Number.isFinite(opacity) &&
      typeof privacy === 'boolean' &&
      typeof remoteIcons === 'boolean',
    'Invalid workspace preferences.',
  )
  const onlineFavicons = optionalBoolean(raw.onlineFavicons, defaultPreferences.onlineFavicons)
  const superDark = optionalBoolean(raw.superDark, defaultPreferences.superDark)
  const density = optionalChoice(
    raw.density,
    ['comfortable', 'compact', 'ultra', 'custom'],
    defaultPreferences.density,
  )
  const customRowPadding = optionalNumberRange(
    raw.customRowPadding,
    1,
    16,
    defaultPreferences.customRowPadding,
  )
  const customCardPadding = optionalNumberRange(
    raw.customCardPadding,
    4,
    28,
    defaultPreferences.customCardPadding,
  )
  const customFontScale = optionalNumberRange(
    raw.customFontScale,
    80,
    120,
    defaultPreferences.customFontScale,
  )
  const customRadius = optionalNumberRange(raw.customRadius, 0, 28, defaultPreferences.customRadius)
  const rawCustomAccent = optionalString(raw.customAccent, defaultPreferences.customAccent).trim()
  check(rawCustomAccent === '' || isBoardColor(rawCustomAccent), 'Invalid workspace preferences.')
  const customAccent = rawCustomAccent
  const highContrast = optionalBoolean(raw.highContrast, defaultPreferences.highContrast)
  const customContrast = optionalNumberRange(raw.customContrast, 85, 140, defaultPreferences.customContrast)
  const customBorderOpacity = optionalNumberRange(
    raw.customBorderOpacity,
    10,
    60,
    defaultPreferences.customBorderOpacity,
  )
  const monoFont = optionalBoolean(raw.monoFont, defaultPreferences.monoFont)
  const showDomains = optionalBoolean(raw.showDomains, defaultPreferences.showDomains)
  const showCounts = optionalBoolean(raw.showCounts, defaultPreferences.showCounts)
  const showGreeting = optionalBoolean(raw.showGreeting, defaultPreferences.showGreeting)
  const greetingName = optionalString(raw.greetingName, defaultPreferences.greetingName)
    .trim()
    .slice(0, 40)
    .trim()
  const confirmClose = optionalChoice(
    raw.confirmClose,
    ['extension', 'always', 'off'],
    defaultPreferences.confirmClose,
  )
  const mobileSinglePage = optionalBoolean(raw.mobileSinglePage, defaultPreferences.mobileSinglePage)
  const mobilePageId = optionalString(raw.mobilePageId, defaultPreferences.mobilePageId)
  const backupIntervalDays = optionalNumberRange(
    raw.backupIntervalDays,
    0,
    365,
    defaultPreferences.backupIntervalDays,
  )
  const lastBackupAt = optionalString(raw.lastBackupAt, defaultPreferences.lastBackupAt)
  const chromeSyncIntervalDays = optionalNumberRange(
    raw.chromeSyncIntervalDays,
    0,
    365,
    defaultPreferences.chromeSyncIntervalDays,
  )
  const lastChromeSyncAt = optionalString(raw.lastChromeSyncAt, defaultPreferences.lastChromeSyncAt)
  const browserProfileSync = optionalBoolean(raw.browserProfileSync, defaultPreferences.browserProfileSync)
  const language = optionalChoice(
    raw.language,
    ['auto', 'en', 'he', 'es', 'zh', 'pt'],
    defaultPreferences.language,
  )

  return {
    glassMode,
    brightnessMode,
    view,
    clock,
    wallpaper,
    privacy,
    remoteIcons: false,
    onlineFavicons,
    blur: clamp(blur, 0, 32),
    opacity: clamp(opacity, 10, 100),
    superDark,
    density,
    customRowPadding,
    customCardPadding,
    customFontScale,
    customRadius,
    customAccent,
    highContrast,
    customContrast,
    customBorderOpacity,
    monoFont,
    showDomains,
    showCounts,
    showGreeting,
    greetingName,
    confirmClose,
    mobileSinglePage,
    mobilePageId,
    backupIntervalDays,
    lastBackupAt,
    chromeSyncIntervalDays,
    lastChromeSyncAt,
    browserProfileSync,
    language,
  }
}

// Keep duplicate URLs. Only identifiers must be unique, even across pages.
function identifiers() {
  const used = new Set<string>()
  return (input?: unknown) => {
    let id = text(input)
    while (!id || used.has(id)) id = uid()
    used.add(id)
    return id
  }
}

function readLink(raw: Row, id: string, legacy = false): Bookmark {
  const address = text(raw.url)
  const normalized = normalizeUrl(address)
  check(
    normalized && (legacy || /^https?:\/\//i.test(address)),
    'A bookmark has an invalid address. Use HTTP or HTTPS links.',
  )
  const url = legacy ? normalized : address
  const title = legacy ? text(raw.title) || domain(url) : required(raw.title, 'bookmark title')
  const link: Bookmark = { id, url, title }
  for (const key of ['description', 'icon', 'category', 'createdAt', 'updatedAt'] as const) {
    const value = raw[key]
    if (typeof value === 'string') link[key] = value
    else check(legacy || value === undefined, 'Invalid bookmark ' + key + '.')
  }
  if (legacy && !isEmbeddedLogo(link.icon)) {
    const embedded = [raw.favicon, raw.faviconUrl, raw.favIconUrl].map(text).find(isEmbeddedLogo)
    if (embedded) link.icon = embedded
  }
  return link
}

function readV3(raw: Row): Workspace {
  const id = identifiers()
  const input = rows(raw.pages, 'pages')
  const pages = input.map((page): Page => ({
    id: id(page.id),
    name: required(page.name, 'page name'),
    icon: required(page.icon, 'page icon'),
    boards: rows(page.boards, 'boards').map((board): Board => {
      const { column, color } = board
      check(isColumn(column), 'A board has an invalid column.')
      check(isBoardColor(color), 'A board has an invalid color.')
      return {
        id: id(board.id),
        name: required(board.name, 'board name'),
        icon: required(board.icon, 'board icon'),
        column,
        color,
        links: rows(board.links, 'bookmarks').map(link => readLink(link, id(link.id))),
      }
    }),
  }))
  const selected = pages[input.findIndex(page => page.id === raw.activePageId)]
  check(selected && text(raw.activePageId), 'The active page is missing from this workspace.')
  return { pages, activePageId: selected.id, preferences: readPreferences(raw.preferences) }
}

function order(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function readLegacy(raw: Row, preferences: Preferences): Workspace {
  const lumi = raw.exportType === lumiList
  const oldBackup = !lumi && raw.importedBookmarks !== undefined
  const source = oldBackup ? raw.importedBookmarks : raw.bookmarks
  // Portability archives can contain placeholders alongside active bookmarks.
  const records = lumi && Array.isArray(source) ? source.filter(isRow) : rows(source, 'bookmarks')
  const links = records.filter(row =>
    lumi ? row.status === 'active' && !!text(row.url) : row.status !== 'deleted' && row.status !== 'trashed',
  )
  check(!lumi || links.length, 'No active bookmarks were found in this LumiList file.')
  links.sort(
    (a, b) =>
      order(a.pageOrder) - order(b.pageOrder) ||
      order(a.boardColumnIndex) - order(b.boardColumnIndex) ||
      order(a.boardOrder) - order(b.boardOrder) ||
      order(a.bookmarkOrder) - order(b.bookmarkOrder),
  )

  const id = identifiers()
  const pages = new Map<string, { page: Page; index: Map<string, Board> }>()
  const boardOrder = new Map<Board, number>()

  function getPage(input: unknown) {
    const name = text(input) || 'Home'
    const key = name.toUpperCase()
    let entry = pages.get(key)
    if (!entry) {
      entry = {
        page: {
          id: id(),
          name: name === 'HOME' ? 'Home' : name,
          icon: key === 'HOME' ? 'home' : 'folder',
          boards: [],
        },
        index: new Map(),
      }
      pages.set(key, entry)
    }
    return entry
  }

  // Older formats duplicate placement on links. Explicit board metadata wins
  // because moving a board didn't always update its individual bookmarks.
  function getBoard(row: Row, metadata: boolean): Board {
    const { page, index } = getPage(row.pageName)
    const name = metadata ? required(row.name, 'board name') : text(row.boardName) || 'General'
    const key = name.toUpperCase()
    const color = text(metadata ? row.accentHex : row.boardAccentHex)
    const column = metadata ? row.columnIndex : row.boardColumnIndex
    let board = index.get(key)
    if (!board) {
      board = {
        id: id(),
        name,
        icon: 'folder',
        links: [],
        column: 0,
        color: accentAt(boardOrder.size),
      }
      index.set(key, board)
      page.boards.push(board)
    }
    if (isBoardColor(color)) board.color = color
    if (!metadata && boardOrder.has(board)) return board
    if (column != null) board.column = clamp(Math.floor(order(column)), 0, 3)
    boardOrder.set(board, order(row.boardOrder ?? boardOrder.get(board)))
    return board
  }

  for (const row of links) getBoard(row, false).links.push(readLink(row, id(row.id), true))
  const meta = oldBackup ? raw.importedBoardsMeta : raw.customBoardsMeta
  if (!lumi && meta !== undefined) {
    for (const row of rows(meta, 'board metadata')) getBoard(row, true)
  }
  const first = pages.values().next().value ?? getPage('Home')
  const result = Array.from(pages.values(), ({ page }) => {
    page.boards.sort((a, b) => a.column - b.column || order(boardOrder.get(a)) - order(boardOrder.get(b)))
    return page
  })
  return {
    pages: result,
    activePageId: first.page.id,
    preferences: readPreferences(oldBackup ? raw.importedPreferences : undefined, preferences),
  }
}

export function decodeWorkspace(raw: unknown, preferences = defaultPreferences): Workspace {
  check(isRow(raw), 'Choose a Vesper backup or a LumiList JSON export.')
  if (raw.exportType === format && raw.exportVersion === 3) return readV3(raw)
  check(
    raw.exportType === lumiList ||
      ((raw.exportType === undefined || raw.exportType === format) &&
        (raw.exportVersion === undefined || raw.exportVersion === 1 || raw.exportVersion === 2)),
    'Unsupported backup format or version.',
  )
  return readLegacy(raw, preferences)
}

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (match, dec, hex, named) => {
    if (dec) {
      const code = Number.parseInt(dec, 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match
    }
    if (hex) {
      const code = Number.parseInt(hex, 16)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match
    }
    const table: Record<string, string> = {
      amp: '&',
      lt: '<',
      gt: '>',
      quot: '"',
      apos: "'",
      nbsp: ' ',
    }
    return table[String(named).toLowerCase()] ?? match
  })
}

function htmlAttr(tag: string, name: string): string | undefined {
  const pattern = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')
  const match = pattern.exec(tag)
  const raw = match?.[1] ?? match?.[2] ?? match?.[3]
  return raw === undefined ? undefined : decodeHtmlEntities(raw).trim()
}

export function isNetscapeBookmarksHtml(content: string): boolean {
  const head = content.trimStart().slice(0, 512)
  return /<!doctype\s+netscape-bookmark-file|<dl\b|<meta[^>]+netscape-bookmark-file/i.test(head)
}

export function decodeNetscapeBookmarks(html: string, preferences = defaultPreferences): Workspace {
  check(
    typeof html === 'string' && isNetscapeBookmarksHtml(html),
    'Choose a browser bookmarks HTML export (Chrome, Edge, Firefox or Safari).',
  )
  const id = identifiers()
  const folderStack: string[] = []
  let pendingFolder: string | null = null
  const boards = new Map<string, Board>()
  let linkCount = 0

  function boardFor(name: string): Board {
    const clean = name.trim() || 'Bookmarks'
    const key = clean.toUpperCase()
    let board = boards.get(key)
    if (!board) {
      const index = boards.size
      board = {
        id: id(),
        name: clean,
        icon: 'folder',
        color: accentAt(index),
        column: index % 3,
        links: [],
      }
      boards.set(key, board)
    }
    return board
  }

  const tokenPattern = /<dl\b[^>]*>|<\/dl\s*>|<h3\b[^>]*>([\s\S]*?)<\/h3\s*>|<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi
  for (const match of html.matchAll(tokenPattern)) {
    const token = match[0]
    if (/^<h3\b/i.test(token)) {
      const heading = decodeHtmlEntities((match[1] ?? '').replace(/<[^>]*>/g, '')).trim()
      pendingFolder = heading || null
    } else if (/^<dl\b/i.test(token)) {
      if (pendingFolder) {
        folderStack.push(pendingFolder)
        pendingFolder = null
      } else {
        folderStack.push('')
      }
    } else if (/^<\/dl/i.test(token)) {
      folderStack.pop()
      pendingFolder = null
    } else if (/^<a\b/i.test(token)) {
      const attrs = match[2] ?? ''
      const href = htmlAttr(attrs, 'href')
      const url = href && /^https?:\/\//i.test(href) ? normalizeUrl(href) : null
      if (!url) continue
      const rawTitle = decodeHtmlEntities((match[3] ?? '').replace(/<[^>]*>/g, '')).trim()
      const icon = htmlAttr(attrs, 'icon')
      const folderName = [...folderStack].reverse().find(Boolean) ?? 'Imported Bookmarks'
      const link: Bookmark = {
        id: id(),
        title: rawTitle || domain(url),
        url,
      }
      if (isEmbeddedLogo(icon)) link.icon = icon
      boardFor(folderName).links.push(link)
      linkCount++
    }
  }

  check(linkCount > 0, 'No valid HTTP or HTTPS bookmarks were found in this HTML file.')
  const homeId = id('home')
  return {
    activePageId: homeId,
    preferences: { ...preferences, remoteIcons: false },
    pages: [{ id: homeId, name: 'Home', icon: 'home', boards: Array.from(boards.values()) }],
  }
}

export function isChromeSyncDue(preferences: Preferences, now = Date.now()): boolean {
  if (!preferences.chromeSyncIntervalDays || preferences.chromeSyncIntervalDays <= 0) return false
  if (!preferences.lastChromeSyncAt) return true
  const last = Date.parse(preferences.lastChromeSyncAt)
  if (!Number.isFinite(last)) return true
  return now - last >= preferences.chromeSyncIntervalDays * 24 * 60 * 60 * 1000
}
