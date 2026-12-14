import { useEffect, useLayoutEffect, useState } from 'react'
import { Compass, X } from 'lucide-react'

interface TourStep {
  selector: string
  title: string
  body: string
}

const tourSteps: readonly [TourStep, ...TourStep[]] = [
  {
    selector: '.topbar .pages, .topbar .brand',
    title: 'Pages & collections',
    body: 'Switch between bookmark pages here, or press 1–9 on your keyboard. On mobile, Vesper focuses on one page while keeping all others safely saved.',
  },
  {
    selector: '.search-field',
    title: 'Instant filter & Command Palette',
    body: 'Press / to filter links on this page, or press Ctrl+K to run any command — sort links, remove duplicates, or copy the bookmarklet.',
  },
  {
    selector: '.topbar .btn-primary',
    title: 'Quick Add & Paste anywhere',
    body: 'Click Add link, press N, or simply paste any https:// URL with Ctrl+V anywhere on the page to save it immediately.',
  },
  {
    selector: '.boards, .empty',
    title: 'Boards & drag-and-drop',
    body: 'Drag links between boards or drag board headers across columns. Every change is saved locally with 30-step Undo (Ctrl+Z).',
  },
  {
    selector: 'button[aria-label="Settings"]',
    title: 'Super Dark, Sync & Backup Schedule',
    body: 'Open Settings to search all options, toggle Super Dark / Ultra Compact / High Contrast, sync Chrome bookmarks without duplicates, or schedule local backup reminders.',
  },
]

interface Rect {
  top: number
  left: number
  width: number
  height: number
}

function resolveTarget(selector: string): HTMLElement | null {
  for (const part of selector.split(',')) {
    const el = document.querySelector<HTMLElement>(part.trim())
    if (el && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0) return el
  }
  return null
}

export function Tour({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0)
  const [rect, setRect] = useState<Rect | null>(null)
  const current = tourSteps[step] ?? tourSteps[0]
  const last = step === tourSteps.length - 1

  useLayoutEffect(() => {
    function measure() {
      const target = resolveTarget(current.selector)
      if (!target) {
        setRect(null)
        return
      }
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      const box = target.getBoundingClientRect()
      setRect({
        top: Math.max(4, box.top - 6),
        left: Math.max(4, box.left - 6),
        width: Math.min(window.innerWidth - 8, box.width + 12),
        height: Math.min(window.innerHeight - 8, box.height + 12),
      })
    }
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [current.selector])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowRight') {
        setStep(s => Math.min(tourSteps.length - 1, s + 1))
      } else if (e.key === 'ArrowLeft') {
        setStep(s => Math.max(0, s - 1))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Position the popover below the spotlight when space permits, otherwise above or centered.
  const cardWidth = Math.min(340, window.innerWidth - 24)
  const placeBelow = rect ? rect.top + rect.height + 210 < window.innerHeight : false
  const cardTop = rect
    ? placeBelow
      ? rect.top + rect.height + 14
      : Math.max(12, rect.top - 196)
    : Math.max(24, window.innerHeight / 2 - 100)
  const cardLeft = rect
    ? Math.max(12, Math.min(window.innerWidth - cardWidth - 12, rect.left + rect.width / 2 - cardWidth / 2))
    : Math.max(12, (window.innerWidth - cardWidth) / 2)

  return (
    <div className="tour-overlay" role="dialog" aria-label="Interactive Vesper tour" aria-modal="false">
      {rect && (
        <div
          className="tour-ring"
          aria-hidden="true"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
        />
      )}
      <div className="tour-card" style={{ top: cardTop, left: cardLeft, width: cardWidth }}>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-medium text-primary">
            <Compass size={14} />
            Live tour · {step + 1} / {tourSteps.length}
          </span>
          <button type="button" className="tool" aria-label="Close tour" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <h3 className="mt-1.5 font-semibold text-sm">{current.title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-base-content/75">{current.body}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            className="btn btn-xs btn-ghost"
            disabled={step === 0}
            onClick={() => setStep(s => Math.max(0, s - 1))}
          >
            Back
          </button>
          <div className="flex items-center gap-1.5">
            {!last && (
              <button type="button" className="btn btn-xs btn-ghost" onClick={onClose}>
                Skip
              </button>
            )}
            <button
              type="button"
              className="btn btn-xs btn-primary"
              onClick={() => (last ? onClose() : setStep(s => Math.min(tourSteps.length - 1, s + 1)))}
            >
              {last ? 'Finish' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
