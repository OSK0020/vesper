import { useEffect, useRef, useState } from 'react'
import { ImagePlus, RotateCcw } from 'lucide-react'

// Keep the stored copy small. It travels with the link in JSON backups.
async function readLogo(file: File) {
  if (
    !/^image\/(png|jpeg|webp|x-icon|vnd\.microsoft\.icon)$/.test(file.type) ||
    file.size > 4 * 1024 * 1024
  ) {
    throw new Error('Choose a PNG, JPEG, WebP or ICO file up to 4 MB.')
  }
  const image = await createImageBitmap(file).catch(() => null)
  if (!image) throw new Error('Could not read this image. Try a different file.')
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 64 / Math.max(image.width, image.height))
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not resize the image.')
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  } finally {
    image.close()
  }
}

interface Props {
  custom: boolean
  busy: boolean
  setBusy: (busy: boolean) => void
  onChange: (logo: string) => void
}

export function LogoPicker({ custom, onChange, busy, setBusy }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const requestId = useRef(0)
  const mounted = useRef(true)
  const [error, setError] = useState('')

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function choose(file: File) {
    const id = ++requestId.current
    setBusy(true)
    setError('')
    try {
      const encoded = await readLogo(file)
      if (!mounted.current || id !== requestId.current) return
      onChange(encoded)
    } catch (err) {
      if (!mounted.current || id !== requestId.current) return
      setError(err instanceof Error ? err.message : 'Could not use this logo.')
    } finally {
      if (mounted.current && id === requestId.current) setBusy(false)
    }
  }

  return (
    <div className="logo-picker">
      <input
        hidden
        ref={input}
        aria-label="Logo file"
        type="file"
        accept="image/png,image/jpeg,image/webp,.ico"
        onChange={event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) void choose(file)
        }}
      />
      {custom && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            requestId.current++
            setError('')
            onChange('')
          }}
        >
          <RotateCcw size={14} /> Reset logo
        </button>
      )}
      <button type="button" disabled={busy} onClick={() => input.current?.click()}>
        <ImagePlus size={15} />
        {busy ? 'Reading…' : custom ? 'Change logo' : 'Choose logo'}
      </button>
      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
    </div>
  )
}
