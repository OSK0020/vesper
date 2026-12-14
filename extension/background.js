const DEFAULT_WEB_URL = 'http://localhost:5173'
const MAX_ICON_LENGTH = 128 * 1024
const ICON_SIZE = 64
const BADGE_OPEN_TEXT = '●'
const BADGE_OPEN_COLOR = '#67dfbe'
const BADGE_OPEN_TEXT_COLOR = '#091a16'
const TITLE_OPEN = 'Vesper is open · Save tab (Alt+Shift+V)'
const TITLE_CLOSED = 'Open Vesper / Save tab (Alt+Shift+V)'

async function isBundledBuild() {
  try {
    const response = await fetch(chrome.runtime.getURL('index.html'))
    return response.ok
  } catch {
    return false
  }
}

async function getSettings() {
  const stored = await chrome.storage.sync.get({
    vesperUrl: '',
    autoOpenOnStartup: true,
    pinVesperTab: true,
  })
  return {
    vesperUrl: typeof stored.vesperUrl === 'string' ? stored.vesperUrl.trim().replace(/\/+$/, '') : '',
    autoOpenOnStartup: stored.autoOpenOnStartup !== false,
    pinVesperTab: stored.pinVesperTab !== false,
  }
}

async function resolveVesperBaseUrl(settingsOverride) {
  const settings = settingsOverride ?? (await getSettings())
  if (settings.vesperUrl && /^https?:\/\//i.test(settings.vesperUrl)) return settings.vesperUrl
  if (await isBundledBuild()) return chrome.runtime.getURL('index.html')
  return DEFAULT_WEB_URL
}

function isVesperTabUrl(tabUrl, baseUrl) {
  if (typeof tabUrl !== 'string' || !tabUrl) return false
  if (tabUrl === baseUrl) return true
  if (!tabUrl.startsWith(baseUrl)) return false
  const nextChar = tabUrl.charAt(baseUrl.length)
  return nextChar === '' || nextChar === '/' || nextChar === '#' || nextChar === '?'
}

async function findVesperTabs(baseUrlOverride) {
  const baseUrl = baseUrlOverride ?? (await resolveVesperBaseUrl())
  const tabs = await chrome.tabs.query({})
  return tabs.filter(tab => isVesperTabUrl(tab.url || tab.pendingUrl || '', baseUrl))
}

async function syncOpenBadge(excludeTabId) {
  try {
    const vesperTabs = (await findVesperTabs()).filter(tab => tab.id !== excludeTabId)
    if (vesperTabs.length > 0) {
      await chrome.action.setBadgeBackgroundColor({ color: BADGE_OPEN_COLOR })
      if (chrome.action.setBadgeTextColor) {
        await chrome.action.setBadgeTextColor({ color: BADGE_OPEN_TEXT_COLOR })
      }
      await chrome.action.setBadgeText({ text: BADGE_OPEN_TEXT })
      await chrome.action.setTitle({ title: TITLE_OPEN })
    } else {
      await chrome.action.setBadgeText({ text: '' })
      await chrome.action.setTitle({ title: TITLE_CLOSED })
    }
  } catch {
    // Ignore transient errors while the browser is starting up or shutting down.
  }
}

function bytesToBase64(bytes) {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function isSupportedDataIcon(value) {
  return (
    typeof value === 'string' &&
    value.length <= MAX_ICON_LENGTH &&
    /^data:image\/(png|jpeg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[a-z0-9+/]+=*$/i.test(value)
  )
}

let defaultGlobeBytesPromise = null

function sameBytes(a, b) {
  if (!a || !b || a.byteLength !== b.byteLength) return false
  for (let i = 0; i < a.byteLength; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

function faviconCandidates(rawUrl) {
  const candidates = []
  const add = value => {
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
    // Keep only rawUrl.
  }
  return candidates
}

async function fetchFaviconBytes(pageUrl) {
  try {
    const faviconEndpoint = new URL(chrome.runtime.getURL('/_favicon/'))
    faviconEndpoint.searchParams.set('pageUrl', pageUrl)
    faviconEndpoint.searchParams.set('size', String(ICON_SIZE))
    const response = await fetch(faviconEndpoint.href)
    if (!response.ok) return null
    const buffer = await response.arrayBuffer()
    return buffer.byteLength > 0 ? new Uint8Array(buffer) : null
  } catch {
    return null
  }
}

function getDefaultGlobeBytes() {
  if (!defaultGlobeBytesPromise) {
    defaultGlobeBytesPromise = fetchFaviconBytes('https://0.invalid/')
  }
  return defaultGlobeBytesPromise
}

// Read the site icon from Chrome's local favicon cache (no extra network request to the site)
// and re-encode it into a compact 64x64 PNG data URL for Vesper's offline workspace.
async function captureLocalFavicon(pageUrl, fallbackFaviconUrl) {
  try {
    const defaultGlobe = await getDefaultGlobeBytes()
    let matchedBytes = null
    for (const candidate of faviconCandidates(pageUrl)) {
      const bytes = await fetchFaviconBytes(candidate)
      if (!bytes) continue
      if (defaultGlobe && sameBytes(bytes, defaultGlobe)) continue
      matchedBytes = bytes
      break
    }
    if (!matchedBytes) throw new Error('Favicon cache miss')

    const blob = new Blob([matchedBytes], { type: 'image/png' })
    const bitmap = await createImageBitmap(blob)
    try {
      const scale = Math.min(1, ICON_SIZE / Math.max(bitmap.width, bitmap.height))
      const width = Math.max(1, Math.round(bitmap.width * scale))
      const height = Math.max(1, Math.round(bitmap.height * scale))
      const canvas = new OffscreenCanvas(width, height)
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('OffscreenCanvas unavailable')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(bitmap, 0, 0, width, height)
      const pngBlob = await canvas.convertToBlob({ type: 'image/png' })
      const dataUrl = 'data:image/png;base64,' + bytesToBase64(new Uint8Array(await pngBlob.arrayBuffer()))
      if (isSupportedDataIcon(dataUrl)) return dataUrl
    } finally {
      bitmap.close()
    }
  } catch {
    if (isSupportedDataIcon(fallbackFaviconUrl)) return fallbackFaviconUrl
  }
  return undefined
}

async function focusOrOpenVesper(settingsOverride, baseUrlOverride) {
  try {
    const settings = settingsOverride ?? (await getSettings())
    const baseUrl = baseUrlOverride ?? (await resolveVesperBaseUrl(settings))
    const existingTabs = await findVesperTabs(baseUrl)
    const existing = existingTabs.find(tab => tab.pinned) ?? existingTabs[0]

    if (existing && typeof existing.id === 'number') {
      await chrome.tabs.update(existing.id, { active: true })
      if (typeof existing.windowId === 'number') {
        await chrome.windows.update(existing.windowId, { focused: true })
      }
    } else {
      await chrome.tabs.create({
        url: baseUrl,
        pinned: settings.pinVesperTab,
        active: true,
      })
    }
  } catch {
    // Ignore errors when no normal browser window is available.
  } finally {
    await syncOpenBadge()
  }
}

async function openInVesper({ url, title, favIconUrl }) {
  try {
    const settings = await getSettings()
    const baseUrl = await resolveVesperBaseUrl(settings)
    if (!url || !/^https?:\/\//i.test(url) || isVesperTabUrl(url, baseUrl)) {
      await focusOrOpenVesper(settings, baseUrl)
      return
    }

    const icon = await captureLocalFavicon(url, favIconUrl)
    const params = new URLSearchParams({ url })
    if (title?.trim()) params.set('title', title.trim())
    if (icon) params.set('icon', icon)
    const hash = `add=${params.toString()}`

    const existingTabs = await findVesperTabs(baseUrl)
    const existing = existingTabs.find(tab => tab.pinned) ?? existingTabs[0]

    if (existing && typeof existing.id === 'number') {
      const target = new URL(existing.url || existing.pendingUrl || baseUrl)
      target.hash = hash
      await chrome.tabs.update(existing.id, { url: target.href, active: true })
      if (typeof existing.windowId === 'number') {
        await chrome.windows.update(existing.windowId, { focused: true })
      }
    } else {
      const target = new URL(baseUrl)
      target.hash = hash
      await chrome.tabs.create({
        url: target.href,
        pinned: settings.pinVesperTab,
        active: true,
      })
    }
  } catch {
    // Ignore errors when tab/window state changes mid-action.
  } finally {
    await syncOpenBadge()
  }
}

async function saveActiveTab(tab) {
  try {
    const activeTab = tab ?? (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]
    if (!activeTab?.url || !/^https?:\/\//i.test(activeTab.url)) {
      await focusOrOpenVesper()
      return
    }
    await openInVesper({
      url: activeTab.url,
      title: activeTab.title,
      favIconUrl: activeTab.favIconUrl,
    })
  } catch {
    await focusOrOpenVesper()
  }
}

async function registerContextMenus() {
  try {
    await chrome.contextMenus.removeAll()
    const ignoreError = () => {
      void chrome.runtime.lastError
    }
    chrome.contextMenus.create(
      {
        id: 'vesper-save-page',
        title: 'Save page to Vesper',
        contexts: ['page'],
      },
      ignoreError,
    )
    chrome.contextMenus.create(
      {
        id: 'vesper-save-link',
        title: 'Save link to Vesper',
        contexts: ['link'],
      },
      ignoreError,
    )
  } catch {
    // Context menus may already exist during rapid reloads.
  }
}

async function ensureVesperAutoOpen() {
  try {
    const settings = await getSettings()
    if (!settings.autoOpenOnStartup) {
      await syncOpenBadge()
      return
    }
    const baseUrl = await resolveVesperBaseUrl(settings)
    const existingTabs = await findVesperTabs(baseUrl)
    if (existingTabs.length === 0) {
      await chrome.tabs.create({
        url: baseUrl,
        pinned: settings.pinVesperTab,
        active: true,
      })
    }
  } catch {
    // Ignore if no browser window is ready yet.
  } finally {
    await syncOpenBadge()
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void (async () => {
    await registerContextMenus()
    await ensureVesperAutoOpen()
  })()
})

chrome.runtime.onStartup.addListener(() => {
  void ensureVesperAutoOpen()
})

chrome.tabs.onCreated.addListener(() => {
  void syncOpenBadge()
})

chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
  if (changeInfo.url || changeInfo.status === 'complete') {
    void syncOpenBadge()
  }
})

chrome.tabs.onRemoved.addListener(tabId => {
  void syncOpenBadge(tabId)
})

chrome.tabs.onReplaced.addListener(() => {
  void syncOpenBadge()
})

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'sync' && changes.vesperUrl) {
    void syncOpenBadge()
  }
})

chrome.action.onClicked.addListener(tab => {
  void saveActiveTab(tab)
})

chrome.commands.onCommand.addListener(command => {
  if (command === 'save-to-vesper') void saveActiveTab()
})

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'vesper-save-link' && info.linkUrl && /^https?:\/\//i.test(info.linkUrl)) {
    void openInVesper({
      url: info.linkUrl,
      title: info.selectionText || undefined,
    })
  } else if (info.menuItemId === 'vesper-save-page') {
    void saveActiveTab(tab)
  }
})
