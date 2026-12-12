import { memo, useState, type CSSProperties } from 'react'
import { domain, isEmbeddedLogo, type Preferences } from '../workspace/model'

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
])

function localLogo(host: string, url: string) {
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

interface Props {
  url: string
  icon: string | undefined
  preferences: Pick<Preferences, 'remoteIcons' | 'privacy'> | undefined
}

export const SiteIcon = memo(function SiteIcon({ url, icon, preferences }: Props) {
  const host = domain(url)
  const [failed, setFailed] = useState<string[]>([])
  const online = preferences?.remoteIcons && !preferences.privacy
  const image = [
    isEmbeddedLogo(icon) && icon,
    localLogo(host, url),
    online &&
      /\.[a-z][a-z0-9-]+$/.test(host) &&
      !/\.(localhost|local|internal|invalid|test)$/.test(host) &&
      'https://www.google.com/s2/favicons?sz=64&domain=' + encodeURIComponent(host),
  ].find((src): src is string => !!src && !failed.includes(src))

  if (!image) {
    const hue = Array.from(host).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 360, 0)
    const style: CSSProperties & { '--site-hue': number } = { '--site-hue': hue }
    return (
      <span aria-hidden className="site-icon initial" style={style}>
        {host[0]?.toUpperCase()}
      </span>
    )
  }

  return (
    <img
      key={image}
      src={image}
      alt=""
      className="site-icon"
      referrerPolicy="no-referrer"
      onError={() => setFailed(previous => [...previous, image])}
      loading="lazy"
      draggable={false}
    />
  )
})
