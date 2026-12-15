export interface Bookmark {
  id: string
  title: string
  url: string
  description?: string
  icon?: string
  category?: string
  createdAt?: string
  updatedAt?: string
}

export interface Board {
  id: string
  name: string
  icon: string
  color: string
  column: number
  links: Bookmark[]
}

export interface Page {
  id: string
  name: string
  icon: string
  boards: Board[]
}

export interface Preferences {
  glassMode: 'crystal' | 'frosted' | 'solid'
  brightnessMode: 'dim' | 'normal' | 'luminous'
  view: 'grid' | 'list'
  wallpaper: string
  blur: number
  opacity: number
  clock: '12h' | '24h' | 'hidden'
  privacy: boolean
  // Required by the v3 backup format. Saved preferences never enable network lookups.
  remoteIcons: false
  onlineFavicons: boolean
  superDark: boolean
  density: 'comfortable' | 'compact' | 'ultra' | 'custom'
  customRowPadding: number
  customCardPadding: number
  customFontScale: number
  customRadius: number
  customAccent: string
  highContrast: boolean
  customContrast: number
  customBorderOpacity: number
  monoFont: boolean
  showDomains: boolean
  showCounts: boolean
  showGreeting: boolean
  greetingName: string
  confirmClose: 'extension' | 'always' | 'off'
  mobileSinglePage: boolean
  mobilePageId: string
  backupIntervalDays: number
  lastBackupAt: string
  chromeSyncIntervalDays: number
  lastChromeSyncAt: string
  browserProfileSync: boolean
  language: 'auto' | 'en' | 'he' | 'es' | 'zh' | 'pt'
}

export interface Workspace {
  pages: Page[]
  activePageId: string
  preferences: Preferences
}

export const defaultPreferences: Preferences = {
  glassMode: 'crystal',
  brightnessMode: 'normal',
  view: 'grid',
  wallpaper: 'dusk',
  blur: 0,
  opacity: 100,
  clock: '24h',
  privacy: false,
  remoteIcons: false,
  onlineFavicons: true,
  superDark: false,
  density: 'comfortable',
  customRowPadding: 6,
  customCardPadding: 14,
  customFontScale: 100,
  customRadius: 22,
  customAccent: '',
  highContrast: false,
  customContrast: 100,
  customBorderOpacity: 18,
  monoFont: false,
  showDomains: true,
  showCounts: true,
  showGreeting: true,
  greetingName: '',
  confirmClose: 'extension',
  mobileSinglePage: true,
  mobilePageId: '',
  backupIntervalDays: 0,
  lastBackupAt: '',
  chromeSyncIntervalDays: 7,
  lastChromeSyncAt: '',
  browserProfileSync: true,
  language: 'en',
}

export const accents: readonly [string, ...string[]] = [
  '#b09aff',
  '#ff9dbe',
  '#81bafa',
  '#67dfbe',
  '#ffb681',
  '#ff808c',
  '#f5d777',
  '#86e1ee',
]

export function accentAt(index: number): string {
  return accents[index % accents.length] ?? accents[0]
}

export function isBoardColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
}

export function isColumn(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 3
}

export function uid(): string {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)
}

export function normalizeUrl(value: string): string | null {
  const text = value.trim()
  if (!text || /[\p{Cc}\\]/u.test(text)) return null
  const hasScheme =
    /^[a-z][a-z\d+.-]*:/i.test(text) && !/^(?:localhost|[\w-]+(?:\.[\w-]+)+):\d+(?:[/?#]|$)/i.test(text)
  if (hasScheme && !/^https?:\/\//i.test(text)) return null
  try {
    const target = new URL(hasScheme ? text : 'https://' + text)
    if (target.username || target.password || !target.hostname) return null
    return target.href
  } catch {
    return null
  }
}

// Render-time guard: only http(s) URLs without credentials may become links.
export function safeHttpUrl(value: string): string | undefined {
  try {
    const target = new URL(value)
    if ((target.protocol !== 'https:' && target.protocol !== 'http:') || target.username || target.password) {
      return undefined
    }
    return target.href
  } catch {
    return undefined
  }
}

// Backups can contain arbitrary icon strings. Only display self-contained raster images.
export function isEmbeddedLogo(value?: string): value is string {
  return (
    !!value &&
    value.length <= 128 * 1024 &&
    /^data:image\/(png|jpeg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[a-z0-9+/]+=*$/i.test(value)
  )
}

const domainCache = new Map<string, string>()

export function domain(url: string): string {
  const cached = domainCache.get(url)
  if (cached !== undefined) return cached
  const host = new URL(url).hostname.replace(/^www\./, '')
  if (domainCache.size >= 1000) domainCache.clear()
  domainCache.set(url, host)
  return host
}
