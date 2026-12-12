import { useRef, useState } from 'react'
import { CircleAlert, Download, FileJson, RotateCcw, Upload } from 'lucide-react'
import { download } from '../ui/download'
import { decodeWorkspace, encodeWorkspace } from '../workspace/codec'
import type { Workspace } from '../workspace/model'
import { IconLookup } from './IconLookup'

interface BackupProps {
  workspace: Workspace
  onRestore: (next: Workspace) => void
  onReset: () => void
}

type Stage =
  | { step: 'ready'; returnTo?: 'restore' | 'reset' }
  | { step: 'reading' | 'exported' }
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
  const wallpaperHost = wallpaper.startsWith('https://') ? new URL(wallpaper).host : ''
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
      {wallpaperHost && (
        <p className="rounded-field bg-warning/10 p-3 text-xs leading-relaxed wrap-anywhere">
          The wallpaper will load from <strong>{wallpaperHost}</strong>.
        </p>
      )}
    </div>
  )
}

export function Backup({ workspace, onRestore, onReset }: BackupProps) {
  const [stage, setStage] = useState<Stage>({ step: 'ready' })
  const fileInput = useRef<HTMLInputElement>(null)
  const reading = stage.step === 'reading'

  function exportFile() {
    try {
      const blob = new Blob([encodeWorkspace(workspace)], { type: 'application/json' })
      download(blob, 'vesper-backup-' + new Date().toISOString().slice(0, 10) + '.json')
      setStage({ step: 'exported' })
    } catch {
      setStage({
        step: 'error',
        message: 'Could not download the backup. Check your browser settings and try again.',
      })
    }
  }

  async function previewFile(file: File) {
    setStage({ step: 'reading' })
    try {
      const data: unknown = JSON.parse(await file.text())
      const next = decodeWorkspace(data, workspace.preferences)
      setStage({ step: 'restore', fileName: file.name, next })
    } catch (error) {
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
          <>
            <Preview fileName={stage.fileName} next={stage.next} />
            <IconLookup
              workspace={stage.next}
              onChange={remoteIcons => {
                const preferences = { ...stage.next.preferences, remoteIcons }
                setStage({ ...stage, next: { ...stage.next, preferences } })
              }}
            />
          </>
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
            <button type="button" className="btn btn-primary" onClick={() => onRestore(stage.next)}>
              Restore workspace
            </button>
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold">Save a copy</h3>
          <p className="mt-1 text-xs text-base-content/65">{summary(workspace)}</p>
        </div>
        <button type="button" data-focus className="btn btn-primary" onClick={exportFile} disabled={reading}>
          <Download size={16} /> Export JSON
        </button>
      </div>
      <div className="flex flex-col gap-3 border-y border-base-content/10 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold">Restore from a file</h3>
          <p className="mt-1 text-xs text-base-content/65">Preview a Vesper or LumiList backup.</p>
        </div>
        <input
          hidden
          ref={fileInput}
          type="file"
          accept=".json,application/json"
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
          {reading ? <span className="loading loading-xs" /> : <Upload size={16} />}
          {reading ? 'Reading file…' : 'Import JSON'}
        </button>
      </div>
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
