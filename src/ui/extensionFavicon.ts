const FAVICON_SIZE = 64
const MISS_PROBE_URL = 'https://0.invalid/'
const MAX_CACHE_ENTRIES = 2000

const resolvedCache = new Map<string, string | null>()
const pendingRequests = new Map<string, Promise<string | null>>()
const missListeners = new Set<() => void>()

function setCache(key: string, value: string | null) {
  if (resolvedCache.size >= MAX_CACHE_ENTRIES) resolvedCache.clear()
  resolvedCache.set(key, value)
}

let defaultGlobeBytesPromise: Promise<Uint8Array | null> | null = null
let focusHookInstalled = false

function getChromeRuntimeUrl(path: string): string | undefined {
  if (typeof window === 'undefined' || window.location.protocol !== 'chrome-extension:') return undefined
  const runtime = (globalThis as { chrome?: { runtime?: { getURL?: (p: string) => string } } }).chrome
    ?.runtime
  if (!runtime || typeof runtime.getURL !== 'function') return undefined
  return runtime.getURL(path)
}

export function isExtensionContext(): boolean {
  return getChromeRuntimeUrl('/_favicon/') !== undefined
}

export function buildFaviconEndpoint(pageUrl: string, size = FAVICON_SIZE): string | undefined {
  return getChromeRuntimeUrl(`/_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=${size}`)
}

export function faviconCandidates(rawUrl: string): string[] {
  const candidates: string[] = []
  const add = (value: string) => {
    if (value && !candidates.includes(value)) candidates.push(value)
  }

  add(rawUrl)
  try {
    const parsed = new URL(rawUrl)
    const protocols = parsed.protocol === 'http:' ? ['https:', 'http:'] : [parsed.protocol]
    const host = parsed.hostname
    const toggledHost = host.startsWith('www.') ? host.slice(4) : host.includes('.') ? `www.${host}` : ''
    const hosts = toggledHost ? [host, toggledHost] : [host]

    for (const protocol of protocols) {
      for (const h of hosts) {
        const origin = `${protocol}//${h}${parsed.port ? `:${parsed.port}` : ''}`
        add(`${origin}/`)
        if (parsed.pathname && parsed.pathname !== '/') {
          add(`${origin}${parsed.pathname}${parsed.search}`)
        }
      }
    }
  } catch {
    // Keep only rawUrl if URL parsing fails.
  }

  return candidates
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false
  for (let i = 0; i < a.byteLength; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

async function fetchBytes(endpoint: string): Promise<Uint8Array | null> {
  try {
    const response = await fetch(endpoint)
    if (!response.ok) return null
    const buffer = await response.arrayBuffer()
    return buffer.byteLength > 0 ? new Uint8Array(buffer) : null
  } catch {
    return null
  }
}

function getDefaultGlobeBytes(): Promise<Uint8Array | null> {
  if (!defaultGlobeBytesPromise) {
    const endpoint = buildFaviconEndpoint(MISS_PROBE_URL)
    defaultGlobeBytesPromise = endpoint ? fetchBytes(endpoint) : Promise.resolve(null)
  }
  return defaultGlobeBytesPromise
}

function installFocusRefresh() {
  if (focusHookInstalled || typeof window === 'undefined' || typeof document === 'undefined') return
  focusHookInstalled = true

  const refreshMisses = () => {
    if (document.visibilityState === 'hidden') return
    let cleared = false
    for (const [key, value] of resolvedCache) {
      if (value === null) {
        resolvedCache.delete(key)
        cleared = true
      }
    }
    if (cleared) {
      for (const listener of missListeners) listener()
    }
  }

  document.addEventListener('visibilitychange', refreshMisses)
  window.addEventListener('focus', refreshMisses)
}

export function subscribeFaviconRefresh(listener: () => void): () => void {
  installFocusRefresh()
  missListeners.add(listener)
  return () => {
    missListeners.delete(listener)
  }
}

export function getCachedExtensionFavicon(url: string): string | null | undefined {
  return resolvedCache.get(url)
}

export async function fetchRealFaviconBytes(url: string): Promise<Uint8Array | null> {
  if (!isExtensionContext()) return null
  const defaultGlobe = await getDefaultGlobeBytes()
  for (const candidate of faviconCandidates(url)) {
    const endpoint = buildFaviconEndpoint(candidate)
    if (!endpoint) continue
    const bytes = await fetchBytes(endpoint)
    if (!bytes) continue
    if (defaultGlobe && sameBytes(bytes, defaultGlobe)) continue
    return bytes
  }
  return null
}

export async function resolveExtensionFavicon(url: string): Promise<string | null> {
  if (!isExtensionContext()) return null
  if (resolvedCache.has(url)) return resolvedCache.get(url) ?? null

  const inflight = pendingRequests.get(url)
  if (inflight) return inflight

  const task = (async () => {
    const defaultGlobe = await getDefaultGlobeBytes()
    for (const candidate of faviconCandidates(url)) {
      const endpoint = buildFaviconEndpoint(candidate)
      if (!endpoint) continue
      const bytes = await fetchBytes(endpoint)
      if (!bytes) continue
      if (defaultGlobe && sameBytes(bytes, defaultGlobe)) continue
      setCache(url, endpoint)
      return endpoint
    }
    setCache(url, null)
    return null
  })().finally(() => {
    pendingRequests.delete(url)
  })

  pendingRequests.set(url, task)
  return task
}
