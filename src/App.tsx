import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react'
import {
  Check,
  Compass,
  Database,
  Download,
  File,
  LayoutGrid,
  Link2,
  QrCode,
  RefreshCw,
  Settings2,
  Share2,
  Undo2,
  X,
} from 'lucide-react'
import { Backdrop } from './features/Backdrop'
import { Header, Masthead } from './features/Header'
import { Boards } from './features/Boards'
import { setLanguagePreference, useT } from './i18n'
import { Dialog } from './ui/Dialog'
import { download } from './ui/download'
import { setOnlineFaviconsEnabled, syncOnlineFaviconsInitial } from './ui/onlineFavicon'
import { parseCaptureUrl, parsePastedUrl } from './workspace/capture'
import { hasChromeBookmarksApi, syncChromeBookmarks } from './workspace/chromeBookmarks'
import { backupFilename, encodeWorkspace, isBackupDue, isChromeSyncDue } from './workspace/codec'
import { mergeWorkspaces, type MergeSummary } from './workspace/operations'
import { decodeSyncToken, extractSyncToken } from './workspace/syncLink'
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
const loadTour = () => import('./features/Tour')
const loadSyncQr = () => import('./features/SyncQr')

const Backup = lazy(() => loadBackup().then(m => ({ default: m.Backup })))
const ShareCard = lazy(() => loadShareCard().then(m => ({ default: m.ShareCard })))
const Settings = lazy(() => loadSettings().then(m => ({ default: m.Settings })))
const Commands = lazy(() => loadCommands().then(m => ({ default: m.Commands })))
const Editors = lazy(() => loadEditors().then(m => ({ default: m.Editors })))
const Guide = lazy(() => loadGuide().then(m => ({ default: m.Guide })))
const Tour = lazy(() => loadTour().then(m => ({ default: m.Tour })))
const SyncQr = lazy(() => loadSyncQr().then(m => ({ default: m.SyncQr })))

function Panels({
  dashboard,
  onStartTour,
  onMerge,
  onExported,
}: {
  dashboard: Dashboard
  onStartTour: () => void
  onMerge: (summary: MergeSummary) => void
  onExported: () => void
}) {
  const { panel, workspace, page, close, restore } = dashboard
  const t = useT()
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
    sync: QrCode,
  }
  const titles = {
    commands: t('commandPalette'),
    backup: t('backupAndRestore'),
    share: t('shareCard'),
    settings: t('settings'),
    guide: t('welcomeTitle'),
    sync: t('syncDevicesTitle'),
    board: panel.kind === 'board' && panel.board ? t('editBoard') : t('newBoard'),
    link: panel.kind === 'link' && panel.link ? t('editLink') : t('addLink'),
    page: panel.kind === 'page' && panel.page ? 'Edit page' : t('newPage'),
  }
  return (
    <Suspense fallback={null}>
      <Dialog key={panel.kind} title={titles[panel.kind]} onClose={close} icon={icons[panel.kind]}>
        {panel.kind === 'commands' && <Commands dashboard={dashboard} onStartTour={onStartTour} />}
        {panel.kind === 'settings' && <Settings dashboard={dashboard} onStartTour={onStartTour} />}
        {panel.kind === 'backup' && (
          <Backup
            workspace={workspace}
            onRestore={restore}
            onMerge={onMerge}
            onExported={onExported}
            onReset={() => restore()}
          />
        )}
        {panel.kind === 'share' && <ShareCard page={page} />}
        {panel.kind === 'guide' && <Guide dashboard={dashboard} onStartTour={onStartTour} />}
        {panel.kind === 'sync' && <SyncQr workspace={workspace} activePage={page} onMerge={onMerge} />}
        {(panel.kind === 'link' || panel.kind === 'board' || panel.kind === 'page') && (
          <Editors
            key={
              panel.kind === 'link' && panel.draft
                ? `link:${panel.draft.url}:${panel.draft.title ?? ''}`
                : panel.kind
            }
            dashboard={dashboard}
            editor={panel}
          />
        )}
      </Dialog>
    </Suspense>
  )
}

export default function App() {
  const dashboard = useDashboard()
  const t = useT()
  const {
    workspace,
    panel,
    preferences,
    mobileFocused,
    open,
    close,
    commit,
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
  syncOnlineFaviconsInitial(preferences.onlineFavicons)
  const input = useRef<HTMLInputElement>(null)
  const [tourActive, setTourActive] = useState(false)
  const [backupDismissed, setBackupDismissed] = useState(false)
  const [syncDismissed, setSyncDismissed] = useState(false)
  const backupDue = !backupDismissed && isBackupDue(preferences)
  const chromeSyncDue = !syncDismissed && hasChromeBookmarksApi() && isChromeSyncDue(preferences)

  function startTour() {
    dismissWelcome()
    close()
    setTourActive(true)
  }

  function handleExported() {
    setBackupDismissed(true)
    update({ lastBackupAt: new Date().toISOString() })
  }

  function exportScheduledBackup() {
    try {
      const blob = new Blob([encodeWorkspace(workspace)], { type: 'application/json' })
      download(blob, backupFilename())
      handleExported()
      notify({ message: 'Local backup downloaded' })
    } catch {
      notify({ message: 'Could not download backup' })
    }
  }

  async function runScheduledChromeSync() {
    setSyncDismissed(true)
    const nowIso = new Date().toISOString()
    try {
      const result = await syncChromeBookmarks(workspace)
      if (result.addedLinks === 0 && result.addedBoards === 0 && result.addedPages === 0) {
        update({ lastChromeSyncAt: nowIso })
        notify({
          message:
            result.scannedLinks === 0
              ? 'Chrome returned 0 bookmarks'
              : `Chrome bookmarks up to date (${result.scannedLinks} checked)`,
        })
        return
      }
      const nextWorkspace = {
        ...result.workspace,
        preferences: { ...result.workspace.preferences, lastChromeSyncAt: nowIso },
      }
      const label =
        result.skippedDuplicates > 0
          ? `Synced ${result.addedLinks} new ${result.addedLinks === 1 ? 'bookmark' : 'bookmarks'} from Chrome (${result.skippedDuplicates} already saved)`
          : `Synced ${result.addedLinks} new ${result.addedLinks === 1 ? 'bookmark' : 'bookmarks'} from Chrome`
      commit(nextWorkspace, label)
    } catch {
      notify({ message: 'Could not sync Chrome bookmarks' })
    }
  }

  function handleMerge(summary: MergeSummary) {
    if (summary.addedLinks === 0 && summary.addedBoards === 0 && summary.addedPages === 0) {
      notify({
        message:
          summary.skippedDuplicates > 0
            ? `No new links (${summary.skippedDuplicates} duplicates skipped)`
            : 'No new bookmarks to merge',
      })
      close()
      return
    }
    const label =
      summary.skippedDuplicates > 0
        ? `Merged ${summary.addedLinks} new ${summary.addedLinks === 1 ? 'link' : 'links'} (${summary.skippedDuplicates} duplicates skipped)`
        : `Merged ${summary.addedLinks} new ${summary.addedLinks === 1 ? 'link' : 'links'}`
    commit(summary.workspace, label)
    close()
  }

  const shortcut = useEffectEvent((e: KeyboardEvent) => {
    if (e.isComposing || e.defaultPrevented) return
    const command = e.ctrlKey || e.metaKey
    const key = e.key.toLowerCase()
    const typing = isEditableTarget(e.target) || document.activeElement === input.current

    if ((key === 'k' || e.code === 'KeyK') && command) {
      e.preventDefault()
      if (!panel || panel.kind === 'commands') open(panel ? null : { kind: 'commands' })
      return
    }
    if (panel || typing) return

    if (command && !e.altKey) {
      const isZ = key === 'z' || e.code === 'KeyZ'
      const isY = key === 'y' || e.code === 'KeyY'
      if (isZ && !e.shiftKey && canUndo) {
        e.preventDefault()
        undo()
      } else if (((isZ && e.shiftKey) || (isY && !e.shiftKey)) && canRedo) {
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
    } else if (e.key >= '1' && e.key <= '9' && !mobileFocused) {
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
    setOnlineFaviconsEnabled(preferences.onlineFavicons)
  }, [preferences.onlineFavicons])

  useEffect(() => {
    setLanguagePreference(preferences.language)
  }, [preferences.language])

  useEffect(() => {
    document.addEventListener('keydown', shortcut)
    document.addEventListener('paste', pasted)
    return () => {
      document.removeEventListener('keydown', shortcut)
      document.removeEventListener('paste', pasted)
    }
  }, [])

  // Capture quick-add links (#add=...) and device sync links (#sync=...) from the URL hash.
  const applySyncFromHash = useEffectEvent((token: string) => {
    void decodeSyncToken(token, preferences)
      .then(incoming => {
        const summary = mergeWorkspaces(workspace, incoming)
        handleMerge(summary)
      })
      .catch(() => {
        notify({ message: 'Could not read sync link' })
      })
  })

  useEffect(() => {
    function captureFromLocation() {
      const syncToken = extractSyncToken(window.location.hash)
      if (syncToken) {
        window.history.replaceState(null, '', window.location.pathname)
        applySyncFromHash(syncToken)
        return
      }
      const draft = parseCaptureUrl(window.location.search, window.location.hash)
      if (!draft) return
      window.history.replaceState(null, '', window.location.pathname)
      open({ kind: 'link', draft })
    }
    captureFromLocation()
    window.addEventListener('hashchange', captureFromLocation)
    return () => window.removeEventListener('hashchange', captureFromLocation)
  }, [open])

  // Optional tab-close guard so an accidentally closed workspace prompts before leaving.
  useEffect(() => {
    const active =
      preferences.confirmClose === 'always' ||
      (preferences.confirmClose === 'extension' && window.location.protocol === 'chrome-extension:')
    if (!active) return
    function guardClose(event: BeforeUnloadEvent) {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', guardClose)
    return () => window.removeEventListener('beforeunload', guardClose)
  }, [preferences.confirmClose])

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

  const workspaceStyle: CSSProperties & Record<string, string> = {}
  if (preferences.density === 'custom') {
    workspaceStyle['--custom-row-pad'] = preferences.customRowPadding + 'px'
    workspaceStyle['--custom-card-pad'] = preferences.customCardPadding + 'px'
    workspaceStyle['--custom-font-scale'] = String(preferences.customFontScale / 100)
    workspaceStyle['--radius-surface'] = preferences.customRadius + 'px'
  }
  if (preferences.customAccent) {
    workspaceStyle['--color-primary'] = preferences.customAccent
  }
  if (preferences.customContrast !== 100) {
    workspaceStyle['--custom-contrast'] = preferences.customContrast + '%'
  }
  if (preferences.customBorderOpacity !== 18) {
    workspaceStyle['--custom-border-alpha'] = String(preferences.customBorderOpacity / 100)
  }

  return (
    <div
      className="workspace"
      style={workspaceStyle}
      data-glass={preferences.glassMode}
      data-privacy={preferences.privacy}
      data-super-dark={preferences.superDark}
      data-density={preferences.density}
      data-contrast={preferences.highContrast}
      data-custom-accent={Boolean(preferences.customAccent)}
      data-mono={preferences.monoFont}
      data-domains={preferences.showDomains}
      data-counts={preferences.showCounts}
    >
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
      <Panels
        dashboard={dashboard}
        onStartTour={startTour}
        onMerge={handleMerge}
        onExported={handleExported}
      />
      {tourActive && (
        <Suspense fallback={null}>
          <Tour onClose={() => setTourActive(false)} />
        </Suspense>
      )}
      {notice && (
        <div className="notification" role="status">
          <span className="success-icon">
            <Check size={15} strokeWidth={2.6} />
          </span>
          {notice.message}
          {notice.previous && (
            <button aria-keyshortcuts="Control+Z Meta+Z" onClick={undo}>
              <Undo2 size={15} /> {t('undo')}
            </button>
          )}
          <button className="tool" aria-label={t('dismiss')} onClick={() => notify(null)}>
            <X size={16} />
          </button>
        </div>
      )}
      {!notice && backupDue && !panel && !tourActive && (
        <div className="notification" role="status">
          <span className="success-icon">
            <Download size={15} strokeWidth={2.4} />
          </span>
          {t('backupReminder')}
          <button type="button" onClick={exportScheduledBackup}>
            {t('exportNow')}
          </button>
          <button
            className="tool"
            aria-label="Dismiss backup reminder"
            onClick={() => setBackupDismissed(true)}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {!notice && !backupDue && chromeSyncDue && !panel && !tourActive && (
        <div className="notification" role="status">
          <span className="success-icon">
            <RefreshCw size={15} strokeWidth={2.4} />
          </span>
          {t('chromeSyncReminder')}
          <button type="button" onClick={() => void runScheduledChromeSync()}>
            {t('syncNow')}
          </button>
          <button
            className="tool"
            aria-label="Dismiss Chrome sync reminder"
            onClick={() => setSyncDismissed(true)}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {!notice && !backupDue && !chromeSyncDue && welcome && !panel && !tourActive && (
        <div className="notification" role="status">
          <span className="success-icon">
            <Compass size={15} strokeWidth={2.4} />
          </span>
          {t('firstTimeHere')}
          <button type="button" onClick={() => open({ kind: 'guide' })}>
            {t('quickGuide')}
          </button>
          <button className="tool" aria-label="Dismiss welcome" onClick={dismissWelcome}>
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
