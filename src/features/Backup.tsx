import { useEffect, useRef, useState } from 'react'
import { CircleAlert, Download, FileJson, GitMerge, RefreshCw, RotateCcw, Upload } from 'lucide-react'
import { download } from '../ui/download'
import { hasChromeBookmarksApi, syncChromeBookmarks } from '../workspace/chromeBookmarks'
import {
  backupFilename,
  decodeNetscapeBookmarks,
  decodeWorkspace,
  encodeWorkspace,
  isNetscapeBookmarksHtml,
} from '../workspace/codec'
import type { Workspace } from '../workspace/model'
import { mergeWorkspaces, type MergeSummary } from '../workspace/operations'

interface BackupProps {
  workspace: Workspace
  onRestore: (next: Workspace) => void
  onMerge: (summary: MergeSummary) => void
  onExported: () => void
  onReset: () => void
}

type Stage =
  | { step: 'ready'; returnTo?: 'restore' | 'reset'; info?: string }
  | { step: 'reading' | 'exported' | 'syncing' }
  | { step: 'reset' }
  | { step: 'error'; message: string }
  | { step: 'restore'; fileName: string; next: Workspace }

function summary(workspace: Workspace) {
  const boards = workspace.pages.flatMap(page => page.boards)
  const links = boards.reduce((total, board) => total + board.links.length, 0)
  const count = (amount: number, label: string) => amount + ' ' + label + (amount === 1 ? '' : 's')
  return [count(workspace.pages.length, 'page'), count(boards.length, 'board'), count(links, 'link')].join(
    ' · ',
  )
}

function Preview({ fileName, next }: { fileName: string; next: Workspace }) {
  const { wallpaper } = next.preferences
  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex items-center gap-3 rounded-box bg-base-200 p-4">
        <FileJson size={24} className="shrink-0 text-primary" />
        <div className="min-w-0">
          <h3 className="font-semibold wrap-anywhere" dir="auto">
            {fileName}
          </h3>
          <p className="mt-1 text-xs text-base-content/65">{summary(next)}</p>
        </div>
      </div>
      <p>Restoring this file will replace your current pages, bookmarks and settings.</p>
      {wallpaper.startsWith('https://') && (
        <p className="rounded-field bg-warning/10 p-3 text-xs leading-relaxed wrap-anywhere">
          This backup uses an online wallpaper. Vesper will show Dusk until you choose a local image.
        </p>
      )}
    </div>
  )
}

export function Backup({ workspace, onRestore, onMerge, onExported, onReset }: BackupProps) {
  const [stage, setStage] = useState<Stage>({ step: 'ready' })
  const fileInput = useRef<HTMLInputElement>(null)
  const mergeInput = useRef<HTMLInputElement>(null)
  const requestId = useRef(0)
  const mounted = useRef(true)
  const reading = stage.step === 'reading' || stage.step === 'syncing'
  const canSyncChrome = hasChromeBookmarksApi()

  async function mergeFileDirect(file: File) {
    const id = ++requestId.current
    if (file.size > 16 * 1024 * 1024) {
      setStage({ step: 'error', message: 'Choose a bookmarks file up to 16 MB.' })
      return
    }
    setStage({ step: 'reading' })
    try {
      const raw = await file.text()
      const isHtml = /\.html?$/i.test(file.name) || isNetscapeBookmarksHtml(raw)
      const incoming = isHtml
        ? decodeNetscapeBookmarks(raw, workspace.preferences)
        : decodeWorkspace(JSON.parse(raw) as unknown, workspace.preferences)
      if (!mounted.current || id !== requestId.current) return
      const result = mergeWorkspaces(workspace, incoming)
      if (result.addedLinks === 0 && result.addedBoards === 0 && result.addedPages === 0) {
        setStage({
          step: 'ready',
          info:
            result.skippedDuplicates > 0
              ? `Already up to date (${result.skippedDuplicates} duplicates skipped).`
              : 'No new bookmarks found in this file.',
        })
        return
      }
      onMerge(result)
    } catch (error) {
      if (!mounted.current || id !== requestId.current) return
      setStage({
        step: 'error',
        message:
          error instanceof SyntaxError
            ? 'Invalid file. Choose a Chrome HTML bookmarks export or Vesper JSON.'
            : error instanceof Error
              ? error.message
              : 'Could not merge this file.',
      })
    }
  }

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  function exportFile() {
    requestId.current++
    try {
      const blob = new Blob([encodeWorkspace(workspace)], { type: 'application/json' })
      download(blob, backupFilename())
      onExported()
      setStage({ step: 'exported' })
    } catch {
      setStage({
        step: 'error',
        message: 'Could not download the backup. Check your browser settings and try again.',
      })
    }
  }

  async function syncFromChrome() {
    const id = ++requestId.current
    setStage({ step: 'syncing' })
    try {
      const result = await syncChromeBookmarks(workspace)
      if (!mounted.current || id !== requestId.current) return
      if (result.addedLinks === 0 && result.addedBoards === 0 && result.addedPages === 0) {
        setStage({
          step: 'ready',
          info:
            result.scannedLinks === 0
              ? 'Chrome returned 0 bookmarks in this browser profile.'
              : `Scanned ${result.scannedLinks} Chrome bookmarks. All ${result.skippedDuplicates} are already on this page.`,
        })
        return
      }
      onMerge(result)
    } catch (error) {
      if (!mounted.current || id !== requestId.current) return
      setStage({
        step: 'error',
        message: error instanceof Error ? error.message : 'Could not sync Chrome bookmarks.',
      })
    }
  }

  async function previewFile(file: File) {
    const id = ++requestId.current
    if (file.size > 16 * 1024 * 1024) {
      setStage({ step: 'error', message: 'Choose a backup file up to 16 MB.' })
      return
    }
    setStage({ step: 'reading' })
    try {
      const raw = await file.text()
      const isHtml = /\.html?$/i.test(file.name) || isNetscapeBookmarksHtml(raw)
      const next = isHtml
        ? decodeNetscapeBookmarks(raw, workspace.preferences)
        : decodeWorkspace(JSON.parse(raw) as unknown, workspace.preferences)
      if (!mounted.current || id !== requestId.current) return
      setStage({ step: 'restore', fileName: file.name, next })
    } catch (error) {
      if (!mounted.current || id !== requestId.current) return
      const message =
        error instanceof SyntaxError
          ? 'Invalid JSON. Choose a Vesper backup or LumiList export.'
          : error instanceof Error
            ? error.message
            : 'Could not read this backup.'
      setStage({ step: 'error', message })
    }
  }

  if (stage.step === 'restore' || stage.step === 'reset') {
    return (
      <div className="space-y-6 text-sm">
        {stage.step === 'restore' ? (
          <Preview fileName={stage.fileName} next={stage.next} />
        ) : (
          <div className="space-y-2">
            <h3 className="font-semibold">Reset this workspace?</h3>
            <p className="text-base-content/65">
              The starter workspace will replace your pages, bookmarks and settings. Export a backup first if
              you want to keep them.
            </p>
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            autoFocus
            className="btn btn-ghost"
            onClick={() => setStage({ step: 'ready', returnTo: stage.step })}
          >
            Cancel
          </button>
          {stage.step === 'restore' ? (
            <>
              <button
                type="button"
                className="btn"
                onClick={() => onMerge(mergeWorkspaces(workspace, stage.next))}
              >
                <GitMerge size={15} /> Merge (add new only)
              </button>
              <button type="button" className="btn btn-primary" onClick={() => onRestore(stage.next)}>
                Restore workspace
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-error" onClick={onReset}>
              Reset
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 text-sm">
      <p className="text-xs font-semibold uppercase tracking-wider text-base-content/50">
        Export &amp; Import Full Backup
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold">Save a copy</h3>
          <p className="mt-1 text-xs text-base-content/65">{summary(workspace)}</p>
          <p className="mt-1 text-xs text-muted">
            The file contains your links, notes and images in plain text. Keep it private.
          </p>
        </div>
        <button type="button" data-focus className="btn btn-primary" onClick={exportFile} disabled={reading}>
          <Download size={16} /> Export JSON
        </button>
      </div>
      <div className="flex flex-col gap-3 border-y border-base-content/10 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold">Restore from backup file</h3>
          <p className="mt-1 text-xs text-base-content/65">
            Preview a Vesper or LumiList JSON backup and restore your full workspace.
          </p>
        </div>
        <input
          hidden
          ref={fileInput}
          type="file"
          accept=".json,.html,.htm,application/json,text/html"
          aria-label="Import JSON file"
          onChange={event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) void previewFile(file)
          }}
        />
        <button
          type="button"
          autoFocus={stage.step === 'ready' && stage.returnTo === 'restore'}
          className="btn"
          onClick={() => fileInput.current?.click()}
          disabled={reading}
        >
          {stage.step === 'reading' ? <span className="loading loading-xs" /> : <Upload size={16} />}
          {stage.step === 'reading' ? 'Reading file…' : 'Import JSON'}
        </button>
      </div>
      <div className="space-y-3 border-b border-base-content/10 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-base-content/50">
          Pull &amp; Merge Bookmarks (No Duplicates)
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold">Merge new bookmarks</h3>
            <p className="mt-1 text-xs text-base-content/65">
              {canSyncChrome
                ? 'Pull directly from Chrome or merge a browser HTML export without touching your existing boards.'
                : 'Merge a browser HTML bookmarks export without replacing your workspace or adding duplicates.'}
            </p>
          </div>
          <input
            hidden
            ref={mergeInput}
            type="file"
            accept=".html,.htm,.json,text/html,application/json"
            aria-label="Merge bookmarks file"
            onChange={event => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (file) void mergeFileDirect(file)
            }}
          />
          <div className="flex shrink-0 flex-wrap gap-2">
            {canSyncChrome && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void syncFromChrome()}
                disabled={reading}
              >
                {stage.step === 'syncing' ? <span className="loading loading-xs" /> : <RefreshCw size={15} />}
                {stage.step === 'syncing' ? 'Syncing…' : 'Sync Chrome'}
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => mergeInput.current?.click()}
              disabled={reading}
            >
              <GitMerge size={15} /> Merge HTML
            </button>
          </div>
        </div>
      </div>
      {stage.step === 'ready' && stage.info && (
        <p role="status" className="text-xs text-success">
          {stage.info}
        </p>
      )}
      {stage.step === 'error' && (
        <p role="alert" className="flex items-start gap-2 text-error">
          <CircleAlert size={16} className="mt-0.5 shrink-0" /> {stage.message}
        </p>
      )}
      {stage.step === 'exported' && (
        <p role="status" className="text-xs text-success">
          Backup download started.
        </p>
      )}
      <button
        type="button"
        autoFocus={stage.step === 'ready' && stage.returnTo === 'reset'}
        className="btn btn-ghost text-error"
        onClick={() => setStage({ step: 'reset' })}
        disabled={reading}
      >
        <RotateCcw size={16} /> Reset workspace
      </button>
    </div>
  )
}
