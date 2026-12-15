import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, GitMerge, QrCode, Share2, Smartphone } from 'lucide-react'
import { encode } from 'uqr'
import type { Page, Workspace } from '../workspace/model'
import { mergeWorkspaces, type MergeSummary } from '../workspace/operations'
import {
  buildSyncUrl,
  decodeSyncToken,
  extractSyncToken,
  MAX_QR_URL_LENGTH,
  resolveSyncOrigin,
} from '../workspace/syncLink'

interface SyncQrProps {
  workspace: Workspace
  activePage: Page
  onMerge: (summary: MergeSummary) => void
}

export function SyncQr({ workspace, activePage, onMerge }: SyncQrProps) {
  const [scope, setScope] = useState<'page' | 'all'>('page')
  const [syncUrl, setSyncUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [pasteValue, setPasteValue] = useState('')
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [qrMatrix, setQrMatrix] = useState<{ size: number; path: string } | null>(null)

  const targetPages = useMemo(
    () => (scope === 'page' ? [activePage] : workspace.pages),
    [scope, activePage, workspace.pages],
  )
  const linkCount = targetPages.reduce(
    (sum, page) => sum + page.boards.reduce((count, board) => count + board.links.length, 0),
    0,
  )

  useEffect(() => {
    let active = true
    void buildSyncUrl(targetPages, resolveSyncOrigin()).then(url => {
      if (!active) return
      setSyncUrl(url)
      if (url.length <= MAX_QR_URL_LENGTH) {
        try {
          const result = encode(url, { ecc: 'L', border: 2 })
          const parts: string[] = []
          for (let y = 0; y < result.size; y++) {
            const row = result.data[y]
            if (!row) continue
            for (let x = 0; x < result.size; x++) {
              if (row[x]) parts.push(`M${x},${y}h1v1h-1z`)
            }
          }
          setQrMatrix({ size: result.size, path: parts.join('') })
        } catch {
          setQrMatrix(null)
        }
      } else {
        setQrMatrix(null)
      }
    })
    return () => {
      active = false
    }
  }, [targetPages])

  async function copyLink() {
    if (!syncUrl) return
    try {
      await navigator.clipboard.writeText(syncUrl)
      setCopied(true)
      setStatus({ kind: 'ok', text: `Copied sync link (${linkCount} links).` })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      try {
        const area = document.createElement('textarea')
        area.value = syncUrl
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        document.execCommand('copy')
        document.body.removeChild(area)
        setCopied(true)
        setStatus({ kind: 'ok', text: `Copied sync link (${linkCount} links).` })
        setTimeout(() => setCopied(false), 2000)
      } catch {
        setStatus({ kind: 'error', text: 'Could not copy to clipboard.' })
      }
    }
  }

  async function nativeShare() {
    if (!syncUrl || typeof navigator.share !== 'function') return
    try {
      await navigator.share({
        title: 'Vesper Sync Link',
        text: 'Open on your other device to merge bookmarks into Vesper.',
        url: syncUrl,
      })
    } catch {
      // User dismissed share sheet.
    }
  }

  async function applyPastedLink() {
    const raw = pasteValue.trim()
    if (!raw) return
    try {
      const hashIndex = raw.indexOf('#')
      const hash = hashIndex >= 0 ? raw.slice(hashIndex) : raw.startsWith('sync=') ? '#' + raw : '#sync=' + raw
      const token = extractSyncToken(hash)
      if (!token) throw new Error('Paste a valid Vesper #sync= link.')
      const incoming = await decodeSyncToken(token, workspace.preferences)
      const summary = mergeWorkspaces(workspace, incoming)
      if (summary.addedLinks === 0 && summary.addedBoards === 0 && summary.addedPages === 0) {
        setStatus({
          kind: 'ok',
          text: `Already up to date (${summary.skippedDuplicates} duplicates skipped).`,
        })
        return
      }
      onMerge(summary)
    } catch (error) {
      setStatus({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not read sync link.',
      })
    }
  }

  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-base-content/75">
          <Smartphone size={15} />
          <span>
            {scope === 'page' ? activePage.name : `${workspace.pages.length} pages`} · {linkCount}{' '}
            {linkCount === 1 ? 'link' : 'links'}
          </span>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-base-200 p-1 text-xs">
          <button
            type="button"
            className={scope === 'page' ? 'btn btn-xs btn-primary' : 'btn btn-xs btn-ghost'}
            onClick={() => setScope('page')}
          >
            This page
          </button>
          <button
            type="button"
            className={scope === 'all' ? 'btn btn-xs btn-primary' : 'btn btn-xs btn-ghost'}
            onClick={() => setScope('all')}
          >
            All pages
          </button>
        </div>
      </div>

      {qrMatrix ? (
        <div className="flex flex-col items-center gap-2 rounded-box bg-base-200 p-4">
          <div className="w-52 max-w-full overflow-hidden rounded-lg bg-white p-2 shadow-sm">
            <svg
              viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
              className="block h-auto w-full"
              role="img"
              aria-label="Sync QR code"
            >
              <rect width={qrMatrix.size} height={qrMatrix.size} fill="#ffffff" />
              <path d={qrMatrix.path} fill="#101123" />
            </svg>
          </div>
          <p className="text-center text-xs text-base-content/65">
            Scan with your phone camera to open Vesper and merge without duplicates.
          </p>
        </div>
      ) : (
        <div className="flex items-start gap-2.5 rounded-box bg-base-200 p-3.5 text-xs text-base-content/75">
          <QrCode size={18} className="mt-0.5 shrink-0 text-primary" />
          <span>
            Too many links for a single QR code ({linkCount} links). Use <strong>Copy sync link</strong> or
            switch to <strong>This page</strong>.
          </span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm btn-primary" onClick={() => void copyLink()} disabled={!syncUrl}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? 'Sync link copied' : 'Copy sync link'}
        </button>
        {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
          <button type="button" className="btn btn-sm" onClick={() => void nativeShare()} disabled={!syncUrl}>
            <Share2 size={15} />
            Share
          </button>
        )}
      </div>

      <div className="space-y-2 border-t border-base-content/10 pt-3.5">
        <label className="block text-xs font-medium" htmlFor="paste-sync-link">
          Receive from another device
        </label>
        <div className="flex gap-2">
          <input
            id="paste-sync-link"
            type="text"
            className="input input-sm flex-1"
            placeholder="Paste #sync=... link here"
            value={pasteValue}
            onChange={e => setPasteValue(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-sm"
            disabled={!pasteValue.trim()}
            onClick={() => void applyPastedLink()}
          >
            <GitMerge size={15} />
            Merge
          </button>
        </div>
        <p className="text-xs text-base-content/60">
          Sync data stays inside the URL hash and is never sent to any server.
        </p>
      </div>

      {status && (
        <p role={status.kind === 'error' ? 'alert' : 'status'} className={`text-xs ${status.kind === 'error' ? 'text-error' : 'text-success'}`}>
          {status.text}
        </p>
      )}
    </div>
  )
}
