import { type CSSProperties, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronRight,
  Command,
  Compass,
  Database,
  Download,
  FilePenLine,
  GitMerge,
  ImagePlus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react'
import { languageOptions, useT } from '../i18n'
import { download } from '../ui/download'
import { IconLookup } from './IconLookup'
import { hasChromeBookmarksApi, syncChromeBookmarks } from '../workspace/chromeBookmarks'
import {
  backupFilename,
  decodeNetscapeBookmarks,
  decodeWorkspace,
  encodeWorkspace,
  isNetscapeBookmarksHtml,
} from '../workspace/codec'
import { defaultPreferences } from '../workspace/model'
import { mergeWorkspaces } from '../workspace/operations'
import type { Dashboard } from '../workspace/useDashboard'
import { readWallpaper, wallpaperKind, wallpapers } from '../workspace/wallpaper'

type WallpaperStatus = { step: 'idle' } | { step: 'loading'; file: File } | { step: 'error'; message: string }

const sliders = {
  blur: { label: 'Blur', unit: 'px', min: 0, max: 32 },
  opacity: { label: 'Opacity', unit: '%', min: 10, max: 100 },
}

type WallpaperProps = Pick<Dashboard, 'preferences' | 'update'>

function WallpaperSlider({ field, preferences, update }: WallpaperProps & { field: keyof typeof sliders }) {
  const { min, max, unit, label } = sliders[field]
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<number>()
  const value = preview ?? preferences[field]
  const style: CSSProperties & { '--level': string } = {
    '--level': ((value - min) / (max - min)) * 100 + '%',
  }

  // React's range onChange fires during a drag. Native change commits the final value,
  // including keyboard and touch interactions, without saving the workspace on every step.
  const commit = useEffectEvent((next: number) => {
    setPreview(undefined)
    if (next !== preferences[field]) update({ [field]: next })
  })
  useEffect(() => {
    const slider = input.current
    if (!slider) return
    const finish = () => commit(slider.valueAsNumber)
    slider.addEventListener('change', finish)
    return () => slider.removeEventListener('change', finish)
  }, [])

  useLayoutEffect(() => {
    if (preview === undefined) return
    const scene = input.current?.closest('.workspace')?.querySelector<HTMLElement>('.scenery')
    if (!scene) return
    const property = '--preview-' + field
    scene.style.setProperty(property, preview + unit)
    return () => {
      scene.style.removeProperty(property)
    }
  }, [field, preview, unit])

  return (
    <label className="text-xs">
      {label} · {value}
      {unit}
      <input
        ref={input}
        className="range range-xs"
        aria-label={'Wallpaper ' + field}
        type="range"
        min={min}
        max={max}
        value={value}
        style={style}
        onChange={event => {
          const next = event.currentTarget.valueAsNumber
          setPreview(next === preferences[field] ? undefined : next)
        }}
      />
    </label>
  )
}

function Wallpaper({ preferences, update }: WallpaperProps) {
  const kind = wallpaperKind(preferences.wallpaper)
  const input = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<WallpaperStatus>({ step: 'idle' })
  const loading = status.step === 'loading'
  const applyLoaded = useEffectEvent((wallpaper: string) => update({ wallpaper }))

  useEffect(() => {
    if (status.step !== 'loading') return
    let cancelled = false
    readWallpaper(status.file)
      .then(wallpaper => {
        if (cancelled) return
        applyLoaded(wallpaper)
        setStatus({ step: 'idle' })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setStatus({
          step: 'error',
          message: error instanceof Error ? error.message : 'Could not use this image.',
        })
      })
    return () => {
      cancelled = true
    }
  }, [status])

  return (
    <fieldset aria-label="Wallpaper" className="space-y-3">
      <div className="flex items-center justify-between">
        <span>Wallpaper</span>
        <button
          className="flex gap-1 items-center text-xs text-base-content/60 hover:text-base-content"
          onClick={() => {
            setStatus({ step: 'idle' })
            const { wallpaper, opacity, blur } = defaultPreferences
            update({ wallpaper, opacity, blur })
          }}
        >
          <RotateCcw size={13} />
          Reset wallpaper
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {Object.entries(wallpapers).map(([id, label]) => (
          <button
            key={id}
            className="text-xs"
            aria-pressed={kind === id}
            onClick={() => {
              setStatus({ step: 'idle' })
              update({ wallpaper: id })
            }}
          >
            <span className="scene-preview" data-wallpaper={id}>
              {kind === id && <Check size={17} />}
            </span>
            {label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm">
          {kind === 'custom' ? 'Custom wallpaper' : 'Image from this device'}
          <small>PNG, JPEG or WebP up to 12 MB</small>
        </span>
        <input
          ref={input}
          type="file"
          hidden
          aria-label="Wallpaper file"
          accept="image/png,image/jpeg,image/webp"
          onChange={event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) setStatus({ step: 'loading', file })
          }}
        />
        <button
          type="button"
          className="btn btn-sm"
          aria-busy={loading}
          disabled={loading}
          onClick={() => input.current?.click()}
        >
          {loading ? <span className="loading loading-xs" /> : <ImagePlus size={15} />}
          {loading ? 'Preparing…' : kind === 'custom' ? 'Change image' : 'Choose image'}
        </button>
      </div>
      {status.step === 'error' && (
        <p className="text-xs text-error" role="alert">
          {status.message}
        </p>
      )}
      <div className="grid grid-cols-2 gap-5">
        <WallpaperSlider field="blur" preferences={preferences} update={update} />
        <WallpaperSlider field="opacity" preferences={preferences} update={update} />
      </div>
    </fieldset>
  )
}

function AppearanceSelect<Value extends string>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string
  value: Value
  options: readonly (readonly [Value, string])[]
  disabled?: boolean
  onChange: (choice: Value) => void
}) {
  return (
    <label>
      {label}
      <select
        className="select select-sm"
        value={value}
        disabled={disabled}
        onChange={event => {
          const choice = options[event.currentTarget.selectedIndex]
          if (choice) onChange(choice[0])
        }}
      >
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )
}

function RangeControl({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  unit: string
  onChange: (next: number) => void
}) {
  const style: CSSProperties & { '--level': string } = {
    '--level': ((value - min) / (max - min)) * 100 + '%',
  }
  return (
    <label className="block space-y-1.5 text-xs">
      <span className="flex items-center justify-between">
        <span>{label}</span>
        <span className="tabular-nums text-base-content/75">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        className="range range-xs w-full"
        aria-label={label}
        min={min}
        max={max}
        value={value}
        style={style}
        onChange={e => onChange(e.currentTarget.valueAsNumber)}
      />
    </label>
  )
}

function SettingToggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span>
        {label}
        <small>{description}</small>
      </span>
      <input
        type="checkbox"
        className="toggle toggle-sm"
        aria-label={label}
        checked={checked}
        onChange={e => onChange(e.target.checked)}
      />
    </label>
  )
}

type SettingsTab = 'all' | 'appearance' | 'layout' | 'header' | 'behavior' | 'sync' | 'tools'

export function Settings({
  dashboard,
  onStartTour,
}: {
  dashboard: Pick<
    Dashboard,
    'workspace' | 'preferences' | 'open' | 'close' | 'update' | 'commit' | 'factoryReset' | 'page'
  >
  onStartTour?: () => void
}) {
  const { workspace, preferences, open, close, update, commit, factoryReset, page } = dashboard
  const t = useT()
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<SettingsTab>('appearance')
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmFactoryReset, setConfirmFactoryReset] = useState(false)
  const [backupExportedBeforeErase, setBackupExportedBeforeErase] = useState(false)
  const [syncState, setSyncState] = useState<{
    busy: boolean
    message?: string
    error?: string
  }>({ busy: false })
  const mergeFileInput = useRef<HTMLInputElement>(null)
  const canDirectSync = hasChromeBookmarksApi()
  const mobilePageOptions = workspace.pages.map(p => [p.id, p.name] as const)

  async function mergeBookmarksFile(file: File) {
    if (file.size > 16 * 1024 * 1024) {
      setSyncState({ busy: false, error: 'Choose a bookmarks file up to 16 MB.' })
      return
    }
    setSyncState({ busy: true })
    try {
      const raw = await file.text()
      const isHtml = /\.html?$/i.test(file.name) || isNetscapeBookmarksHtml(raw)
      const incoming = isHtml
        ? decodeNetscapeBookmarks(raw, workspace.preferences)
        : decodeWorkspace(JSON.parse(raw) as unknown, workspace.preferences)
      const result = mergeWorkspaces(workspace, incoming)
      if (result.addedLinks === 0 && result.addedBoards === 0 && result.addedPages === 0) {
        setSyncState({
          busy: false,
          message:
            result.skippedDuplicates > 0
              ? `Already up to date (${result.skippedDuplicates} existing bookmarks skipped).`
              : 'No new bookmarks found in this file.',
        })
        return
      }
      const message =
        result.skippedDuplicates > 0
          ? `Merged ${result.addedLinks} new ${result.addedLinks === 1 ? 'bookmark' : 'bookmarks'} (${result.skippedDuplicates} duplicates skipped)`
          : `Merged ${result.addedLinks} new ${result.addedLinks === 1 ? 'bookmark' : 'bookmarks'}`
      commit(result.workspace, message)
      setSyncState({ busy: false, message })
      close()
    } catch (error) {
      setSyncState({
        busy: false,
        error:
          error instanceof SyntaxError
            ? 'Could not parse file. Choose a Chrome HTML bookmarks export or Vesper JSON.'
            : error instanceof Error
              ? error.message
              : 'Could not merge bookmarks file.',
      })
    }
  }

  async function runDirectChromeSync() {
    if (!canDirectSync) {
      open({ kind: 'backup' })
      return
    }
    setSyncState({ busy: true })
    try {
      const result = await syncChromeBookmarks(workspace)
      const nowIso = new Date().toISOString()
      if (result.addedLinks === 0 && result.addedBoards === 0 && result.addedPages === 0) {
        update({ lastChromeSyncAt: nowIso })
        setSyncState({
          busy: false,
          message:
            result.scannedLinks === 0
              ? 'Chrome returned 0 bookmarks in this browser profile.'
              : `Scanned ${result.scannedLinks} Chrome bookmarks. All ${result.skippedDuplicates} are already on this page.`,
        })
        return
      }
      const message =
        result.skippedDuplicates > 0
          ? `Synced ${result.addedLinks} new ${result.addedLinks === 1 ? 'bookmark' : 'bookmarks'} from ${result.scannedLinks} in Chrome (${result.skippedDuplicates} already saved)`
          : `Synced ${result.addedLinks} new ${result.addedLinks === 1 ? 'bookmark' : 'bookmarks'} from Chrome`
      commit(
        { ...result.workspace, preferences: { ...result.workspace.preferences, lastChromeSyncAt: nowIso } },
        message,
      )
      setSyncState({ busy: false, message })
      close()
    } catch (error) {
      setSyncState({
        busy: false,
        error: error instanceof Error ? error.message : 'Could not sync Chrome bookmarks.',
      })
    }
  }
  const selectedMobilePageId =
    workspace.pages.find(p => p.id === preferences.mobilePageId)?.id ?? workspace.pages[0]?.id ?? ''

  const normalized = query.trim().toLowerCase()
  const matches = (section: Exclude<SettingsTab, 'all'>, keywords: string) => {
    if (normalized) return keywords.toLowerCase().includes(normalized)
    return tab === 'all' || tab === section
  }

  const showLanguage = matches('appearance', 'language hebrew english spanish chinese portuguese rtl i18n locale')
  const showWallpaper = matches(
    'appearance',
    'wallpaper dusk night ocean slate image blur opacity background',
  )
  const showSuperDark = matches('appearance', 'super dark minimal black hacker theme')
  const showOnlineLogos = matches('appearance', 'online site logos favicons icons google duckduckgo offline')
  const showCustomAccent = matches('appearance', 'custom accent color theme primary picker')
  const showCardsClock = matches(
    'appearance',
    'cards crystal frosted solid brightness dim normal bright clock 12 24 hidden',
  )
  const showAppearance =
    showLanguage || showWallpaper || showSuperDark || showOnlineLogos || showCustomAccent || showCardsClock

  const showDensity = matches('layout', 'density comfortable compact ultra custom spacing padding font scale')
  const showContrast = matches('layout', 'high contrast borders visibility readability')
  const showMono = matches('layout', 'monospace font code hacker typeface')
  const showDomains = matches('layout', 'show domains hostnames urls')
  const showCounts = matches('layout', 'show link counts board totals numbers')
  const showLayout = showDensity || showContrast || showMono || showDomains || showCounts

  const showGreeting = matches('header', 'greeting welcome morning evening display name header')
  const showHeader = showGreeting

  const showCloseWarning = matches('behavior', 'tab close warning beforeunload confirm storage')
  const showMobile = matches('behavior', 'mobile single page phone')
  const showPrivacy = matches('behavior', 'privacy blur hide reveal links')
  const showBehavior = showCloseWarning || showMobile || showPrivacy

  const showBackupSchedule = matches(
    'sync',
    'backup reminder schedule auto export interval days sync chrome bookmarks merge import restore qr phone link device',
  )
  const showSync = showBackupSchedule

  const showTools = matches(
    'tools',
    'edit page command palette share card png quick guide live tour reset settings factory erase delete all data defaults logos privacy license disclaimer',
  )
  const hasAnyResult = showAppearance || showLayout || showHeader || showBehavior || showSync || showTools

  if (confirmFactoryReset) {
    return (
      <div className="space-y-5 text-sm">
        <div className="space-y-2">
          <h3 className="font-semibold text-base text-error">Erase all local data?</h3>
          <p className="text-base-content/75">
            This permanently deletes all pages, boards, bookmarks, custom logos, wallpapers, and settings stored
            in this browser. This action cannot be undone.
          </p>
          <p className="rounded-field bg-warning/10 p-3 text-xs leading-relaxed text-base-content/85">
            Vesper stores everything locally with no cloud copy. Export a JSON backup first if you might want
            your bookmarks back later.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              const blob = new Blob([encodeWorkspace(workspace)], { type: 'application/json' })
              download(blob, backupFilename())
              setBackupExportedBeforeErase(true)
            }}
          >
            <Download size={15} />
            {backupExportedBeforeErase ? 'Backup saved' : 'Export backup first'}
          </button>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              autoFocus
              className="btn btn-ghost"
              onClick={() => {
                setConfirmFactoryReset(false)
                setBackupExportedBeforeErase(false)
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-error"
              onClick={() => {
                setConfirmFactoryReset(false)
                setBackupExportedBeforeErase(false)
                factoryReset()
              }}
            >
              Erase everything
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (confirmReset) {
    return (
      <div className="space-y-6 text-sm">
        <div className="space-y-2">
          <h3 className="font-semibold">Reset all settings?</h3>
          <p className="text-base-content/70">
            Appearance, layout, Super Dark, greeting, mobile and backup reminder preferences will return to
            their defaults. Your pages, boards and bookmarks will stay untouched.
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" autoFocus className="btn btn-ghost" onClick={() => setConfirmReset(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-error"
            onClick={() => {
              commit({ ...workspace, preferences: { ...defaultPreferences } }, 'Settings reset to defaults')
              setConfirmReset(false)
              close()
            }}
          >
            Reset settings
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="settings">
      <div className="space-y-2.5 pb-1">
        <div className="relative flex items-center">
          <Search size={15} className="pointer-events-none absolute start-3 text-base-content/50" />
          <input
            type="search"
            className="input input-sm w-full ps-9 pe-8"
            aria-label={t('searchSettings')}
            placeholder={t('searchSettings')}
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="tool absolute end-1"
              aria-label="Clear settings search"
              onClick={() => setQuery('')}
            >
              <X size={14} />
            </button>
          )}
        </div>
        {!normalized && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Settings categories">
            {(
              [
                ['all', t('tabAll')],
                ['appearance', t('tabAppearance')],
                ['layout', t('tabLayout')],
                ['header', t('tabHeader')],
                ['behavior', t('tabBehavior')],
                ['sync', t('tabSync')],
                ['tools', t('tabTools')],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={tab === id ? 'btn btn-xs btn-primary' : 'btn btn-xs btn-ghost'}
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {!hasAnyResult && (
        <p className="py-6 text-center text-xs text-base-content/60" role="status">
          No settings match “{query.trim()}”.
        </p>
      )}

      {showAppearance && (
        <section className="space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-base-content/50">
            {t('tabAppearance')}
          </h3>
          {showLanguage && (
            <AppearanceSelect
              label={t('languageLabel')}
              value={preferences.language}
              options={languageOptions}
              onChange={language => update({ language })}
            />
          )}
          {showWallpaper && !preferences.superDark && <Wallpaper preferences={preferences} update={update} />}
          {showSuperDark && (
            <div className="space-y-2">
              <SettingToggle
                label={t('superDark')}
                description={t('superDarkDesc')}
                checked={preferences.superDark}
                onChange={superDark => update({ superDark })}
              />
              {preferences.superDark && (
                <small>Wallpaper, blur, and glass card styles are hidden while Super Dark is active.</small>
              )}
            </div>
          )}
          {showOnlineLogos && (
            <SettingToggle
              label={t('onlineLogos')}
              description={t('onlineLogosDesc')}
              checked={preferences.onlineFavicons}
              onChange={onlineFavicons => update({ onlineFavicons })}
            />
          )}
          {showCustomAccent && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <span>
                  Custom accent color
                  <small>Recolor buttons, active tabs, sliders and toggles.</small>
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="Custom accent color"
                    className="h-8 w-10 cursor-pointer rounded border border-base-content/25 bg-transparent p-0.5"
                    value={preferences.customAccent || '#c4b2ff'}
                    onChange={e => update({ customAccent: e.target.value })}
                  />
                  {preferences.customAccent && (
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      onClick={() => update({ customAccent: '' })}
                    >
                      Default
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {['#c4b2ff', '#67dfbe', '#81bafa', '#ff9dbe', '#ffb681', '#f5d777', '#ff808c', '#ffffff'].map(
                  hex => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={'Accent ' + hex}
                      aria-pressed={(preferences.customAccent || '#c4b2ff').toLowerCase() === hex}
                      className="swatch"
                      style={{ background: hex }}
                      onClick={() => update({ customAccent: hex === '#c4b2ff' ? '' : hex })}
                    >
                      {(preferences.customAccent || '#c4b2ff').toLowerCase() === hex && (
                        <Check size={14} strokeWidth={3} />
                      )}
                    </button>
                  ),
                )}
              </div>
            </div>
          )}
          {showCardsClock && (
            <div className={preferences.superDark ? 'appearance-options grid grid-cols-1 gap-2' : 'appearance-options grid grid-cols-3 gap-2'}>
              {!preferences.superDark && (
                <>
                  <AppearanceSelect
                    label="Cards"
                    value={preferences.glassMode}
                    options={[
                      ['crystal', 'Crystal'],
                      ['frosted', 'Frosted'],
                      ['solid', 'Solid'],
                    ]}
                    onChange={glassMode => update({ glassMode })}
                  />
                  <AppearanceSelect
                    label="Brightness"
                    value={preferences.brightnessMode}
                    options={[
                      ['dim', 'Dim'],
                      ['normal', 'Normal'],
                      ['luminous', 'Bright'],
                    ]}
                    onChange={brightnessMode => update({ brightnessMode })}
                  />
                </>
              )}
              <AppearanceSelect
                label="Clock"
                value={preferences.clock}
                options={[
                  ['12h', '12 hour'],
                  ['24h', '24 hour'],
                  ['hidden', 'Hidden'],
                ]}
                onChange={clock => update({ clock })}
              />
            </div>
          )}
        </section>
      )}

      {showLayout && (
        <section className="space-y-3 border-t border-base-content/10 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-base-content/50">
            {t('tabLayout')}
          </h3>
          {showDensity && (
            <div className="space-y-3">
              <AppearanceSelect
                label={t('density')}
                value={preferences.density}
                options={[
                  ['comfortable', 'Comfortable'],
                  ['compact', 'Compact'],
                  ['ultra', 'Ultra compact'],
                  ['custom', 'Custom…'],
                ]}
                onChange={density => update({ density })}
              />
              {preferences.density === 'custom' && (
                <div className="grid gap-3 rounded-box bg-base-200 p-3.5">
                  <RangeControl
                    label="Row spacing"
                    value={preferences.customRowPadding}
                    min={1}
                    max={16}
                    unit="px"
                    onChange={customRowPadding => update({ customRowPadding })}
                  />
                  <RangeControl
                    label="Card padding"
                    value={preferences.customCardPadding}
                    min={4}
                    max={28}
                    unit="px"
                    onChange={customCardPadding => update({ customCardPadding })}
                  />
                  <RangeControl
                    label="Text scale"
                    value={preferences.customFontScale}
                    min={80}
                    max={120}
                    unit="%"
                    onChange={customFontScale => update({ customFontScale })}
                  />
                  <RangeControl
                    label="Card corners"
                    value={preferences.customRadius}
                    min={0}
                    max={28}
                    unit="px"
                    onChange={customRadius => update({ customRadius })}
                  />
                </div>
              )}
            </div>
          )}
          {showContrast && (
            <div className="space-y-3">
              <SettingToggle
                label={t('highContrast')}
                description={t('highContrastDesc')}
                checked={preferences.highContrast}
                onChange={highContrast => update({ highContrast })}
              />
              <div className="grid gap-3 rounded-box bg-base-200 p-3.5">
                <RangeControl
                  label="Custom contrast"
                  value={preferences.customContrast}
                  min={85}
                  max={140}
                  unit="%"
                  onChange={customContrast => update({ customContrast })}
                />
                <RangeControl
                  label="Border strength"
                  value={preferences.customBorderOpacity}
                  min={10}
                  max={60}
                  unit="%"
                  onChange={customBorderOpacity => update({ customBorderOpacity })}
                />
              </div>
            </div>
          )}
          {showMono && (
            <SettingToggle
              label={t('monoFont')}
              description={t('monoFontDesc')}
              checked={preferences.monoFont}
              onChange={monoFont => update({ monoFont })}
            />
          )}
          {showDomains && (
            <SettingToggle
              label={t('showDomains')}
              description="Display website hostnames next to bookmark titles."
              checked={preferences.showDomains}
              onChange={showDomains => update({ showDomains })}
            />
          )}
          {showCounts && (
            <SettingToggle
              label={t('showCounts')}
              description="Display board counts and page bookmark totals."
              checked={preferences.showCounts}
              onChange={showCounts => update({ showCounts })}
            />
          )}
        </section>
      )}

      {showHeader && (
        <section className="space-y-3 border-t border-base-content/10 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-base-content/50">
            {t('tabHeader')}
          </h3>
          <SettingToggle
            label={t('showGreeting')}
            description="Show a calm time-of-day greeting in the header."
            checked={preferences.showGreeting}
            onChange={showGreeting => update({ showGreeting })}
          />
          <label className="block">
            <span className="mb-1.5 block">Display name</span>
            <input
              type="text"
              className="input input-sm"
              aria-label="Display name"
              placeholder="Optional name"
              maxLength={40}
              value={preferences.greetingName}
              onChange={e => update({ greetingName: e.target.value })}
            />
          </label>
        </section>
      )}

      {showBehavior && (
        <section className="space-y-3 border-t border-base-content/10 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-base-content/50">
            Privacy &amp; Behavior
          </h3>
          {showPrivacy && (
            <SettingToggle
              label="Privacy blur"
              description="Reveal links on hover or keyboard focus."
              checked={preferences.privacy}
              onChange={privacy => update({ privacy })}
            />
          )}
          {showCloseWarning && (
            <div>
              <AppearanceSelect
                label="Tab close warning"
                value={preferences.confirmClose}
                options={[
                  ['extension', 'Extension tab'],
                  ['always', 'Always'],
                  ['off', 'Off'],
                ]}
                onChange={confirmClose => update({ confirmClose })}
              />
              <small>Changes are always saved locally in browser storage.</small>
            </div>
          )}
          {showMobile && (
            <>
              <SettingToggle
                label="Mobile single-page mode"
                description="Keep mobile focused on one page while preserving all pages."
                checked={preferences.mobileSinglePage}
                onChange={mobileSinglePage => update({ mobileSinglePage })}
              />
              {mobilePageOptions.length > 0 && (
                <AppearanceSelect
                  label="Mobile page"
                  value={selectedMobilePageId}
                  disabled={!preferences.mobileSinglePage}
                  options={mobilePageOptions}
                  onChange={mobilePageId => update({ mobilePageId })}
                />
              )}
            </>
          )}
        </section>
      )}

      {showSync && (
        <section className="space-y-4 border-t border-base-content/10 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-base-content/50">
            {t('tabSync')}
          </h3>

          <div className="space-y-2.5 rounded-box bg-base-200 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm">{t('syncLinkQr')}</p>
                <small>{t('syncLinkQrDesc')}</small>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-primary shrink-0"
                onClick={() => open({ kind: 'sync' })}
              >
                <QrCode size={15} />
                {t('openSyncQr')}
              </button>
            </div>
            <div className="border-t border-base-content/10 pt-2.5">
              <SettingToggle
                label="Browser profile sync"
                description="Auto-sync bookmarks across computers signed into your Chrome, Edge, Brave, or Firefox extension profile (up to ~84 KB compressed)."
                checked={preferences.browserProfileSync}
                onChange={browserProfileSync => update({ browserProfileSync })}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-box bg-base-200 p-3.5">
            <div>
              <p className="font-medium text-sm">Pull &amp; Merge Bookmarks</p>
              <small>
                Adds only new bookmarks into boards without duplicates or overwriting your workspace.
              </small>
            </div>
            <input
              hidden
              ref={mergeFileInput}
              type="file"
              accept=".html,.htm,.json,text/html,application/json"
              aria-label="Merge Chrome bookmarks file"
              onChange={e => {
                const file = e.currentTarget.files?.[0]
                e.currentTarget.value = ''
                if (file) void mergeBookmarksFile(file)
              }}
            />
            <div className="flex flex-wrap items-center gap-2">
              {canDirectSync && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={syncState.busy}
                  onClick={() => void runDirectChromeSync()}
                >
                  {syncState.busy ? <span className="loading loading-xs" /> : <RefreshCw size={15} />}
                  {syncState.busy ? 'Syncing…' : 'Sync Chrome now'}
                </button>
              )}
              <button
                type="button"
                className={canDirectSync ? 'btn btn-sm' : 'btn btn-sm btn-primary'}
                disabled={syncState.busy}
                onClick={() => mergeFileInput.current?.click()}
              >
                <GitMerge size={15} />
                Merge Chrome HTML
              </button>
            </div>
            {!canDirectSync && (
              <small>
                1-click live Chrome pull works when opened from the Vesper Extension tab
                (<code>chrome-extension://</code>). On web/localhost, export Chrome bookmarks
                (<code>Ctrl+Shift+O → ⋮ → Export bookmarks</code>) and click <strong>Merge Chrome HTML</strong>.
              </small>
            )}
            {syncState.message && (
              <p role="status" className="text-xs text-success">
                {syncState.message}
              </p>
            )}
            {syncState.error && (
              <p role="alert" className="text-xs text-error">
                {syncState.error}
              </p>
            )}
            <div className="space-y-2 border-t border-base-content/10 pt-3">
              <AppearanceSelect
                label="Chrome sync reminder"
                value={
                  preferences.chromeSyncIntervalDays === 0 ||
                  preferences.chromeSyncIntervalDays === 1 ||
                  preferences.chromeSyncIntervalDays === 7 ||
                  preferences.chromeSyncIntervalDays === 14 ||
                  preferences.chromeSyncIntervalDays === 30
                    ? (String(preferences.chromeSyncIntervalDays) as '0' | '1' | '7' | '14' | '30')
                    : 'custom'
                }
                options={[
                  ['0', 'Off'],
                  ['1', 'Every day'],
                  ['7', 'Every 7 days'],
                  ['14', 'Every 14 days'],
                  ['30', 'Every 30 days'],
                  ['custom', 'Custom…'],
                ]}
                onChange={value => update({ chromeSyncIntervalDays: value === 'custom' ? 3 : Number(value) })}
              />
              {preferences.chromeSyncIntervalDays > 0 &&
                ![1, 7, 14, 30].includes(preferences.chromeSyncIntervalDays) && (
                  <label className="flex items-center justify-between gap-3 text-xs">
                    <span>Every N days (1 to 365)</span>
                    <input
                      type="number"
                      className="input input-sm w-24"
                      aria-label="Custom Chrome sync interval days"
                      min={1}
                      max={365}
                      value={preferences.chromeSyncIntervalDays}
                      onChange={e => {
                        const days = Math.max(1, Math.min(365, Math.round(Number(e.target.value) || 1)))
                        update({ chromeSyncIntervalDays: days })
                      }}
                    />
                  </label>
                )}
              <small>
                {preferences.lastChromeSyncAt
                  ? 'Last Chrome sync: ' + new Date(preferences.lastChromeSyncAt).toLocaleDateString()
                  : 'Reminds you inside the Vesper Chrome Extension to pull newly saved Chrome bookmarks.'}
              </small>
            </div>
          </div>

          <div className="space-y-3 rounded-box bg-base-200/60 p-3.5">
            <div>
              <p className="font-medium text-sm">Export &amp; Import Full Backup</p>
              <small>
                Save a complete JSON copy of all pages, boards and settings, or restore from a backup file.
              </small>
            </div>
            <div className="space-y-2">
              <AppearanceSelect
                label="Backup reminder"
                value={
                  preferences.backupIntervalDays === 0 ||
                  preferences.backupIntervalDays === 7 ||
                  preferences.backupIntervalDays === 14 ||
                  preferences.backupIntervalDays === 30
                    ? (String(preferences.backupIntervalDays) as '0' | '7' | '14' | '30')
                    : 'custom'
                }
                options={[
                  ['0', 'Off'],
                  ['7', 'Every 7 days'],
                  ['14', 'Every 14 days'],
                  ['30', 'Every 30 days'],
                  ['custom', 'Custom…'],
                ]}
                onChange={value => update({ backupIntervalDays: value === 'custom' ? 3 : Number(value) })}
              />
              {preferences.backupIntervalDays > 0 && ![7, 14, 30].includes(preferences.backupIntervalDays) && (
                <label className="flex items-center justify-between gap-3 text-xs">
                  <span>Every N days (1 to 365)</span>
                  <input
                    type="number"
                    className="input input-sm w-24"
                    aria-label="Custom backup interval days"
                    min={1}
                    max={365}
                    value={preferences.backupIntervalDays}
                    onChange={e => {
                      const days = Math.max(1, Math.min(365, Math.round(Number(e.target.value) || 1)))
                      update({ backupIntervalDays: days })
                    }}
                  />
                </label>
              )}
              <small>
                {preferences.lastBackupAt
                  ? 'Last local backup: ' + new Date(preferences.lastBackupAt).toLocaleDateString()
                  : 'Prompts you to export a dated JSON copy directly to your device.'}
              </small>
            </div>
            <div className="actions">
              <button onClick={() => open({ kind: 'backup' })}>
                <Database />
                {t('backupAndRestore')}
                <ChevronRight />
              </button>
            </div>
          </div>
        </section>
      )}

      {showTools && (
        <section className="space-y-3 border-t border-base-content/10 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-base-content/50">
            {t('tabTools')}
          </h3>
          <IconLookup page={page} />
          <div className="actions">
            <button onClick={() => open({ kind: 'page', page })}>
              <FilePenLine />
              Edit current page
              <ChevronRight />
            </button>
            <button onClick={() => open({ kind: 'commands' })}>
              <Command />
              {t('commandPalette')}
              <ChevronRight />
            </button>
            <button onClick={() => open({ kind: 'share' })}>
              <Share2 />
              {t('shareCard')}
              <ChevronRight />
            </button>
            <button onClick={() => open({ kind: 'guide' })}>
              <Compass />
              {t('quickGuide')}
              <ChevronRight />
            </button>
            {onStartTour && (
              <button onClick={onStartTour}>
                <Compass />
                Live interactive tour
                <ChevronRight />
              </button>
            )}
            <button type="button" onClick={() => setConfirmReset(true)}>
              <RotateCcw />
              {t('resetAllSettings')}
              <ChevronRight />
            </button>
            <button
              type="button"
              className="text-error"
              onClick={() => {
                setBackupExportedBeforeErase(false)
                setConfirmFactoryReset(true)
              }}
            >
              <Trash2 />
              Factory reset (erase all data)
              <ChevronRight />
            </button>
          </div>
          <div className="mt-2 flex items-start gap-2.5 rounded-box bg-base-200/80 p-3 text-xs leading-relaxed text-base-content/70">
            <ShieldAlert size={16} className="mt-0.5 shrink-0 text-warning" />
            <p>
              <strong>Legal Disclaimer:</strong> Vesper is free, open-source software (MIT) provided
              &ldquo;as-is&rdquo; without warranty of any kind. All bookmarks and settings are stored locally in
              your browser with no cloud backup. You are responsible for exporting regular JSON backups.{' '}
              <a
                href="https://github.com/OSK0020/vesper/blob/main/PRIVACY.md"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-base-content"
              >
                Privacy &amp; Disclaimer
              </a>{' '}
              ·{' '}
              <a
                href="https://github.com/OSK0020/vesper/blob/main/LICENSE"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-base-content"
              >
                MIT License
              </a>
            </p>
          </div>
        </section>
      )}
    </div>
  )
}
