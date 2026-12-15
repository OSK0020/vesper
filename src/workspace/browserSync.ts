import type { Preferences, Workspace } from './model.ts'
import { decodeSyncToken, encodeSyncPayload } from './syncLink.ts'

const META_KEY = 'vesper_sync_meta'
const CHUNK_PREFIX = 'vesper_sync_'
const CHUNK_SIZE = 6000
const MAX_CHUNKS = 14 // 14 * 6000 = 84 KB, safely under Chrome's 100 KB chrome.storage.sync quota.
const LAST_APPLIED_KEY = 'vesper_browser_sync_applied_at'

interface SyncMeta {
  v: 1
  chunks: number
  updatedAt: number
  links: number
}

interface StorageAreaLike {
  get?: (keys: string | string[]) => Promise<Record<string, unknown>>
  set?: (items: Record<string, unknown>) => Promise<void>
  remove?: (keys: string | string[]) => Promise<void>
}

interface BrowserGlobalLike {
  storage?: {
    sync?: StorageAreaLike
  }
}

function getSyncStorage(): StorageAreaLike | undefined {
  if (typeof window === 'undefined') return undefined
  if (window.location.protocol !== 'chrome-extension:' && window.location.protocol !== 'moz-extension:') {
    return undefined
  }
  const g = globalThis as { chrome?: BrowserGlobalLike; browser?: BrowserGlobalLike }
  const area = g.chrome?.storage?.sync ?? g.browser?.storage?.sync
  if (!area || typeof area.get !== 'function' || typeof area.set !== 'function') return undefined
  return area
}

export function hasBrowserProfileSync(): boolean {
  return getSyncStorage() !== undefined
}

export function splitSyncChunks(token: string): string[] | null {
  if (!token || token.length > CHUNK_SIZE * MAX_CHUNKS) return null
  const chunks: string[] = []
  for (let i = 0; i < token.length; i += CHUNK_SIZE) {
    chunks.push(token.slice(i, i + CHUNK_SIZE))
  }
  return chunks
}

function readLastAppliedAt(): number {
  try {
    const raw = localStorage.getItem(LAST_APPLIED_KEY)
    const parsed = raw ? Number(raw) : 0
    return Number.isFinite(parsed) ? parsed : 0
  } catch {
    return 0
  }
}

function writeLastAppliedAt(timestamp: number) {
  try {
    localStorage.setItem(LAST_APPLIED_KEY, String(timestamp))
  } catch {
    // Ignore storage write errors.
  }
}

export async function pushWorkspaceToBrowserSync(workspace: Workspace): Promise<{
  ok: boolean
  reason?: 'unsupported' | 'too-large' | 'error'
  bytes?: number
}> {
  const storage = getSyncStorage()
  if (!storage || typeof storage.set !== 'function') return { ok: false, reason: 'unsupported' }

  try {
    const token = await encodeSyncPayload(workspace.pages)
    const chunks = splitSyncChunks(token)
    if (!chunks) return { ok: false, reason: 'too-large', bytes: token.length }

    const updatedAt = Date.now()
    const links = workspace.pages.reduce(
      (total, page) => total + page.boards.reduce((count, board) => count + board.links.length, 0),
      0,
    )
    const meta: SyncMeta = { v: 1, chunks: chunks.length, updatedAt, links }
    const payload: Record<string, unknown> = { [META_KEY]: meta }
    for (let i = 0; i < chunks.length; i++) {
      payload[CHUNK_PREFIX + i] = chunks[i]
    }

    await storage.set(payload)
    writeLastAppliedAt(updatedAt)

    // Clean up any stale chunks from previously larger workspaces.
    if (typeof storage.remove === 'function') {
      const stale: string[] = []
      for (let i = chunks.length; i < MAX_CHUNKS; i++) stale.push(CHUNK_PREFIX + i)
      if (stale.length > 0) await storage.remove(stale).catch(() => undefined)
    }

    return { ok: true, bytes: token.length }
  } catch {
    return { ok: false, reason: 'error' }
  }
}

export async function pullWorkspaceFromBrowserSync(preferences: Preferences): Promise<{
  workspace: Workspace
  updatedAt: number
} | null> {
  const storage = getSyncStorage()
  if (!storage || typeof storage.get !== 'function') return null

  try {
    const metaResult = await storage.get([META_KEY])
    const rawMeta = metaResult?.[META_KEY] as Partial<SyncMeta> | undefined
    if (
      !rawMeta ||
      rawMeta.v !== 1 ||
      typeof rawMeta.chunks !== 'number' ||
      rawMeta.chunks < 1 ||
      rawMeta.chunks > MAX_CHUNKS ||
      typeof rawMeta.updatedAt !== 'number'
    ) {
      return null
    }

    if (rawMeta.updatedAt <= readLastAppliedAt()) return null

    const chunkKeys = Array.from({ length: rawMeta.chunks }, (_, i) => CHUNK_PREFIX + i)
    const chunkMap = await storage.get(chunkKeys)
    const parts: string[] = []
    for (const key of chunkKeys) {
      const part = chunkMap?.[key]
      if (typeof part !== 'string') return null
      parts.push(part)
    }

    const token = parts.join('')
    const workspace = await decodeSyncToken(token, preferences)
    writeLastAppliedAt(rawMeta.updatedAt)
    return { workspace, updatedAt: rawMeta.updatedAt }
  } catch {
    return null
  }
}

export async function clearBrowserSync(): Promise<void> {
  const storage = getSyncStorage()
  if (!storage || typeof storage.remove !== 'function') return
  try {
    const keys = [META_KEY, ...Array.from({ length: MAX_CHUNKS }, (_, i) => CHUNK_PREFIX + i)]
    await storage.remove(keys)
    localStorage.removeItem(LAST_APPLIED_KEY)
  } catch {
    // Ignore errors when clearing sync storage.
  }
}
