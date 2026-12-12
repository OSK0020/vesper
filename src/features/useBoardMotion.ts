import { useLayoutEffect, useRef } from 'react'

type Change = 'link' | 'board' | 'view'
type Point = { left: number; top: number }
interface Snapshot {
  kind: Change
  positions: Map<string, Point>
}

interface VisibleItem {
  key: string
  element: HTMLElement
  bounds: DOMRect
}

function visibleItems(root: HTMLElement, kind: Change): VisibleItem[] {
  const items: VisibleItem[] = []
  for (const board of root.querySelectorAll<HTMLElement>('[data-board]')) {
    const bounds = board.getBoundingClientRect()
    if (bounds.bottom < 0 || bounds.top > innerHeight) continue
    if (kind !== 'link') {
      items.push({ element: board, key: board.id, bounds })
      continue
    }
    // Rows are stacked in order. Skip entire offscreen boards and stop at the viewport edge.
    for (const element of board.querySelectorAll<HTMLElement>('[data-link]')) {
      const row = element.getBoundingClientRect()
      if (row.top > innerHeight) break
      const key = element.dataset.link
      if (key && row.bottom >= 0) items.push({ element, key, bounds: row })
    }
  }
  return items
}

// Read layout only around a deliberate move. Filtering and typing never measure the grid.
export function useBoardMotion() {
  const root = useRef<HTMLDivElement>(null)
  const before = useRef<Snapshot | null>(null)

  function capture(kind: Change) {
    if (!root.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const positions = new Map<string, Point>()
    for (const { key, bounds } of visibleItems(root.current, kind)) positions.set(key, bounds)
    before.current = { kind, positions }
  }

  useLayoutEffect(() => {
    const change = before.current
    before.current = null
    if (!change || !root.current) return

    const { kind, positions } = change
    const items = visibleItems(root.current, kind)
    // Recomputing backdrop blur as a card moves is expensive. The browser restores
    // the chosen glass finish automatically when the transform ends or is cancelled.
    const surface = kind === 'link' ? {} : { backdropFilter: 'none' }
    for (const { element, key, bounds } of items) {
      const old = positions.get(key)
      const x = old ? old.left - bounds.left : 0
      const y = old ? old.top - bounds.top : 12
      if (!x && !y && kind !== 'view') continue
      // Bound long jumps so a cross-column drop never flies across other bookmarks.
      const factor = Math.min(1, (kind === 'link' ? 22 : 46) / Math.max(1, Math.hypot(x, y)))
      element.animate(
        [
          {
            ...surface,
            transform: `translate3d(${x * factor}px, ${y * factor}px, 0) scale(.985)`,
            opacity: 0.58,
          },
          { ...surface, transform: 'none', opacity: 1 },
        ],
        { duration: kind === 'link' ? 185 : 255, easing: 'cubic-bezier(.2,.78,.22,1)' },
      )
    }
  })

  return { root, capture }
}
