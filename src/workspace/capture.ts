import { isEmbeddedLogo, normalizeUrl } from './model.ts'

export interface LinkDraft {
  url: string
  title?: string
  description?: string
  icon?: string
}

function cleanText(value: string | null, maxLength: number): string | undefined {
  if (!value) return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed
}

function readParams(params: URLSearchParams): LinkDraft | null {
  const rawUrl = params.get('add') ?? params.get('url')
  if (!rawUrl) return null
  const url = normalizeUrl(rawUrl)
  if (!url) return null

  const draft: LinkDraft = { url }
  const title = cleanText(params.get('title'), 200)
  if (title) draft.title = title
  const description = cleanText(params.get('note') ?? params.get('description') ?? params.get('text'), 1000)
  if (description) draft.description = description
  const icon = params.get('icon')?.trim()
  if (isEmbeddedLogo(icon)) draft.icon = icon
  return draft
}

// Prefer hash fragments (#add=...) so captured URLs never reach server logs,
// while also accepting query parameters (?add=... or Web Share Target ?url=...).
export function parseCaptureUrl(search: string, hash: string): LinkDraft | null {
  if (hash.startsWith('#add=')) {
    const payload = hash.slice('#add='.length)
    const params = payload.includes('=')
      ? new URLSearchParams(payload)
      : new URLSearchParams({ url: payload })
    const draft = readParams(params)
    if (draft) return draft
  }
  if (search.length > 1) {
    return readParams(new URLSearchParams(search))
  }
  return null
}

// Require an explicit http(s) scheme on global paste so normal text never opens the editor.
export function parsePastedUrl(text: string): LinkDraft | null {
  const trimmed = text.trim()
  if (!/^https?:\/\/\S+$/i.test(trimmed)) return null
  const url = normalizeUrl(trimmed)
  return url ? { url } : null
}

export function buildBookmarklet(origin: string): string {
  const base = origin.replace(/\/+$/, '')
  return (
    'javascript:(()=>{const p=new URLSearchParams({url:location.href,title:document.title});' +
    `window.open(${JSON.stringify(base + '/#add=')}+p.toString(),'_blank','noopener')})()`
  )
}
