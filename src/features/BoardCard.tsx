import { memo, useRef, type CSSProperties, type PointerEvent } from 'react'
import { ArrowUpRight, Ellipsis, GripVertical, Pencil, Plus } from 'lucide-react'
import { Constellation } from '../ui/Constellation'
import { SymbolIcon } from '../ui/Icons'
import { SiteIcon } from '../ui/SiteIcon'
import { domain, type Board, type Preferences } from '../workspace/model'
import type { Dashboard } from '../workspace/useDashboard'
import type { useBoardDrag } from './useBoardDrag'

interface CardProps {
  board: Board
  open: Dashboard['open']
  preferences: Pick<Preferences, 'privacy' | 'remoteIcons'>
}
interface Props extends CardProps {
  drag: ReturnType<typeof useBoardDrag>
}

const pointerMotion = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)')

export function BoardCard({ board, open, preferences, drag }: Props) {
  const light = useRef<HTMLSpanElement>(null)
  const style: CSSProperties & { '--accent': string } = { '--accent': board.color }

  function trackLight(event: PointerEvent<HTMLElement>) {
    if (!light.current || !pointerMotion.matches || drag.dragging) return
    const rect = event.currentTarget.getBoundingClientRect()
    light.current.style.transform = `translate3d(${event.clientX - rect.left}px, ${event.clientY - rect.top}px, 0)`
  }

  return (
    <article
      className="card board-card @container/board"
      id={'board-' + board.id}
      data-board={board.name}
      aria-label={board.name}
      tabIndex={-1}
      {...drag.zone(board)}
      style={style}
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
      <BookmarkList
        board={board}
        open={open}
        preferences={preferences}
        moving={drag.movingLink?.boardId === board.id ? drag.movingLink.id : undefined}
        before={drag.linkTarget?.boardId === board.id ? drag.linkTarget.before : undefined}
      />
    </article>
  )
}

interface ListProps extends CardProps {
  moving: string | undefined
  before: string | undefined
}

const BookmarkList = memo(function BookmarkList({ board, open, preferences, moving, before }: ListProps) {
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
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="site-mark grid shrink-0 place-items-center">
              <SiteIcon url={link.url} icon={link.icon} preferences={preferences} />
            </span>
            <span
              className="link-title truncate text-bookmark"
              dir="auto"
              title={preferences.privacy ? undefined : link.title}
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
