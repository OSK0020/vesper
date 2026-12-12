import { useEffect, useEffectEvent, useRef } from 'react'
import { Check, Database, File, LayoutGrid, Link2, Settings2, Share2, Undo2, X } from 'lucide-react'
import { Backdrop } from './features/Backdrop'
import { Header, Masthead } from './features/Header'
import { Boards } from './features/Boards'
import { Backup } from './features/Backup'
import { ShareCard } from './features/ShareCard'
import { Settings } from './features/Settings'
import { Commands } from './features/Commands'
import { Editors } from './features/Editors'
import { Dialog } from './ui/Dialog'
import { useDashboard, type Dashboard } from './workspace/useDashboard'

function Panels({ dashboard }: { dashboard: Dashboard }) {
  const { panel, workspace, page, close, restore } = dashboard
  if (!panel) return null
  const icons = {
    commands: undefined,
    backup: Database,
    settings: Settings2,
    page: File,
    board: LayoutGrid,
    link: Link2,
    share: Share2,
  }
  const titles = {
    commands: 'Command palette',
    backup: 'Backup and restore',
    share: 'Share card',
    settings: 'Settings',
    board: panel.kind === 'board' && panel.board ? 'Edit board' : 'New board',
    link: panel.kind === 'link' && panel.link ? 'Edit link' : 'Add link',
    page: panel.kind === 'page' && panel.page ? 'Edit page' : 'New page',
  }
  return (
    <Dialog key={panel.kind} title={titles[panel.kind]} onClose={close} icon={icons[panel.kind]}>
      {panel.kind === 'commands' && <Commands dashboard={dashboard} />}
      {panel.kind === 'settings' && <Settings dashboard={dashboard} />}
      {panel.kind === 'backup' && (
        <Backup workspace={workspace} onRestore={restore} onReset={() => restore()} />
      )}
      {panel.kind === 'share' && <ShareCard page={page} />}
      {(panel.kind === 'link' || panel.kind === 'board' || panel.kind === 'page') && (
        <Editors dashboard={dashboard} editor={panel} />
      )}
    </Dialog>
  )
}

export default function App() {
  const dashboard = useDashboard()
  const { panel, preferences, open, notice, notify, commit, warning } = dashboard
  const input = useRef<HTMLInputElement>(null)

  const shortcut = useEffectEvent((e: KeyboardEvent) => {
    if (e.isComposing || e.defaultPrevented) return
    const command = e.ctrlKey || e.metaKey
    if (e.key.toLowerCase() === 'k' && command) {
      e.preventDefault()
      if (!panel || panel.kind === 'commands') open(panel ? null : { kind: 'commands' })
    } else if (
      !panel &&
      notice?.previous &&
      command &&
      !e.shiftKey &&
      !e.altKey &&
      e.key.toLowerCase() === 'z' &&
      document.activeElement !== input.current
    ) {
      e.preventDefault()
      commit(notice.previous)
    } else if (
      !panel &&
      e.key === '/' &&
      !e.metaKey &&
      !e.ctrlKey &&
      document.activeElement !== input.current
    ) {
      e.preventDefault()
      input.current?.focus()
    }
  })

  useEffect(() => {
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [])

  return (
    <div className="workspace" data-glass={preferences.glassMode} data-privacy={preferences.privacy}>
      <Backdrop preferences={preferences} />
      <Header dashboard={dashboard} />
      <main>
        <Masthead dashboard={dashboard} input={input} />
        {warning && (
          <div role="alert" className="warning">
            <span>{warning} Changes are temporary.</span>
            <button className="btn btn-sm" onClick={() => open({ kind: 'backup' })}>
              Backup and restore
            </button>
          </div>
        )}
        <Boards dashboard={dashboard} />
      </main>
      <Panels dashboard={dashboard} />
      {notice && (
        <div className="notification" role="status">
          <span className="success-icon">
            <Check size={15} strokeWidth={2.6} />
          </span>
          {notice.message}
          {notice.previous && (
            <button
              aria-keyshortcuts="Control+Z Meta+Z"
              onClick={() => notice.previous && commit(notice.previous)}
            >
              <Undo2 size={15} /> Undo
            </button>
          )}
          <button className="tool" aria-label="Dismiss" onClick={() => notify(null)}>
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
