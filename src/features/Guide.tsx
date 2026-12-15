import { useState } from 'react'
import {
  BookmarkPlus,
  Check,
  Compass,
  Database,
  Eraser,
  Keyboard,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { buildBookmarklet } from '../workspace/capture'
import { hasChromeBookmarksApi, syncChromeBookmarks } from '../workspace/chromeBookmarks'
import { uid } from '../workspace/model'
import type { Dashboard } from '../workspace/useDashboard'

const steps = [
  {
    icon: Compass,
    heading: 'Your private bookmark workspace',
    body: 'Organize links into pages and boards, switch between Grid and List views, and drag links or boards to reorder them. Everything stays locally in your browser with zero tracking.',
    tips: [
      'Click any page tab at the top or press 1 to 9 to switch collections.',
      'Drag a board header to move columns, or drag any link between boards.',
      'Enable Privacy blur anytime to hide link titles until hover or focus.',
    ],
  },
  {
    icon: Keyboard,
    heading: 'Fast shortcuts & instant paste',
    body: 'Save and navigate without lifting your hands from the keyboard.',
    tips: [
      'Paste any https:// link (Ctrl+V) anywhere on the dashboard to add it right away.',
      'Press N to add a link, / to filter the page, P for Privacy blur, or Ctrl+K for commands.',
      'Undo up to 30 edits with Ctrl+Z and redo with Ctrl+Shift+Z. Press ? anytime for this guide.',
    ],
  },
  {
    icon: Database,
    heading: 'Import, sync & protect your bookmarks',
    body: 'Bring your existing bookmarks in seconds and keep a safe local copy.',
    tips: [
      'Inside the Chrome Extension, pull all Chrome bookmark folders in 1 click without duplicates.',
      'On any browser, merge Chrome, Edge, Firefox, or Safari HTML exports, or transfer between phone and PC with Sync Link / QR.',
      'Turn on Backup reminders in Settings -> Backup & Sync so Vesper reminds you to save a local JSON copy.',
    ],
  },
  {
    icon: Sparkles,
    heading: 'Save from any website',
    body: 'Press Alt+Shift+V (or click the extension icon) on any webpage to save it directly into Vesper.',
    tips: [
      'Normal Ctrl+T new tabs stay untouched. Vesper stays open as a single pinned tab.',
      'On the web without the extension, copy the Quick-Add Bookmarklet below to clip pages in one click.',
      'Customize themes (including Super Dark), density, contrast, and language anytime in Settings.',
    ],
  },
] as const

export function Guide({ dashboard, onStartTour }: { dashboard: Dashboard; onStartTour?: () => void }) {
  const { workspace, open, close, commit, notify } = dashboard
  const [index, setIndex] = useState(0)
  const [copied, setCopied] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const canDirectSync = hasChromeBookmarksApi()
  const current = steps[index] ?? steps[0]
  const Icon = current.icon
  const last = index === steps.length - 1

  function copyBookmarklet() {
    const code = buildBookmarklet(window.location.origin)
    void navigator.clipboard
      ?.writeText(code)
      .then(() => {
        setCopied(true)
        notify({ message: 'Copied Quick-Add bookmarklet to clipboard' })
      })
      .catch(() => notify({ message: 'Could not access clipboard' }))
  }

  async function importChromeNow() {
    setSyncing(true)
    setSyncMessage(null)
    try {
      const result = await syncChromeBookmarks(workspace)
      const nowIso = new Date().toISOString()
      if (result.addedLinks === 0 && result.addedBoards === 0 && result.addedPages === 0) {
        setSyncMessage(
          result.scannedLinks === 0
            ? 'Chrome returned 0 bookmarks in this browser profile.'
            : `All ${result.scannedLinks} Chrome bookmarks are already in Vesper.`,
        )
        setSyncing(false)
        return
      }
      const label = `Imported ${result.addedLinks} Chrome ${result.addedLinks === 1 ? 'bookmark' : 'bookmarks'}`
      commit(
        { ...result.workspace, preferences: { ...result.workspace.preferences, lastChromeSyncAt: nowIso } },
        label,
      )
      setSyncing(false)
      close()
    } catch (error) {
      setSyncing(false)
      setSyncMessage(error instanceof Error ? error.message : 'Could not read Chrome bookmarks.')
    }
  }

  function startBlankWorkspace() {
    const emptyId = uid()
    commit(
      {
        activePageId: emptyId,
        preferences: workspace.preferences,
        pages: [{ id: emptyId, name: 'Home', icon: 'home', boards: [] }],
      },
      'Started with a blank page',
    )
    close()
  }

  return (
    <div className="space-y-5 text-sm">
      <div className="flex items-start gap-3 rounded-box bg-base-200 p-4">
        <Icon size={22} className="mt-0.5 shrink-0 text-primary" />
        <div className="space-y-1">
          <p className="text-xs text-base-content/65">
            Step {index + 1} of {steps.length}
          </p>
          <h3 className="font-semibold">{current.heading}</h3>
          <p className="text-xs leading-relaxed text-base-content/75">{current.body}</p>
        </div>
      </div>

      <ul className="space-y-2 text-xs leading-relaxed text-base-content/80">
        {current.tips.map(tip => (
          <li key={tip} className="flex items-start gap-2">
            <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
            <span>{tip}</span>
          </li>
        ))}
      </ul>

      {index === 0 && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-2">
            {canDirectSync && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={syncing}
                onClick={() => void importChromeNow()}
              >
                {syncing ? <span className="loading loading-xs" /> : <RefreshCw size={15} />}
                {syncing ? 'Importing…' : 'Import Chrome bookmarks'}
              </button>
            )}
            {onStartTour && (
              <button type="button" className="btn btn-sm" onClick={onStartTour}>
                <Compass size={15} /> Start live tour
              </button>
            )}
            <button type="button" className="btn btn-sm btn-ghost" onClick={startBlankWorkspace}>
              <Eraser size={15} /> Start with blank page
            </button>
          </div>
          {syncMessage && (
            <p role="status" className="text-xs text-base-content/75">
              {syncMessage}
            </p>
          )}
        </div>
      )}

      {index === 2 && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-sm" onClick={() => open({ kind: 'backup' })}>
            <Database size={15} /> Open Backup &amp; Import
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => open({ kind: 'sync' })}>
            Sync Link / QR
          </button>
        </div>
      )}

      {index === 3 && (
        <div className="space-y-3">
          <button type="button" className="btn btn-sm" onClick={copyBookmarklet}>
            {copied ? <Check size={15} /> : <BookmarkPlus size={15} />}
            {copied ? 'Bookmarklet copied' : 'Copy Quick-Add bookmarklet'}
          </button>
          <div className="flex items-start gap-2.5 rounded-box bg-base-200 p-3 text-xs leading-relaxed text-base-content/70">
            <ShieldAlert size={16} className="mt-0.5 shrink-0 text-warning" />
            <p>
              <strong>Local-only &amp; Disclaimer:</strong> Vesper is open-source software (MIT) provided as-is
              without warranty. Your bookmarks are stored locally in this browser with no cloud server. Export
              local JSON backups regularly.{' '}
              <a
                href="https://github.com/OSK0020/vesper/blob/main/PRIVACY.md"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-base-content"
              >
                Privacy &amp; Legal
              </a>
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-2">
        <button
          type="button"
          className="btn btn-ghost"
          disabled={index === 0}
          onClick={() => setIndex(step => Math.max(0, step - 1))}
        >
          Back
        </button>
        <div className="flex items-center gap-2">
          {!last && (
            <button type="button" className="btn btn-ghost" onClick={close}>
              Skip
            </button>
          )}
          <button
            type="button"
            data-focus
            className="btn btn-primary"
            onClick={() => (last ? close() : setIndex(step => Math.min(steps.length - 1, step + 1)))}
          >
            {last ? 'Get started' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}
