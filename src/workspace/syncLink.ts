import {
  accentAt,
  isBoardColor,
  normalizeUrl,
  uid,
  type Board,
  type Bookmark,
  type Page,
  type Preferences,
  type Workspace,
} from './model.ts'

export const MAX_QR_URL_LENGTH = 2600
const MAX_SYNC_PAYLOAD_CHARS = 256 * 1024

interface CompactBoard {
  n: string
  i?: string
  c?: string
  l: [string, string][]
}

interface CompactPage {
  n: string
  i?: string
  b: CompactBoard[]
}

interface CompactPayload {
  v: 1
  p: CompactPage[]
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/')
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4))
  const binary = atob(normalized + pad)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

async function deflateBytes(input: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream !== 'function') return null
  try {
    const stream = new Blob([new Uint8Array(input)]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    const buffer = await new Response(stream).arrayBuffer()
    return new Uint8Array(buffer)
  } catch {
    return null
  }
}

async function inflateBytes(input: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('This browser does not support compressed sync links.')
  }
  const stream = new Blob([new Uint8Array(input)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const buffer = await new Response(stream).arrayBuffer()
  return new Uint8Array(buffer)
}

export function resolveSyncOrigin(): string {
  if (typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)) {
    return window.location.origin
  }
  return ''
}

export async function encodeSyncPayload(pages: readonly Page[]): Promise<string> {
  const payload: CompactPayload = {
    v: 1,
    p: pages.map(page => ({
      n: page.name,
      i: page.icon,
      b: page.boards.map(board => ({
        n: board.name,
        i: board.icon,
        c: board.color,
        l: board.links.map(link => [link.title, link.url]),
      })),
    })),
  }
  const raw = new TextEncoder().encode(JSON.stringify(payload))
  const compressed = await deflateBytes(raw)
  if (compressed && compressed.byteLength < raw.byteLength) {
    return 'z.' + bytesToBase64Url(compressed)
  }
  return 'u.' + bytesToBase64Url(raw)
}

export async function buildSyncUrl(pages: readonly Page[], origin = resolveSyncOrigin()): Promise<string> {
  const encoded = await encodeSyncPayload(pages)
  const cleanOrigin = origin.trim().replace(/\/+$/, '')
  return cleanOrigin ? `${cleanOrigin}/#sync=${encoded}` : `#sync=${encoded}`
}

export function extractSyncToken(hash: string): string | null {
  const trimmed = hash.startsWith('#') ? hash.slice(1) : hash
  if (!trimmed.startsWith('sync=')) return null
  const token = trimmed.slice('sync='.length).trim()
  if (!token || token.length > MAX_SYNC_PAYLOAD_CHARS) return null
  return token
}

export async function decodeSyncToken(token: string, preferences: Preferences): Promise<Workspace> {
  if (!token || token.length > MAX_SYNC_PAYLOAD_CHARS) {
    throw new Error('Invalid sync link.')
  }
  const mode = token.slice(0, 2)
  const body = token.slice(2)
  if ((mode !== 'z.' && mode !== 'u.') || !/^[A-Za-z0-9_-]+$/.test(body)) {
    throw new Error('Invalid sync link format.')
  }

  const rawBytes = base64UrlToBytes(body)
  const jsonBytes = mode === 'z.' ? await inflateBytes(rawBytes) : rawBytes
  const parsed = JSON.parse(new TextDecoder().decode(jsonBytes)) as unknown
  if (!parsed || typeof parsed !== 'object' || (parsed as { v?: unknown }).v !== 1) {
    throw new Error('Unsupported sync link version.')
  }

  const rawPages = (parsed as { p?: unknown }).p
  if (!Array.isArray(rawPages) || rawPages.length === 0) {
    throw new Error('Sync link contains no pages.')
  }

  const pages: Page[] = []
  let linkCount = 0

  for (const rawPage of rawPages.slice(0, 24)) {
    if (!rawPage || typeof rawPage !== 'object') continue
    const pageObj = rawPage as Partial<CompactPage>
    const pageName = typeof pageObj.n === 'string' && pageObj.n.trim() ? pageObj.n.trim().slice(0, 60) : 'Synced'
    const pageIcon = typeof pageObj.i === 'string' && pageObj.i.trim() ? pageObj.i.trim() : 'folder'
    const boards: Board[] = []

    if (Array.isArray(pageObj.b)) {
      for (const rawBoard of pageObj.b.slice(0, 100)) {
        if (!rawBoard || typeof rawBoard !== 'object') continue
        const boardObj = rawBoard as Partial<CompactBoard>
        const boardName =
          typeof boardObj.n === 'string' && boardObj.n.trim() ? boardObj.n.trim().slice(0, 80) : 'General'
        const boardIcon = typeof boardObj.i === 'string' && boardObj.i.trim() ? boardObj.i.trim() : 'folder'
        const boardColor = isBoardColor(boardObj.c) ? boardObj.c : accentAt(boards.length)
        const links: Bookmark[] = []

        if (Array.isArray(boardObj.l)) {
          for (const entry of boardObj.l.slice(0, 500)) {
            if (!Array.isArray(entry) || entry.length < 2) continue
            const rawTitle = typeof entry[0] === 'string' ? entry[0].trim() : ''
            const rawUrl = typeof entry[1] === 'string' ? entry[1] : ''
            if (!/^https?:\/\//i.test(rawUrl)) continue
            const url = normalizeUrl(rawUrl)
            if (!url) continue
            links.push({ id: uid(), title: rawTitle || url, url })
            linkCount++
          }
        }

        if (links.length > 0) {
          boards.push({
            id: uid(),
            name: boardName,
            icon: boardIcon,
            color: boardColor,
            column: boards.length % 3,
            links,
          })
        }
      }
    }

    if (boards.length > 0) {
      pages.push({ id: uid(), name: pageName, icon: pageIcon, boards })
    }
  }

  const firstPage = pages[0]
  if (!firstPage || linkCount === 0) {
    throw new Error('Sync link contains no valid bookmarks.')
  }

  return {
    activePageId: firstPage.id,
    preferences: { ...preferences, remoteIcons: false },
    pages,
  }
}
