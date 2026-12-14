import { memo, useState, type CSSProperties } from 'react'
import { domain, isEmbeddedLogo } from '../workspace/model'
import { localLogo, logoClass } from './siteLogos'

interface Props {
  url: string
  icon: string | undefined
}

function extensionFavicon(url: string): string | undefined {
  if (typeof window === 'undefined' || window.location.protocol !== 'chrome-extension:') return undefined
  const getURL = (globalThis as { chrome?: { runtime?: { getURL?: (p: string) => string } } }).chrome?.runtime
    ?.getURL
  if (typeof getURL !== 'function') return undefined
  return getURL('/_favicon/?pageUrl=' + encodeURIComponent(url) + '&size=64')
}

export const SiteIcon = memo(function SiteIcon({ url, icon }: Props) {
  const host = domain(url)
  const [failed, setFailed] = useState<string[]>([])
  const custom = isEmbeddedLogo(icon) && !failed.includes(icon) ? icon : undefined
  const local = custom ? undefined : localLogo(host, url)
  const ext = custom || local ? undefined : extensionFavicon(url)
  const candidate = custom ?? local ?? ext
  const image = candidate && !failed.includes(candidate) ? candidate : undefined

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
      className={logoClass(image)}
      referrerPolicy="no-referrer"
      onError={() => setFailed(previous => [...previous, image])}
      loading="lazy"
      draggable={false}
    />
  )
})
