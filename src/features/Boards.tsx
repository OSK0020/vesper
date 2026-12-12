import { useMemo, useState } from 'react'
import { LayoutGrid, List, Plus, SearchX, PanelsTopLeft, X } from 'lucide-react'
import { Constellation } from '../ui/Constellation'
import { missingLogoCount } from '../ui/siteLogos'
import type { Preferences } from '../workspace/model'
import type { Dashboard } from '../workspace/useDashboard'
import { BoardCard } from './BoardCard'
import { useBoardDrag } from './useBoardDrag'
import { useBoardMotion } from './useBoardMotion'

export function Boards({ dashboard }: { dashboard: Dashboard }) {
  const { preferences, results, open, search, update } = dashboard
  const { columns, boardCount, linkCount, filtering } = results
  const motion = useBoardMotion()
  const drag = useBoardDrag(dashboard, motion.capture)
  const { privacy, remoteIcons } = preferences
  const iconSettings = useMemo(() => ({ privacy, remoteIcons }), [privacy, remoteIcons])
  const list = preferences.view === 'list'
  // A saved "off" might be intentional or inherited from the previous default.
  const [hideLogoPrompt, setHideLogoPrompt] = useState(remoteIcons)
  const showLogoPrompt = useMemo(
    () => !hideLogoPrompt && !remoteIcons && !privacy && missingLogoCount([dashboard.page]) > 0,
    [hideLogoPrompt, remoteIcons, privacy, dashboard.page],
  )

  function switchView(view: Preferences['view']) {
    if (view === preferences.view) return
    motion.capture('view')
    update({ view })
  }
  return (
    <section className="collection" aria-label="Bookmarks" data-view={preferences.view}>
      <div className="board-tools flex items-center gap-2 md:gap-3.5">
        <h1 className="text-section">{filtering ? 'Search results' : 'My boards'}</h1>
        <span
          className="totals text-label hidden md:inline-flex items-center gap-2 tabular-nums"
          aria-live="polite"
        >
          {boardCount} {boardCount === 1 ? 'board' : 'boards'}
          <span aria-hidden="true" className="size-1 rounded-full bg-primary/80" />
          {linkCount} {linkCount === 1 ? 'link' : 'links'}
        </span>
        <div className="view-switch ml-auto">
          <button
            className="tool"
            aria-label="Grid view"
            title="Grid view"
            aria-pressed={!list}
            onClick={() => switchView('grid')}
          >
            <LayoutGrid size={16} />
          </button>
          <button
            className="tool"
            aria-label="List view"
            title="List view"
            aria-pressed={list}
            onClick={() => switchView('list')}
          >
            <List size={18} />
          </button>
        </div>
        <button type="button" className="btn new-board" onClick={() => open({ kind: 'board' })}>
          <Plus size={16} />
          New board
        </button>
      </div>
      {showLogoPrompt && !filtering && (
        <aside className="mb-4 flex flex-wrap items-center gap-2 rounded-control border border-line bg-base-100/90 px-3 py-2 text-label shadow-rim">
          <p className="basis-full text-muted sm:flex-1">
            Load missing logos from Google and DuckDuckGo? Only site domains are shared.
          </p>
          <button
            type="button"
            className="btn btn-sm max-sm:flex-1"
            onClick={() => {
              update({ remoteIcons: true })
              setHideLogoPrompt(true)
            }}
          >
            Enable logos
          </button>
          <button
            type="button"
            className="tool"
            aria-label="Dismiss logo suggestion"
            onClick={() => setHideLogoPrompt(true)}
          >
            <X size={16} />
          </button>
        </aside>
      )}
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
                <BoardCard key={board.id} board={board} open={open} preferences={iconSettings} drag={drag} />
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
