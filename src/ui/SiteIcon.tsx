import { memo, useEffect, useState, type CSSProperties } from 'react'
import { domain, isEmbeddedLogo } from '../workspace/model'
import {
  getCachedExtensionFavicon,
  isExtensionContext,
  resolveExtensionFavicon,
  subscribeFaviconRefresh,
} from './extensionFavicon'
import { onlineFaviconUrls, useOnlineFavicons } from './onlineFavicon'
import { localLogo, logoClass } from './siteLogos'

interface Props {
  url: string
  icon: string | undefined
}

export const SiteIcon = memo(function SiteIcon({ url, icon }: Props) {
  const host = domain(url)
  const onlineEnabled = useOnlineFavicons()
  const [failed, setFailed] = useState<string[]>([])
  const custom = isEmbeddedLogo(icon) && !failed.includes(icon) ? icon : undefined
  const local = custom ? undefined : localLogo(host, url)
  const needsExt = !custom && !local && isExtensionContext()

  const [extState, setExtState] = useState<{ url: string; src: string | null; done: boolean }>(() => {
    const cached = needsExt ? getCachedExtensionFavicon(url) : undefined
    return {
      url,
      src: cached ?? null,
      done: !needsExt || cached !== undefined,
    }
  })
  const [refreshTick, setRefreshTick] = useState(0)

  const extReady = !needsExt || (extState.url === url && extState.done)
  const extSrc = needsExt && extState.url === url ? extState.src : null

  useEffect(() => {
    if (!needsExt) return
    let active = true
    void resolveExtensionFavicon(url).then(resolved => {
      if (active) setExtState({ url, src: resolved, done: true })
    })
    return () => {
      active = false
    }
  }, [needsExt, url, refreshTick])

  useEffect(() => {
    if (!needsExt || extSrc) return
    return subscribeFaviconRefresh(() => {
      setRefreshTick(tick => tick + 1)
    })
  }, [needsExt, extSrc])

  const onlineCandidate =
    !custom && !local && !extSrc && extReady && onlineEnabled
      ? onlineFaviconUrls(host).find(candidate => !failed.includes(candidate))
      : undefined

  const candidate = custom ?? local ?? extSrc ?? onlineCandidate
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
