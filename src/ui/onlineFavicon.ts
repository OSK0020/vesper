import { useSyncExternalStore } from 'react'

let onlineEnabled = true
const listeners = new Set<() => void>()

export function syncOnlineFaviconsInitial(enabled: boolean) {
  onlineEnabled = enabled
}

export function setOnlineFaviconsEnabled(enabled: boolean) {
  if (onlineEnabled === enabled) return
  onlineEnabled = enabled
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useOnlineFavicons(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => onlineEnabled,
    () => onlineEnabled,
  )
}

const NON_PUBLIC_SUFFIX = /\.(?:invalid|local|localhost|internal|test|example)$/i
const IPV4_HOST = /^\d{1,3}(?:\.\d{1,3}){3}$/

export function isPublicFaviconHost(host: string): boolean {
  const clean = host.trim().toLowerCase()
  if (!clean || !clean.includes('.')) return false
  if (clean.includes(':') || IPV4_HOST.test(clean)) return false
  if (NON_PUBLIC_SUFFIX.test(clean)) return false
  return true
}

export function onlineFaviconUrls(host: string): string[] {
  if (!isPublicFaviconHost(host)) return []
  const encoded = encodeURIComponent(host.trim().toLowerCase())
  return [
    `https://www.google.com/s2/favicons?domain=${encoded}&sz=64`,
    `https://icons.duckduckgo.com/ip3/${encoded}.ico`,
  ]
}
