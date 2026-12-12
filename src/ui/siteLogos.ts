import { domain, isEmbeddedLogo, type Page } from '../workspace/model'

const files = import.meta.glob<string>('../assets/brands/*.{svg,png}', {
  eager: true,
  import: 'default',
})
const brands = new Map(
  Object.entries(files).map(([path, src]) => [
    path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.')),
    src,
  ]),
)

const aliases = new Map([
  ['translate.google.co.il', 'translate.google.com'],
  ['google.co.il', 'google.com'],
  ['gmail.com', 'mail.google.com'],
  ['youtu.be', 'youtube.com'],
  ['spotify.com', 'open.spotify.com'],
  ['twitter.com', 'x.com'],
  ['notion.com', 'notion.so'],
  ['chat.openai.com', 'chatgpt.com'],
  ['vengeanceui.com', 'vengenceui.com'],
])

export function localLogo(host: string, url: string) {
  if (host === 'docs.google.com') {
    const product = new URL(url).pathname.split('/')[1]
    if (product === 'spreadsheets') return brands.get('sheets.google.com')
    if (product === 'presentation') return brands.get('slides.google.com')
  }

  // Match complete labels only. Subdomains inherit the closest known service.
  let candidate = host
  while (candidate.includes('.')) {
    const match = brands.get(aliases.get(candidate) ?? candidate)
    if (match) return match
    candidate = candidate.slice(candidate.indexOf('.') + 1)
  }
  return undefined
}

// Adjust only the bundled artwork. A custom upload for the same site keeps its own colors.
const darkMarks = new Set(['vibeui.dev', 'radix-ui.com', 'nextui.org'].map(host => brands.get(host)))

export function logoClass(src: string) {
  if (darkMarks.has(src)) return 'site-icon invert'
  if (src === brands.get('lucide.dev')) return 'site-icon bg-white p-0.5'
  return 'site-icon'
}

// Keep IPs, single-label names and common private and reserved suffixes local.
function canLookUp(host: string) {
  return (
    /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/.test(host) &&
    !/\.(localhost|local|internal|invalid|test|example|lan|onion|home|arpa|corp)$/.test(host)
  )
}

export function lookupUrls(host: string): string[] {
  if (!canLookUp(host)) return []
  const name = encodeURIComponent(host)
  return [
    'https://www.google.com/s2/favicons?domain=' + name + '&sz=128',
    'https://icons.duckduckgo.com/ip3/' + name + '.ico',
  ]
}

export function missingLogoCount(pages: readonly Page[]) {
  const missing = new Set<string>()
  for (const page of pages) {
    for (const board of page.boards) {
      for (const link of board.links) {
        if (isEmbeddedLogo(link.icon)) continue
        const host = domain(link.url)
        if (!missing.has(host) && !localLogo(host, link.url) && canLookUp(host)) missing.add(host)
      }
    }
  }
  return missing.size
}
