import { useMemo } from 'react'
import type { Preferences } from '../workspace/model'
import { wallpaperKind } from '../workspace/wallpaper'

export function Backdrop({ preferences }: { preferences: Preferences }) {
  const { wallpaper, brightnessMode, blur, opacity, superDark } = preferences
  const kind = useMemo(() => wallpaperKind(wallpaper), [wallpaper])
  if (superDark) return null
  const custom = kind === 'custom'
  return (
    <div
      className="scenery"
      aria-hidden="true"
      data-wallpaper={kind}
      data-light={brightnessMode}
      style={{ opacity: 'var(--preview-opacity, ' + opacity + '%)' }}
    >
      {kind !== 'plain' && (
        <img
          src={custom ? wallpaper : '/dusk.webp'}
          fetchPriority="high"
          alt=""
          referrerPolicy="no-referrer"
          style={{ filter: 'blur(var(--preview-blur, ' + blur + 'px)) var(--tint)' }}
          onError={e => {
            if (custom && e.currentTarget.src === wallpaper) e.currentTarget.src = '/dusk.webp'
          }}
        />
      )}
      {!custom && kind !== 'plain' && (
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
