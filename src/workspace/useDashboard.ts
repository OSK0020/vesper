import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { LinkDraft } from './capture'
import type { Board, Bookmark, Page, Preferences, Workspace } from './model'
import { loadWorkspace, markGuideSeen, saveWorkspace, shouldShowWelcomeGuide, storageKey } from './storage'
import { sample } from './sample'
import { pageResults } from './search'
import { pageById } from './operations'

export type Editor =
  | { kind: 'link'; board?: Board; link?: Bookmark; draft?: LinkDraft }
  | { kind: 'board'; board?: Board }
  | { kind: 'page'; page?: Page }

type Panel = Editor | { kind: 'settings' | 'backup' | 'share' | 'commands' | 'guide' }
type Notice = { message: string; previous?: Workspace }

const maxHistory = 30

export function useDashboard() {
  const [{ workspace, error }, setLoaded] = useState(() => loadWorkspace(sample))
  const [blocked, setBlocked] = useState(!!error)
  const [warning, setWarning] = useState(error)
  const [panel, open] = useState<Panel | null>(null)
  const [query, search] = useState('')
  const [notice, notify] = useState<Notice | null>(null)
  const [welcome, setWelcome] = useState(() => shouldShowWelcomeGuide())
  const [history, setHistory] = useState<{ past: Workspace[]; future: Workspace[] }>({
    past: [],
    future: [],
  })
  const page = pageById(workspace, workspace.activePageId)
  const { preferences } = workspace
  const results = useMemo(() => pageResults(page, query), [page, query])
  const state = useRef({ workspace, page, preferences, blocked, history })

  useLayoutEffect(() => {
    state.current = { workspace, page, preferences, blocked, history }
  }, [workspace, page, preferences, blocked, history])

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
      page: pageById(next, next.activePageId),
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

  const canUndo = history.past.length > 0
  const canRedo = history.future.length > 0

  return useMemo(
    () => ({
      workspace,
      page,
      preferences,
      commit,
      undo,
      redo,
      canUndo,
      canRedo,
      selectPage,
      update,
      restore,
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
      preferences,
      commit,
      undo,
      redo,
      canUndo,
      canRedo,
      selectPage,
      update,
      restore,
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
