import { memo, useEffect, useRef, type CSSProperties, type PointerEvent } from 'react'
import { ArrowUpRight, Ellipsis, GripVertical, Pencil, Plus } from 'lucide-react'
import { Constellation } from '../ui/Constellation'
import { SymbolIcon } from '../ui/Icons'
import { SiteIcon } from '../ui/SiteIcon'
import { domain, safeHttpUrl, type Board } from '../workspace/model'
import type { Dashboard } from '../workspace/useDashboard'
import type { BoardDragHandlers } from './useBoardDrag'

interface CardProps {
  board: Board
  open: Dashboard['open']
  privacy: boolean
}
interface Props extends CardProps {
  dragging: boolean
  boardMoving: boolean
  isLinkTarget: boolean
  boardDrop: 'before' | 'after' | undefined
  movingLinkId: string | undefined
  linkBeforeId: string | undefined
  dragHandlers: BoardDragHandlers
}

const pointerMotion =
  typeof window !== 'undefined'
    ? window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)')
    : null

export const BoardCard = memo(function BoardCard({
  board,
  open,
  privacy,
  dragging,
  boardMoving,
  isLinkTarget,
  boardDrop,
  movingLinkId,
  linkBeforeId,
  dragHandlers,
}: Props) {
  const light = useRef<HTMLSpanElement>(null)
  const bounds = useRef<{ left: number; top: number; scrollX: number; scrollY: number } | null>(null)
  const frame = useRef(0)
  const coords = useRef<{ x: number; y: number } | null>(null)
  const style: CSSProperties & { '--accent': string } = { '--accent': board.color }

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function captureBounds(element: HTMLElement) {
    const rect = element.getBoundingClientRect()
    const snapshot = { left: rect.left, top: rect.top, scrollX: window.scrollX, scrollY: window.scrollY }
    bounds.current = snapshot
    return snapshot
  }

  function enterLight(event: PointerEvent<HTMLElement>) {
    if (!pointerMotion?.matches || dragging) return
    captureBounds(event.currentTarget)
  }

  function leaveLight() {
    bounds.current = null
  }

  function trackLight(event: PointerEvent<HTMLElement>) {
    if (!light.current || !pointerMotion?.matches || dragging) return
    const snapshot = bounds.current ?? captureBounds(event.currentTarget)
    const x = event.clientX - (snapshot.left - (window.scrollX - snapshot.scrollX))
    const y = event.clientY - (snapshot.top - (window.scrollY - snapshot.scrollY))
    coords.current = { x, y }
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      if (light.current && coords.current) {
        light.current.style.transform = `translate3d(${coords.current.x}px, ${coords.current.y}px, 0)`
      }
    })
  }

  return (
    <article
      className="card board-card @container/board"
      id={'board-' + board.id}
      data-board={board.name}
      aria-label={board.name}
      tabIndex={-1}
      data-moving={boardMoving}
      data-target={isLinkTarget}
      data-drop={boardDrop}
      onDragStart={event => dragHandlers.onDragStart(board, event)}
      onDragOver={event => dragHandlers.onDragOver(board, event)}
      onDragLeave={dragHandlers.onDragLeave}
      onDragEnd={dragHandlers.onDragEnd}
      onDrop={event => dragHandlers.onDrop(board, event)}
      style={style}
      onPointerEnter={enterLight}
      onPointerLeave={leaveLight}
      onPointerMove={trackLight}
    >
      <span ref={light} className="card-light" aria-hidden="true" />
      <header className="flex items-center" draggable>
        <span title="Drag to move board" className="board-symbol">
          <SymbolIcon name={board.icon} size={20} />
          <GripVertical className="grip" size={20} aria-hidden />
        </span>
        <h2 className="truncate text-board" dir="auto" title={board.name}>
          {board.name}
        </h2>
        <span className="quantity text-caption tabular-nums">{board.links.length}</span>
        <Constellation icon={board.icon} seed={board.id} />
        <div className="board-actions">
          <button
            className="tool"
            type="button"
            title="Add link"
            aria-label={'Add link to ' + board.name}
            onClick={() => open({ kind: 'link', board })}
          >
            <Plus size={18} />
          </button>
          <button
            className="tool"
            type="button"
            title="Board options"
            aria-label={board.name + ' options'}
            onClick={() => open({ kind: 'board', board })}
          >
            <Ellipsis size={19} />
          </button>
        </div>
      </header>
      <BookmarkList board={board} open={open} privacy={privacy} moving={movingLinkId} before={linkBeforeId} />
    </article>
  )
})

interface ListProps extends CardProps {
  moving: string | undefined
  before: string | undefined
}

const BookmarkList = memo(function BookmarkList({ board, open, privacy, moving, before }: ListProps) {
  return (
    <div className="bookmarks grid min-w-0">
      {board.links.map(link => (
        <div
          className="bookmark relative flex min-w-0 items-center"
          key={link.id}
          data-link={link.id}
          data-moving={moving === link.id}
          data-drop={before === link.id ? 'before' : undefined}
        >
          <a
            className="flex min-w-0 items-center"
            draggable
            href={safeHttpUrl(link.url)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="site-mark grid shrink-0 place-items-center">
              <SiteIcon url={link.url} icon={link.icon} />
            </span>
            <span
              className="link-title truncate text-bookmark"
              dir="auto"
              title={privacy ? undefined : link.title}
            >
              {link.title}
            </span>
            <ArrowUpRight className="launch" size={15} aria-hidden />
            <span className="domain ml-auto truncate text-caption text-muted">{domain(link.url)}</span>
          </a>
          <button
            type="button"
            className="tool edit"
            title="Edit link"
            aria-label={'Edit ' + link.title}
            onClick={() => open({ kind: 'link', link, board })}
          >
            <Pencil size={14} />
          </button>
        </div>
      ))}
      {!board.links.length && (
        <button
          type="button"
          className="first-link flex w-full items-center justify-center gap-2 text-sm"
          onClick={() => open({ kind: 'link', board })}
        >
          <Plus size={15} /> Add first link
        </button>
      )}
    </div>
  )
})
