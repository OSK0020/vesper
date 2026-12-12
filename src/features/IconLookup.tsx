import { useMemo } from 'react'
import { localLogo } from '../ui/siteLogos'
import { domain, isEmbeddedLogo, type Page } from '../workspace/model'

export function IconLookup({ page }: { page: Page }) {
  const missing = useMemo(() => {
    const sites = new Set<string>()
    for (const board of page.boards) {
      for (const link of board.links) {
        if (isEmbeddedLogo(link.icon)) continue
        const host = domain(link.url)
        if (!localLogo(host, link.url)) sites.add(host)
      }
    }
    return sites.size
  }, [page])

  return (
    <p className="text-caption text-muted">
      Vesper matches logos on your device.{' '}
      {missing > 0 && (
        <>
          {missing === 1 ? 'One site uses an initial.' : missing + ' sites use initials.'} Edit a link and
          select <strong>Choose logo</strong> to add an image.
        </>
      )}
    </p>
  )
}
