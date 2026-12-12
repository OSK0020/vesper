export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // A browser may begin reading the blob after the click handler returns.
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
