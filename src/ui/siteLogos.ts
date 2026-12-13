// Include the entire catalog so the host never sees which logos a workspace uses.
const files = import.meta.glob<string>('../assets/brands/*.{svg,png}', {
  query: '?inline',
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
  ['deepmind.google', 'gemini.google.com'],
  ['cloud.google.com', 'google.com'],
  ['firebase.google.com', 'google.com'],
  ['colab.research.google.com', 'google.com'],
  ['gmail.com', 'mail.google.com'],
  ['youtu.be', 'youtube.com'],
  ['spotify.com', 'open.spotify.com'],
  ['twitter.com', 'x.com'],
  ['x.ai', 'grok.com'],
  ['notion.com', 'notion.so'],
  ['chat.openai.com', 'chatgpt.com'],
  ['openai.com', 'chatgpt.com'],
  ['anthropic.com', 'claude.ai'],
  ['figma.site', 'figma.com'],
  ['vercel.app', 'vercel.com'],
  ['github.io', 'github.com'],
  ['luma.ai', 'lumalabs.ai'],
  ['suno.ai', 'suno.com'],
  ['v0.app', 'v0.dev'],
  ['discord.gg', 'discord.com'],
  ['wa.me', 'whatsapp.com'],
  ['t.me', 'telegram.org'],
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
const darkMarks = new Set(
  ['vibeui.dev', 'radix-ui.com', 'nextui.org', 'lumalabs.ai'].map(host => brands.get(host)),
)

export function logoClass(src: string) {
  if (darkMarks.has(src)) return 'site-icon invert'
  if (src === brands.get('lucide.dev')) return 'site-icon bg-white p-0.5'
  return 'site-icon'
}
