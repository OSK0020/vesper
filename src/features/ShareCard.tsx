import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { download } from '../ui/download'
import type { Page } from '../workspace/model'

const font = '"Inter Variable", sans-serif'
const width = 1200
const height = 630

async function loadImage(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

function drawTitle(ctx: CanvasRenderingContext2D, name: string) {
  const maxWidth = 760
  ctx.fillStyle = '#fff'
  ctx.font = `700 108px ${font}`
  const size = Math.min(108, Math.max(64, Math.floor((108 * maxWidth) / ctx.measureText(name).width)))
  ctx.font = `700 ${size}px ${font}`
  if (ctx.measureText(name).width <= maxWidth) {
    ctx.fillText(name, 78, 317 + size / 3)
    return
  }

  // Split long names on words when possible, keeping emoji and accented letters intact.
  const segmenter = new Intl.Segmenter()
  function fit(text: string, suffix = '') {
    let result = ''
    for (const { segment } of segmenter.segment(text)) {
      if (ctx.measureText(result + segment + suffix).width > maxWidth) break
      result += segment
    }
    return result.trimEnd() + suffix
  }
  let first = fit(name)
  const space = first.lastIndexOf(' ')
  if (space > first.length / 2 && name[first.length] !== ' ') first = first.slice(0, space)
  let second = name.slice(first.length).trimStart()
  if (ctx.measureText(second).width > maxWidth) second = fit(second, '…')
  ctx.fillText(first, 78, 302)
  ctx.fillText(second, 78, 378)
}

function drawCard(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  logo: HTMLImageElement,
  name: string,
  boards: number,
  links: number,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')

  const scaled = (image.naturalWidth * height) / image.naturalHeight
  ctx.drawImage(image, width - scaled + 90, 0, scaled, height)
  const shade = ctx.createLinearGradient(0, 0, width, 0)
  shade.addColorStop(0, '#101124f5')
  shade.addColorStop(0.5, '#101124ae')
  shade.addColorStop(0.8, '#10112400')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, width, height)

  ctx.drawImage(logo, 78, 71, 48, 48)
  ctx.fillStyle = '#f6f4ff'
  ctx.font = `650 39px ${font}`
  ctx.fillText('Vesper', 138, 109)
  drawTitle(ctx, name)

  ctx.fillStyle = '#e2defd'
  ctx.font = `500 34px ${font}`
  const boardCount = boards === 1 ? '1 board' : `${boards} boards`
  const linkCount = links === 1 ? '1 link' : `${links} links`
  ctx.fillText(`${boardCount}   ·   ${linkCount}`, 82, 550)
}

export function ShareCard({ page }: { page: Page }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed' | 'saving' | 'download-error'>(
    'loading',
  )
  const [attempt, setAttempt] = useState(0)
  const name = page.name
  const boards = page.boards.length
  const links = page.boards.reduce((sum, board) => sum + board.links.length, 0)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    Promise.all([
      loadImage('/dusk.webp'),
      loadImage('/favicon.svg'),
      document.fonts.load(`700 108px ${font}`, name + 'Vesper'),
    ])
      .then(([image, logo]) => {
        if (cancelled || !canvas.current) return
        drawCard(canvas.current, image, logo, name, boards, links)
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('failed')
      })
    return () => {
      cancelled = true
    }
  }, [name, boards, links, attempt])

  async function saveImage() {
    const card = canvas.current
    if (!card) return
    setStatus('saving')
    const slug = name
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .slice(0, 60)
      .replace(/^-|-$/g, '')
    try {
      const blob = await new Promise<Blob | null>(resolve => card.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('Empty PNG')
      download(blob, `vesper-${slug || 'page'}-card.png`)
      setStatus('ready')
    } catch {
      setStatus('download-error')
    }
  }

  return (
    <div className="grid gap-4">
      <div className="share-preview relative overflow-hidden rounded-xl">
        <canvas
          ref={canvas}
          width={width}
          height={height}
          role="img"
          aria-label={`${name} · ${boards} boards · ${links} links`}
          className="block w-full"
        />
        {status === 'loading' && (
          <div
            className="absolute inset-0 grid place-items-center place-content-center gap-3 text-sm"
            role="status"
          >
            <span className="loading text-primary" />
            Creating card…
          </div>
        )}
        {status === 'failed' && (
          <div className="absolute inset-0 grid place-content-center gap-3 text-center" role="alert">
            Couldn’t create this card.
            <button className="btn" onClick={() => setAttempt(value => value + 1)}>
              Try again
            </button>
          </div>
        )}
      </div>
      <p className="text-sm text-base-content/75">
        Only the page name and counts appear on the card. Link titles and URLs stay private.
      </p>
      {status === 'download-error' && <p role="alert">Couldn’t save the image. Please try again.</p>}
      <button
        className="btn btn-primary w-full"
        onClick={saveImage}
        disabled={status !== 'ready' && status !== 'download-error'}
      >
        {status === 'saving' ? (
          <>
            <span className="loading loading-xs" /> Preparing PNG…
          </>
        ) : (
          <>
            <Download size={16} /> Download PNG
          </>
        )}
      </button>
    </div>
  )
}
