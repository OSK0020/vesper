import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import type { Board, Bookmark, Page, Preferences, Workspace } from './model'
import { loadWorkspace, saveWorkspace, storageKey } from './storage'
import { sample } from './sample'
import { pageResults } from './search'
import { pageById } from './operations'

export type Editor =
  | { kind: 'link'; board?: Board; link?: Bookmark }
  | { kind: 'board'; board?: Board }
  | { kind: 'page'; page?: Page }

type Panel = Editor | { kind: 'settings' | 'backup' | 'share' | 'commands' }
type Notice = { message: string; previous?: Workspace }

export function useDashboard() {
  const [{ workspace, error }, setLoaded] = useState(() => loadWorkspace(sample))
  const [blocked, setBlocked] = useState(!!error)
  const [warning, setWarning] = useState(error)
  const [panel, open] = useState<Panel | null>(null)
  const [query, search] = useState('')
  const [notice, notify] = useState<Notice | null>(null)
  const page = pageById(workspace, workspace.activePageId)
  const { preferences } = workspace
  const results = useMemo(() => pageResults(page, query), [page, query])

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
      setBlocked(true)
      setWarning(fresh.error ?? 'Another tab changed this workspace. Reload to see its changes.')
      return
    }
    setLoaded(fresh)
  })

  useEffect(() => {
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [])

  function commit(next: Workspace, message?: string, replace = false) {
    if (!replace && next === workspace) return
    setLoaded({ workspace: next })
    if (!message) notify(null)
    else notify(replace ? { message } : { message, previous: workspace })
    if (blocked && !replace) return
    try {
      saveWorkspace(next)
      setBlocked(false)
      setWarning(undefined)
    } catch {
      setWarning('Browser storage is full or unavailable. Export a backup to keep your changes.')
    }
  }

  function close() {
    open(null)
  }

  function selectPage(id: string, boardId?: string) {
    search('')
    close()
    if (id !== page.id) commit({ ...workspace, activePageId: id })
    if (boardId) {
      requestAnimationFrame(() => {
        const board = document.getElementById('board-' + boardId)
        board?.focus({ preventScroll: true })
        board?.scrollIntoView({ block: 'center', behavior: 'instant' })
      })
    }
  }

  function update(changes: Partial<Preferences>) {
    commit({ ...workspace, preferences: { ...preferences, ...changes } })
  }

  function restore(next = sample) {
    commit(next, next === sample ? 'Workspace reset' : 'Workspace restored', true)
    search('')
    close()
  }

  return {
    workspace,
    page,
    preferences,
    commit,
    selectPage,
    update,
    restore,
    warning,
    panel,
    open,
    close,
    notice,
    notify,
    query,
    search,
    results,
  }
}

export type Dashboard = ReturnType<typeof useDashboard>
