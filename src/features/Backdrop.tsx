import type { Preferences } from '../workspace/model'

export function Backdrop({ preferences }: { preferences: Preferences }) {
  const { wallpaper, brightnessMode, blur, opacity } = preferences
  const custom = wallpaper.startsWith('https://')
  const source = custom ? wallpaper : '/dusk.webp'
  return (
    <div
      className="scenery"
      aria-hidden="true"
      data-wallpaper={custom ? 'custom' : wallpaper}
      data-light={brightnessMode}
      style={{ opacity: 'var(--preview-opacity, ' + opacity + '%)' }}
    >
      {wallpaper !== 'plain' && (
        <img
          src={source}
          fetchPriority="high"
          alt=""
          referrerPolicy="no-referrer"
          style={{ filter: 'blur(var(--preview-blur, ' + blur + 'px)) var(--tint)' }}
          onError={e => {
            if (e.currentTarget.src === wallpaper) e.currentTarget.src = '/dusk.webp'
          }}
        />
      )}
      {!custom && wallpaper !== 'plain' && (
        <div className="starlight">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      )}
    </div>
  )
}
