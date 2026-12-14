import { useState } from 'react'
import { BookmarkPlus, Check, Compass, Database, Keyboard, Sparkles } from 'lucide-react'
import { buildBookmarklet } from '../workspace/capture'
import type { Dashboard } from '../workspace/useDashboard'

const steps = [
  {
    icon: Compass,
    heading: 'Your private bookmark workspace',
    body: 'Organize links into pages and boards, switch between Grid and List views, and drag links or boards to reorder them. Everything stays locally in your browser with zero tracking.',
    tips: [
      'Click any page tab at the top or press 1–9 to switch collections.',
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
    heading: 'Import from your browser in seconds',
    body: 'Bring your existing bookmarks without manual copying.',
    tips: [
      'Import Chrome, Edge, Firefox or Safari bookmarks (.html) — folders and embedded icons come along offline.',
      'Also supports LumiList exports and full Vesper JSON backups.',
      'Export a JSON backup anytime to keep a personal copy.',
    ],
  },
  {
    icon: Sparkles,
    heading: 'Save from any website (Extension-ready)',
    body: 'Vesper already supports 1-click capture links (#add=...) that keep saved URLs private in the URL hash.',
    tips: [
      'Copy the Quick-Add Bookmarklet below and save it to your Chrome bookmarks bar to clip any page in 1 click today.',
      'When you add the Chrome Extension later, it connects directly to this exact flow and embeds site logos locally.',
      'Use Edit link → Choose logo to attach a custom icon to any site.',
    ],
  },
] as const

export function Guide({ dashboard, onStartTour }: { dashboard: Dashboard; onStartTour?: () => void }) {
  const { open, close, notify } = dashboard
  const [index, setIndex] = useState(0)
  const [copied, setCopied] = useState(false)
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

      {index === 0 && onStartTour && (
        <button type="button" className="btn btn-sm" onClick={onStartTour}>
          <Compass size={15} /> Start live interactive tour
        </button>
      )}

      {index === 2 && (
        <button type="button" className="btn btn-sm" onClick={() => open({ kind: 'backup' })}>
          <Database size={15} /> Open Backup & Import
        </button>
      )}

      {index === 3 && (
        <button type="button" className="btn btn-sm" onClick={copyBookmarklet}>
          {copied ? <Check size={15} /> : <BookmarkPlus size={15} />}
          {copied ? 'Bookmarklet copied' : 'Copy Quick-Add bookmarklet'}
        </button>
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
