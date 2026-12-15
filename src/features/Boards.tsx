import { LayoutGrid, List, Plus, SearchX, PanelsTopLeft } from 'lucide-react'
import { useT } from '../i18n'
import { Constellation } from '../ui/Constellation'
import type { Preferences } from '../workspace/model'
import type { Dashboard } from '../workspace/useDashboard'
import { BoardCard } from './BoardCard'
import { useBoardDrag } from './useBoardDrag'
import { useBoardMotion } from './useBoardMotion'

export function Boards({ dashboard }: { dashboard: Dashboard }) {
  const { preferences, results, open, search, update } = dashboard
  const t = useT()
  const { columns, boardCount, linkCount, filtering } = results
  const motion = useBoardMotion()
  const drag = useBoardDrag(dashboard, motion.capture)
  const list = preferences.view === 'list'

  function switchView(view: Preferences['view']) {
    if (view === preferences.view) return
    motion.capture('view')
    update({ view })
  }
  return (
    <section className="collection" aria-label="Bookmarks" data-view={preferences.view}>
      <div className="board-tools flex items-center gap-2 md:gap-3.5">
        <h1 className="text-section">{filtering ? 'Search results' : t('myBoards')}</h1>
        <span
          className="totals text-label hidden md:inline-flex items-center gap-2 tabular-nums"
          aria-live="polite"
        >
          {boardCount} {boardCount === 1 ? t('board') : t('boards')}
          <span aria-hidden="true" className="size-1 rounded-full bg-primary/80" />
          {linkCount} {linkCount === 1 ? t('link') : t('links')}
        </span>
        <div className="view-switch ms-auto">
          <button
            className="tool"
            aria-label={t('gridView')}
            title={t('gridView')}
            aria-pressed={!list}
            onClick={() => switchView('grid')}
          >
            <LayoutGrid size={16} />
          </button>
          <button
            className="tool"
            aria-label={t('listView')}
            title={t('listView')}
            aria-pressed={list}
            onClick={() => switchView('list')}
          >
            <List size={18} />
          </button>
        </div>
        <button type="button" className="btn new-board" onClick={() => open({ kind: 'board' })}>
          <Plus size={16} />
          {t('newBoard')}
        </button>
      </div>
      {boardCount > 0 ? (
        <div
          className="boards"
          ref={motion.root}
          key={dashboard.page.id}
          data-dragging={drag.dragging}
          data-columns={columns.length}
        >
          {columns.map(col => (
            <div className="board-column" key={col[0].column}>
              {col.map(board => (
                <BoardCard
                  key={board.id}
                  board={board}
                  open={open}
                  privacy={preferences.privacy}
                  dragging={drag.dragging}
                  boardMoving={drag.movingBoardId === board.id}
                  isLinkTarget={drag.linkTarget?.boardId === board.id}
                  boardDrop={drag.boardDropFor(board.id)}
                  movingLinkId={drag.movingLink?.boardId === board.id ? drag.movingLink.id : undefined}
                  linkBeforeId={drag.linkTarget?.boardId === board.id ? drag.linkTarget.before : undefined}
                  dragHandlers={drag.handlers}
                />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="empty text-center">
          <div className="empty-art" aria-hidden="true">
            <Constellation icon="code" />
            <span>{filtering ? <SearchX size={26} /> : <PanelsTopLeft size={26} />}</span>
            <Constellation icon="star" />
          </div>
          <h2>{filtering ? 'No bookmarks found' : 'Your page is ready'}</h2>
          <p>
            {filtering
              ? 'Try a different title, board or website.'
              : 'Create a board or add a link to start this page.'}
          </p>
          {filtering ? (
            <button className="btn" onClick={() => search('')}>
              Clear search
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => open({ kind: 'board' })}>
              <Plus size={16} /> Create first board
            </button>
          )}
        </div>
      )}
    </section>
  )
}
