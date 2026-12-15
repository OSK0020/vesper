import { useSyncExternalStore } from 'react'
import { en, type MessageKey, type Messages } from './en'

export type LanguagePreference = 'auto' | 'en' | 'he' | 'es' | 'zh' | 'pt'
export type ResolvedLanguage = 'en' | 'he' | 'es' | 'zh' | 'pt'

export const languageOptions: readonly [LanguagePreference, string][] = [
  ['en', 'English'],
  ['he', 'עברית'],
  ['es', 'Español'],
  ['zh', '简体中文'],
  ['pt', 'Português'],
  ['auto', 'Auto (Browser)'],
]

const loaded = new Map<ResolvedLanguage, Messages>([['en', en]])
const listeners = new Set<() => void>()

let currentLang: ResolvedLanguage = 'en'
let currentMessages: Messages = en

function emit() {
  for (const listener of listeners) listener()
}

export function resolveLanguage(pref: LanguagePreference): ResolvedLanguage {
  if (pref !== 'auto') return pref
  const browser = (typeof navigator !== 'undefined' ? navigator.language : 'en').toLowerCase()
  if (browser.startsWith('he') || browser.startsWith('iw')) return 'he'
  if (browser.startsWith('es')) return 'es'
  if (browser.startsWith('zh')) return 'zh'
  if (browser.startsWith('pt')) return 'pt'
  return 'en'
}

function applyDocumentDirection(lang: ResolvedLanguage) {
  if (typeof document === 'undefined') return
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr'
}

const loaders: Record<Exclude<ResolvedLanguage, 'en'>, () => Promise<Messages>> = {
  he: () => import('./he').then(m => m.he),
  es: () => import('./es').then(m => m.es),
  zh: () => import('./zh').then(m => m.zh),
  pt: () => import('./pt').then(m => m.pt),
}

export function setLanguagePreference(pref: LanguagePreference) {
  const target = resolveLanguage(pref)
  applyDocumentDirection(target)
  const cached = loaded.get(target)
  if (cached) {
    if (currentLang !== target || currentMessages !== cached) {
      currentLang = target
      currentMessages = cached
      emit()
    }
    return
  }
  if (target === 'en') return
  currentLang = target
  void loaders[target]().then(messages => {
    loaded.set(target, messages)
    if (currentLang === target) {
      currentMessages = messages
      emit()
    }
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useMessages(): Messages {
  return useSyncExternalStore(
    subscribe,
    () => currentMessages,
    () => en,
  )
}

export function useT(): (key: MessageKey) => string {
  const messages = useMessages()
  return key => messages[key]
}
