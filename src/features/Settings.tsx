import { type CSSProperties, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronRight, Command, Database, FilePenLine, RotateCcw, Share2 } from 'lucide-react'
import { defaultPreferences, normalizeUrl } from '../workspace/model'
import type { Dashboard } from '../workspace/useDashboard'

const wallpapers = { dusk: 'Dusk', night: 'Night', ocean: 'Ocean', plain: 'Slate' }

type WallpaperStatus =
  { step: 'idle' } | { step: 'loading'; url: string } | { step: 'error'; message: string }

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
  const { wallpaper } = preferences
  const [input, setInput] = useState(wallpaper.startsWith('https://') ? wallpaper : '')
  const [status, setStatus] = useState<WallpaperStatus>({ step: 'idle' })
  const loading = status.step === 'loading'
  const applyLoaded = useEffectEvent((url: string) => update({ wallpaper: url }))

  useEffect(() => {
    if (status.step !== 'loading') return
    const image = new Image()
    image.referrerPolicy = 'no-referrer'
    image.onload = () => {
      applyLoaded(status.url)
      setStatus({ step: 'idle' })
    }
    image.onerror = () => {
      setStatus({
        step: 'error',
        message: 'Could not load this image. Check that the address points to an image file.',
      })
    }
    image.src = status.url
    return () => {
      image.onload = null
      image.onerror = null
    }
  }, [status])

  function editAddress(value: string) {
    setInput(value)
    setStatus({ step: 'idle' })
  }

  function apply() {
    const url = normalizeUrl(input)
    if (!url?.startsWith('https://')) {
      setStatus({ step: 'error', message: 'Enter an HTTPS image address.' })
      return
    }
    setStatus({ step: 'loading', url })
  }

  return (
    <fieldset aria-label="Wallpaper" className="space-y-3">
      <div className="flex items-center justify-between">
        <span>Wallpaper</span>
        <button
          className="flex gap-1 items-center text-xs text-base-content/60 hover:text-base-content"
          onClick={() => {
            editAddress('')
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
            aria-pressed={wallpaper === id}
            onClick={() => {
              update({ wallpaper: id })
              editAddress('')
            }}
          >
            <span className="scene-preview" data-wallpaper={id}>
              {wallpaper === id && <Check size={17} />}
            </span>
            {label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          aria-label="Image address"
          className="input input-sm min-w-0 flex-1"
          value={input}
          type="url"
          onKeyDown={e => {
            if (e.key === 'Enter' && input && !loading) apply()
          }}
          onChange={e => editAddress(e.target.value)}
          placeholder="https://example.com/sky.jpg"
        />
        <button className="btn btn-sm" aria-busy={loading} disabled={!input || loading} onClick={apply}>
          {loading && <span className="loading loading-xs" />}
          {loading ? 'Loading…' : 'Apply'}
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
  onChange,
}: {
  label: string
  value: Value
  options: readonly [Value, string][]
  onChange: (choice: Value) => void
}) {
  return (
    <label>
      {label}
      <select
        className="select select-sm"
        value={value}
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

export function Settings({
  dashboard,
}: {
  dashboard: Pick<Dashboard, 'preferences' | 'open' | 'update' | 'page'>
}) {
  const { preferences, open, update, page } = dashboard
  return (
    <div className="settings">
      <Wallpaper preferences={preferences} update={update} />
      <div className="appearance-options grid grid-cols-3 gap-2">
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
      <div className="space-y-3">
        <label className="flex items-center justify-between gap-3">
          <span>
            Privacy blur<small>Reveal links on hover or keyboard focus.</small>
          </span>
          <input
            type="checkbox"
            className="toggle toggle-sm"
            checked={preferences.privacy}
            onChange={e => update({ privacy: e.target.checked })}
          />
        </label>
        <label className="flex items-center justify-between gap-3">
          <span>
            Look up missing icons<small>Shares bookmark domains with Google.</small>
          </span>
          <input
            type="checkbox"
            className="toggle toggle-sm"
            checked={preferences.remoteIcons}
            onChange={e => update({ remoteIcons: e.target.checked })}
          />
        </label>
      </div>
      <div className="actions">
        <button onClick={() => open({ kind: 'page', page })}>
          <FilePenLine />
          Edit current page
          <ChevronRight />
        </button>
        <button onClick={() => open({ kind: 'commands' })}>
          <Command />
          Command palette
          <ChevronRight />
        </button>
        <button onClick={() => open({ kind: 'backup' })}>
          <Database />
          Backup and restore
          <ChevronRight />
        </button>
        <button onClick={() => open({ kind: 'share' })}>
          <Share2 />
          Share card
          <ChevronRight />
        </button>
      </div>
    </div>
  )
}
