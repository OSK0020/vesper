import {
  accentAt,
  domain,
  isEmbeddedLogo,
  normalizeUrl,
  uid,
  type Board,
  type Bookmark,
  type Workspace,
} from './model.ts'
import { mergeWorkspaces, type MergeSummary } from './operations.ts'

export interface ChromeBookmarkNode {
  id?: string
  title?: string
  url?: string
  children?: ChromeBookmarkNode[]
}

interface ChromeRuntimeLike {
  getURL?: (path: string) => string
}

interface ChromeBookmarksLike {
  getTree?: () => Promise<ChromeBookmarkNode[]>
}

interface ChromeGlobalLike {
  bookmarks?: ChromeBookmarksLike
  runtime?: ChromeRuntimeLike
}

function getChromeGlobal(): ChromeGlobalLike | undefined {
  return (globalThis as { chrome?: ChromeGlobalLike }).chrome
}

export function hasChromeBookmarksApi(): boolean {
  return typeof getChromeGlobal()?.bookmarks?.getTree === 'function'
}

const genericRootNames = new Set([
  '',
  'bookmarks bar',
  'other bookmarks',
  'mobile bookmarks',
  'סרגל הסימניות',
  'סימניות אחרות',
  'סימניות בנייד',
])

export function chromeTreeToWorkspace(roots: readonly ChromeBookmarkNode[], current: Workspace): Workspace {
  const boards = new Map<string, Board>()

  function boardFor(name: string): Board {
    const clean = name.trim() || 'Chrome Bookmarks'
    const key = clean.toUpperCase()
    let board = boards.get(key)
    if (!board) {
      const index = boards.size
      board = {
        id: uid(),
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

  function walk(node: ChromeBookmarkNode, folderName: string) {
    if (node.url) {
      if (!/^https?:\/\//i.test(node.url)) return
      const normalized = normalizeUrl(node.url)
      if (!normalized) return
      const title = node.title?.trim() || domain(normalized)
      boardFor(folderName).links.push({ id: uid(), title, url: normalized })
      return
    }
    const label = node.title?.trim() ?? ''
    const nextFolder = genericRootNames.has(label.toLowerCase()) ? folderName : label
    for (const child of node.children ?? []) {
      walk(child, nextFolder)
    }
  }

  for (const root of roots) walk(root, 'Chrome Bookmarks')

  const activePage = current.pages.find(p => p.id === current.activePageId) ?? current.pages[0]
  const pageName = activePage?.name ?? 'Home'
  const pageIcon = activePage?.icon ?? 'home'
  const pageId = uid()

  return {
    activePageId: pageId,
    preferences: current.preferences,
    pages: [{ id: pageId, name: pageName, icon: pageIcon, boards: Array.from(boards.values()) }],
  }
}

async function captureExtensionFavicon(pageUrl: string): Promise<string | undefined> {
  const getURL = getChromeGlobal()?.runtime?.getURL
  if (typeof getURL !== 'function' || typeof createImageBitmap !== 'function') return undefined
  try {
    const endpoint = new URL(getURL('/_favicon/'))
    endpoint.searchParams.set('pageUrl', pageUrl)
    endpoint.searchParams.set('size', '64')
    const response = await fetch(endpoint.href)
    if (!response.ok) return undefined
    const blob = await response.blob()
    if (!blob.size) return undefined
    const bitmap = await createImageBitmap(blob)
    try {
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 64 / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) return undefined
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const dataUrl = canvas.toDataURL('image/png')
      return isEmbeddedLogo(dataUrl) ? dataUrl : undefined
    } finally {
      bitmap.close()
    }
  } catch {
    return undefined
  }
}

export async function syncChromeBookmarks(current: Workspace): Promise<MergeSummary> {
  const getTree = getChromeGlobal()?.bookmarks?.getTree
  if (typeof getTree !== 'function') {
    throw new Error('Direct Chrome bookmark sync is available inside the Vesper Chrome Extension.')
  }
  const tree = await getTree()
  const incoming = chromeTreeToWorkspace(tree, current)

  // Capture local Chrome cached favicons for incoming links (up to 60 per sync so it stays snappy).
  const links: Bookmark[] = incoming.pages.flatMap(page => page.boards.flatMap(board => board.links))
  const existingUrls = new Set<string>()
  for (const page of current.pages) {
    for (const board of page.boards) {
      for (const link of board.links) existingUrls.add(normalizeUrl(link.url) ?? link.url)
    }
  }
  const freshLinks = links.filter(link => !existingUrls.has(normalizeUrl(link.url) ?? link.url)).slice(0, 60)
  await Promise.all(
    freshLinks.map(async link => {
      const icon = await captureExtensionFavicon(link.url)
      if (icon) link.icon = icon
    }),
  )

  return mergeWorkspaces(current, incoming)
}
