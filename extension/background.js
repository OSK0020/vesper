const DEFAULT_WEB_URL = 'http://localhost:5173'
const MAX_ICON_LENGTH = 128 * 1024
const ICON_SIZE = 64

function isBundledNewTabBuild() {
  const manifest = chrome.runtime.getManifest()
  return Boolean(manifest.chrome_url_overrides?.newtab)
}

async function resolveVesperBaseUrl() {
  const { vesperUrl } = await chrome.storage.sync.get({ vesperUrl: '' })
  const custom = typeof vesperUrl === 'string' ? vesperUrl.trim().replace(/\/+$/, '') : ''
  if (custom && /^https?:\/\//i.test(custom)) return custom
  if (isBundledNewTabBuild()) return chrome.runtime.getURL('index.html')
  return DEFAULT_WEB_URL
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

// Read the site icon from Chrome's local favicon cache (no extra network request to the site)
// and re-encode it into a compact 64x64 PNG data URL for Vesper's offline workspace.
async function captureLocalFavicon(pageUrl, fallbackFaviconUrl) {
  try {
    const faviconEndpoint = new URL(chrome.runtime.getURL('/_favicon/'))
    faviconEndpoint.searchParams.set('pageUrl', pageUrl)
    faviconEndpoint.searchParams.set('size', String(ICON_SIZE))
    const response = await fetch(faviconEndpoint.href)
    if (!response.ok) throw new Error('Favicon cache miss')
    const blob = await response.blob()
    if (!blob.size) throw new Error('Empty favicon')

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

async function openInVesper({ url, title, favIconUrl, openerTab }) {
  if (!url || !/^https?:\/\//i.test(url)) return
  const [baseUrl, icon] = await Promise.all([
    resolveVesperBaseUrl(),
    captureLocalFavicon(url, favIconUrl),
  ])

  const params = new URLSearchParams({ url })
  if (title?.trim()) params.set('title', title.trim())
  if (icon) params.set('icon', icon)

  const targetUrl = `${baseUrl}#add=${params.toString()}`
  const createOptions = { url: targetUrl }
  if (typeof openerTab?.index === 'number') createOptions.index = openerTab.index + 1
  if (typeof openerTab?.windowId === 'number') createOptions.windowId = openerTab.windowId
  await chrome.tabs.create(createOptions)
}

async function saveActiveTab(tab) {
  const activeTab = tab ?? (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]
  if (!activeTab?.url) return
  await openInVesper({
    url: activeTab.url,
    title: activeTab.title,
    favIconUrl: activeTab.favIconUrl,
    openerTab: activeTab,
  })
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'vesper-save-page',
      title: 'Save page to Vesper',
      contexts: ['page'],
    })
    chrome.contextMenus.create({
      id: 'vesper-save-link',
      title: 'Save link to Vesper',
      contexts: ['link'],
    })
  })
})

chrome.action.onClicked.addListener(tab => {
  void saveActiveTab(tab)
})

chrome.commands.onCommand.addListener(command => {
  if (command === 'save-to-vesper') void saveActiveTab()
})

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'vesper-save-link' && info.linkUrl) {
    void openInVesper({
      url: info.linkUrl,
      title: info.selectionText || undefined,
      openerTab: tab,
    })
  } else if (info.menuItemId === 'vesper-save-page') {
    void saveActiveTab(tab)
  }
})
