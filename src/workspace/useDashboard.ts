import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  clearBrowserSync,
  hasBrowserProfileSync,
  pullWorkspaceFromBrowserSync,
  pushWorkspaceToBrowserSync,
} from './browserSync'
import type { LinkDraft } from './capture'
import type { Board, Bookmark, Page, Preferences, Workspace } from './model'
import {
  clearAllLocalData,
  loadWorkspace,
  markGuideSeen,
  saveWorkspace,
  shouldShowWelcomeGuide,
  storageKey,
} from './storage'
import { blankWorkspace, sample } from './sample'
import { pageResults } from './search'
import { mergeWorkspaces, pageById } from './operations'

export type Editor =
  | { kind: 'link'; board?: Board; link?: Bookmark; draft?: LinkDraft }
  | { kind: 'board'; board?: Board }
  | { kind: 'page'; page?: Page }

type Panel = Editor | { kind: 'settings' | 'backup' | 'share' | 'commands' | 'guide' | 'sync' }
type Notice = { message: string; previous?: Workspace }

const maxHistory = 30
const mobileQuery = '(max-width: 640px)'

function readMobileViewport(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(mobileQuery).matches
    : false
}

function resolveVisiblePage(workspace: Workspace, isMobile: boolean): Page {
  const mobileFocused = isMobile && workspace.preferences.mobileSinglePage && workspace.pages.length > 0
  if (mobileFocused) {
    const picked =
      workspace.pages.find(p => p.id === workspace.preferences.mobilePageId) ?? workspace.pages[0]
    if (picked) return picked
  }
  return pageById(workspace, workspace.activePageId)
}

export function useDashboard() {
  const [{ workspace, error }, setLoaded] = useState(() => loadWorkspace(sample))
  const [blocked, setBlocked] = useState(!!error)
  const [warning, setWarning] = useState(error)
  const [panel, open] = useState<Panel | null>(null)
  const [query, search] = useState('')
  const [notice, notify] = useState<Notice | null>(null)
  const [welcome, setWelcome] = useState(() => shouldShowWelcomeGuide())
  const [isMobile, setIsMobile] = useState(readMobileViewport)
  const [history, setHistory] = useState<{ past: Workspace[]; future: Workspace[] }>({
    past: [],
    future: [],
  })
  const { preferences } = workspace
  const mobileFocused = isMobile && preferences.mobileSinglePage && workspace.pages.length > 0
  const page = resolveVisiblePage(workspace, isMobile)
  const results = useMemo(() => pageResults(page, query), [page, query])
  const state = useRef({ workspace, page, preferences, blocked, history, isMobile })

  useLayoutEffect(() => {
    state.current = { workspace, page, preferences, blocked, history, isMobile }
  }, [workspace, page, preferences, blocked, history, isMobile])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const media = window.matchMedia(mobileQuery)
    setIsMobile(media.matches)
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => notify(null), 5000)
    return () => clearTimeout(timer)
  }, [notice])

  const changed = useEffectEvent((event: StorageEvent) => {
    if (event.key !== storageKey && event.key !== null) return
    notify(null)
    const fresh = loadWorkspace(sample)
    if (panel || warning || fresh.error) {
      state.current.blocked = true
      setBlocked(true)
      setWarning(fresh.error ?? 'Another tab changed this workspace. Reload to see its changes.')
      return
    }
    setHistory({ past: [], future: [] })
    setLoaded(fresh)
  })

  useEffect(() => {
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [])

  const dismissWelcome = useCallback(() => {
    setWelcome(false)
    markGuideSeen()
  }, [])

  const openPanel = useCallback((next: Panel | null) => {
    if (next?.kind === 'guide') {
      setWelcome(false)
      markGuideSeen()
    }
    open(next)
  }, [])

  const persist = useCallback((next: Workspace, replace: boolean) => {
    const current = state.current
    state.current = {
      ...current,
      workspace: next,
      page: resolveVisiblePage(next, current.isMobile),
      preferences: next.preferences,
    }
    setLoaded({ workspace: next })
    setWelcome(false)
    if (current.blocked && !replace) return
    try {
      saveWorkspace(next)
      markGuideSeen()
      state.current.blocked = false
      setBlocked(false)
      setWarning(undefined)
    } catch {
      setWarning('Browser storage is full or unavailable. Export a backup to keep your changes.')
    }
  }, [])

  // Auto-pull workspace from browser profile sync (Chrome/Edge/Brave/Firefox extension) on startup.
  useEffect(() => {
    if (!hasBrowserProfileSync() || !state.current.preferences.browserProfileSync) return
    let active = true
    const isFreshInstall = shouldShowWelcomeGuide()
    void pullWorkspaceFromBrowserSync(state.current.preferences).then(synced => {
      if (!active || !synced) return
      const current = state.current.workspace
      if (isFreshInstall) {
        persist(synced.workspace, true)
        notify({ message: 'Synced workspace from your browser profile' })
        return
      }
      const merged = mergeWorkspaces(current, synced.workspace)
      if (merged.addedLinks > 0 || merged.addedBoards > 0 || merged.addedPages > 0) {
        persist(merged.workspace, false)
        notify({
          message: `Synced ${merged.addedLinks} ${merged.addedLinks === 1 ? 'link' : 'links'} from your browser profile`,
          previous: current,
        })
      }
    })
    return () => {
      active = false
    }
  }, [persist])

  // Debounced background push to browser profile sync whenever the workspace changes.
  useEffect(() => {
    if (!hasBrowserProfileSync() || !preferences.browserProfileSync || blocked) return
    if (shouldShowWelcomeGuide()) return
    const timer = window.setTimeout(() => {
      void pushWorkspaceToBrowserSync(workspace)
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [workspace, preferences.browserProfileSync, blocked])

  const commit = useCallback(
    (next: Workspace, message?: string, replace = false) => {
      const current = state.current
      if (!replace && next === current.workspace) return
      if (replace) {
        const cleared = { past: [], future: [] }
        state.current.history = cleared
        setHistory(cleared)
      } else if (message) {
        const past = [...current.history.past, current.workspace].slice(-maxHistory)
        const updated = { past, future: [] }
        state.current.history = updated
        setHistory(updated)
      }
      persist(next, replace)
      if (!message) notify(null)
      else notify(replace ? { message } : { message, previous: current.workspace })
    },
    [persist],
  )

  const undo = useCallback(() => {
    const { workspace: currentWorkspace, history: currentHistory } = state.current
    const previous = currentHistory.past.at(-1)
    if (!previous) return
    const updated = {
      past: currentHistory.past.slice(0, -1),
      future: [currentWorkspace, ...currentHistory.future].slice(0, maxHistory),
    }
    state.current.history = updated
    setHistory(updated)
    persist(previous, false)
    notify(null)
  }, [persist])

  const redo = useCallback(() => {
    const { workspace: currentWorkspace, history: currentHistory } = state.current
    const [next, ...rest] = currentHistory.future
    if (!next) return
    const updated = {
      past: [...currentHistory.past, currentWorkspace].slice(-maxHistory),
      future: rest,
    }
    state.current.history = updated
    setHistory(updated)
    persist(next, false)
    notify(null)
  }, [persist])

  const close = useCallback(() => {
    open(null)
  }, [])

  const selectPage = useCallback(
    (id: string, boardId?: string) => {
      search('')
      open(null)
      const { workspace: currentWorkspace, page: currentPage } = state.current
      if (id !== currentPage.id) commit({ ...currentWorkspace, activePageId: id })
      if (boardId) {
        requestAnimationFrame(() => {
          const board = document.getElementById('board-' + boardId)
          board?.focus({ preventScroll: true })
          board?.scrollIntoView({ block: 'center', behavior: 'instant' })
        })
      }
    },
    [commit],
  )

  const update = useCallback(
    (changes: Partial<Preferences>) => {
      const { workspace: currentWorkspace, preferences: currentPreferences } = state.current
      commit({ ...currentWorkspace, preferences: { ...currentPreferences, ...changes } })
    },
    [commit],
  )

  const restore = useCallback(
    (next = sample) => {
      commit(next, next === sample ? 'Workspace reset' : 'Workspace restored', true)
      search('')
      open(null)
    },
    [commit],
  )

  const factoryReset = useCallback(() => {
    clearAllLocalData()
    void clearBrowserSync()
    const fresh = blankWorkspace()
    const cleared = { past: [], future: [] }
    state.current = {
      ...state.current,
      workspace: fresh,
      page: resolveVisiblePage(fresh, state.current.isMobile),
      preferences: fresh.preferences,
      blocked: false,
      history: cleared,
    }
    setHistory(cleared)
    setBlocked(false)
    setWarning(undefined)
    setLoaded({ workspace: fresh })
    setWelcome(false)
    try {
      saveWorkspace(fresh)
      markGuideSeen()
    } catch {
      // Ignore storage write errors in restricted browsing modes.
    }
    search('')
    open(null)
    notify({ message: 'All local data erased' })
  }, [])

  const canUndo = history.past.length > 0
  const canRedo = history.future.length > 0

  return useMemo(
    () => ({
      workspace,
      page,
      mobileFocused,
      preferences,
      commit,
      undo,
      redo,
      canUndo,
      canRedo,
      selectPage,
      update,
      restore,
      factoryReset,
      warning,
      welcome,
      dismissWelcome,
      panel,
      open: openPanel,
      close,
      notice,
      notify,
      query,
      search,
      results,
    }),
    [
      workspace,
      page,
      mobileFocused,
      preferences,
      commit,
      undo,
      redo,
      canUndo,
      canRedo,
      selectPage,
      update,
      restore,
      factoryReset,
      warning,
      welcome,
      dismissWelcome,
      panel,
      openPanel,
      close,
      notice,
      query,
      results,
    ],
  )
}

export type Dashboard = ReturnType<typeof useDashboard>
