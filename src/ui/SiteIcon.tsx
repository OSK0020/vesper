import { memo, useState, type CSSProperties } from 'react'
import { domain, isEmbeddedLogo } from '../workspace/model'
import { localLogo, logoClass } from './siteLogos'

interface Props {
  url: string
  icon: string | undefined
}

export const SiteIcon = memo(function SiteIcon({ url, icon }: Props) {
  const host = domain(url)
  const [failed, setFailed] = useState<string[]>([])
  const custom = isEmbeddedLogo(icon) && !failed.includes(icon) ? icon : undefined
  const local = custom ? undefined : localLogo(host, url)
  const image = custom ?? (local && !failed.includes(local) ? local : undefined)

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
