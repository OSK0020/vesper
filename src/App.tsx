import { lazy, Suspense, useEffect, useEffectEvent, useRef } from 'react'
import { Check, Compass, Database, File, LayoutGrid, Link2, Settings2, Share2, Undo2, X } from 'lucide-react'
import { Backdrop } from './features/Backdrop'
import { Header, Masthead } from './features/Header'
import { Boards } from './features/Boards'
import { Dialog } from './ui/Dialog'
import { parseCaptureUrl, parsePastedUrl } from './workspace/capture'
import { useDashboard, type Dashboard } from './workspace/useDashboard'

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  )
}

const loadBackup = () => import('./features/Backup')
const loadShareCard = () => import('./features/ShareCard')
const loadSettings = () => import('./features/Settings')
const loadCommands = () => import('./features/Commands')
const loadEditors = () => import('./features/Editors')
const loadGuide = () => import('./features/Guide')

const Backup = lazy(() => loadBackup().then(m => ({ default: m.Backup })))
const ShareCard = lazy(() => loadShareCard().then(m => ({ default: m.ShareCard })))
const Settings = lazy(() => loadSettings().then(m => ({ default: m.Settings })))
const Commands = lazy(() => loadCommands().then(m => ({ default: m.Commands })))
const Editors = lazy(() => loadEditors().then(m => ({ default: m.Editors })))
const Guide = lazy(() => loadGuide().then(m => ({ default: m.Guide })))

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
    guide: Compass,
  }
  const titles = {
    commands: 'Command palette',
    backup: 'Backup and restore',
    share: 'Share card',
    settings: 'Settings',
    guide: 'Welcome to Vesper',
    board: panel.kind === 'board' && panel.board ? 'Edit board' : 'New board',
    link: panel.kind === 'link' && panel.link ? 'Edit link' : 'Add link',
    page: panel.kind === 'page' && panel.page ? 'Edit page' : 'New page',
  }
  return (
    <Suspense fallback={null}>
      <Dialog key={panel.kind} title={titles[panel.kind]} onClose={close} icon={icons[panel.kind]}>
        {panel.kind === 'commands' && <Commands dashboard={dashboard} />}
        {panel.kind === 'settings' && <Settings dashboard={dashboard} />}
        {panel.kind === 'backup' && (
          <Backup workspace={workspace} onRestore={restore} onReset={() => restore()} />
        )}
        {panel.kind === 'share' && <ShareCard page={page} />}
        {panel.kind === 'guide' && <Guide dashboard={dashboard} />}
        {(panel.kind === 'link' || panel.kind === 'board' || panel.kind === 'page') && (
          <Editors dashboard={dashboard} editor={panel} />
        )}
      </Dialog>
    </Suspense>
  )
}

export default function App() {
  const dashboard = useDashboard()
  const {
    workspace,
    panel,
    preferences,
    open,
    notice,
    notify,
    undo,
    redo,
    canUndo,
    canRedo,
    selectPage,
    update,
    warning,
    welcome,
    dismissWelcome,
  } = dashboard
  const input = useRef<HTMLInputElement>(null)

  const shortcut = useEffectEvent((e: KeyboardEvent) => {
    if (e.isComposing || e.defaultPrevented) return
    const command = e.ctrlKey || e.metaKey
    const key = e.key.toLowerCase()
    const typing = isEditableTarget(e.target) || document.activeElement === input.current

    if (key === 'k' && command) {
      e.preventDefault()
      if (!panel || panel.kind === 'commands') open(panel ? null : { kind: 'commands' })
      return
    }
    if (panel || typing) return

    if (command && !e.altKey) {
      if (key === 'z' && !e.shiftKey && canUndo) {
        e.preventDefault()
        undo()
      } else if (((key === 'z' && e.shiftKey) || (key === 'y' && !e.shiftKey)) && canRedo) {
        e.preventDefault()
        redo()
      }
      return
    }

    if (e.altKey) return

    if (e.key === '/') {
      e.preventDefault()
      input.current?.focus()
    } else if (e.key === '?') {
      e.preventDefault()
      open({ kind: 'guide' })
    } else if (key === 'n') {
      e.preventDefault()
      open({ kind: 'link' })
    } else if (key === 'p') {
      e.preventDefault()
      update({ privacy: !preferences.privacy })
    } else if (e.key >= '1' && e.key <= '9') {
      const targetPage = workspace.pages[Number(e.key) - 1]
      if (targetPage) {
        e.preventDefault()
        selectPage(targetPage.id)
      }
    }
  })

  const pasted = useEffectEvent((e: ClipboardEvent) => {
    if (panel || isEditableTarget(e.target) || document.activeElement === input.current) return
    const draft = parsePastedUrl(e.clipboardData?.getData('text/plain') ?? '')
    if (!draft) return
    e.preventDefault()
    open({ kind: 'link', draft })
  })

  useEffect(() => {
    document.addEventListener('keydown', shortcut)
    document.addEventListener('paste', pasted)
    return () => {
      document.removeEventListener('keydown', shortcut)
      document.removeEventListener('paste', pasted)
    }
  }, [])

  // Capture quick-add links opened from a Chrome extension, bookmarklet or share sheet.
  useEffect(() => {
    const draft = parseCaptureUrl(window.location.search, window.location.hash)
    if (!draft) return
    window.history.replaceState(null, '', window.location.pathname)
    open({ kind: 'link', draft })
  }, [open])

  // Preload panel chunks when the browser is idle so dialogs open immediately even offline.
  useEffect(() => {
    const preload = () => {
      void Promise.allSettled([
        loadEditors(),
        loadCommands(),
        loadSettings(),
        loadBackup(),
        loadShareCard(),
        loadGuide(),
      ])
    }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(preload)
      return () => window.cancelIdleCallback(id)
    }
    const timer = window.setTimeout(preload, 400)
    return () => window.clearTimeout(timer)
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
            <button aria-keyshortcuts="Control+Z Meta+Z" onClick={undo}>
              <Undo2 size={15} /> Undo
            </button>
          )}
          <button className="tool" aria-label="Dismiss" onClick={() => notify(null)}>
            <X size={16} />
          </button>
        </div>
      )}
      {!notice && welcome && !panel && (
        <div className="notification" role="status">
          <span className="success-icon">
            <Compass size={15} strokeWidth={2.4} />
          </span>
          First time here?
          <button type="button" onClick={() => open({ kind: 'guide' })}>
            Quick guide
          </button>
          <button className="tool" aria-label="Dismiss welcome" onClick={dismissWelcome}>
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
