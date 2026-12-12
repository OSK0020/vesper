export const wallpapers = { dusk: 'Dusk', night: 'Night', ocean: 'Ocean', plain: 'Slate' }

export function isLocalWallpaper(value: string): boolean {
  return (
    value.length <= 1024 * 1024 && /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/]+={0,2}$/i.test(value)
  )
}

// Older backups may contain a remote address. Never use that address as an image source.
export function wallpaperKind(value: string) {
  if (isLocalWallpaper(value)) return 'custom'
  return Object.hasOwn(wallpapers, value) ? value : 'dusk'
}

export async function readWallpaper(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 12 * 1024 * 1024) {
    throw new Error('Choose a PNG, JPEG or WebP image up to 12 MB.')
  }
  const image = await createImageBitmap(file).catch(() => null)
  if (!image) throw new Error('Could not read this image. Try a different file.')
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not resize this image.')
    // Re-encode the pixels without file metadata and leave browser storage for bookmarks.
    for (const size of [1920, 1280, 800]) {
      const scale = Math.min(1, size / Math.max(image.width, image.height))
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const result = canvas.toDataURL('image/jpeg', 0.82)
      if (isLocalWallpaper(result)) return result
    }
    throw new Error('This image is too large to store. Choose a smaller one.')
  } finally {
    image.close()
  }
}
