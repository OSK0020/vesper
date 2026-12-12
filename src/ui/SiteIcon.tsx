import { memo, useEffect, useState, type CSSProperties } from 'react'
import { domain, isEmbeddedLogo, type Preferences } from '../workspace/model'
import { localLogo, logoClass, lookupUrls } from './siteLogos'

interface Props {
  url: string
  icon: string | undefined
  preferences: Pick<Preferences, 'remoteIcons' | 'privacy'> | undefined
}

export const SiteIcon = memo(function SiteIcon({ url, icon, preferences }: Props) {
  const host = domain(url)
  const [failed, setFailed] = useState<string[]>([])
  const online = preferences?.remoteIcons && !preferences.privacy
  const custom = isEmbeddedLogo(icon) && !failed.includes(icon) ? icon : undefined
  const local = custom ? undefined : localLogo(host, url)
  const image =
    custom ??
    (local && !failed.includes(local) ? local : undefined) ??
    (online ? lookupUrls(host).find(src => !failed.includes(src)) : undefined)

  useEffect(() => {
    if (!failed.length) return
    const retry = () => setFailed([])
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [failed.length])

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
