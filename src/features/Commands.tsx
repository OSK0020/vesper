import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowDownAZ,
  ArrowUpRight,
  BookmarkPlus,
  Compass,
  Database,
  Eye,
  FilePlus,
  LayoutGrid,
  List,
  Plus,
  Redo2,
  Search,
  SearchX,
  Settings,
  Share2,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react'
import { buildBookmarklet } from '../workspace/capture'
import { dedupePageLinks, sortPageLinks } from '../workspace/operations'
import { matchesLink } from '../workspace/search'
import { safeHttpUrl } from '../workspace/model'
import { SymbolIcon } from '../ui/Icons'
import { SiteIcon } from '../ui/SiteIcon'
import type { Dashboard } from '../workspace/useDashboard'

interface Command {
  label: string
  detail: string
  icon: ReactNode
  run: () => void
  link?: boolean
}

type CommandActions = Pick<
  Dashboard,
  'open' | 'update' | 'selectPage' | 'close' | 'commit' | 'notify' | 'undo' | 'redo'
>

function matches(
  workspace: Dashboard['workspace'],
  pageId: string,
  preferences: Dashboard['preferences'],
  history: { canUndo: boolean; canRedo: boolean },
  { open, update, selectPage, close, commit, notify, undo, redo }: CommandActions,
  text: string,
  onStartTour?: () => void,
) {
  const query = text.trim().toLowerCase()
  const nextView = preferences.view === 'list' ? 'grid' : 'list'
  const actions: Command[] = [
    { label: 'Add link', icon: <Plus />, detail: 'Bookmark', run: () => open({ kind: 'link' }) },
    { label: 'New board', icon: <LayoutGrid />, detail: 'Create', run: () => open({ kind: 'board' }) },
    { label: 'New page', icon: <FilePlus />, detail: 'Create', run: () => open({ kind: 'page' }) },
    {
      label: 'Privacy blur',
      icon: <Eye />,
      detail: preferences.privacy ? 'Disable' : 'Enable',
      run: () => {
        update({ privacy: !preferences.privacy })
        close()
      },
    },
    {
      label: 'Backup and restore',
      icon: <Database />,
      detail: 'Import / Export',
      run: () => open({ kind: 'backup' }),
    },
    { label: 'Share card', icon: <Share2 />, detail: 'Download PNG', run: () => open({ kind: 'share' }) },
    { label: 'Settings', icon: <Settings />, detail: 'Customize', run: () => open({ kind: 'settings' }) },
    {
      label: nextView === 'list' ? 'Switch to list view' : 'Switch to grid view',
      icon: nextView === 'list' ? <List /> : <LayoutGrid />,
      detail: 'Layout',
      run: () => {
        update({ view: nextView })
        close()
      },
    },
    {
      label: 'Sort links A-Z',
      icon: <ArrowDownAZ />,
      detail: 'Current page',
      run: () => {
        const sorted = sortPageLinks(workspace, pageId)
        if (sorted !== workspace) commit(sorted, 'Sorted links A-Z')
        else notify({ message: 'Links are already sorted' })
        close()
      },
    },
    {
      label: 'Remove duplicate links',
      icon: <Sparkles />,
      detail: 'Within boards',
      run: () => {
        const { workspace: cleaned, removed } = dedupePageLinks(workspace, pageId)
        if (removed > 0) {
          commit(cleaned, `Removed ${removed} duplicate ${removed === 1 ? 'link' : 'links'}`)
        } else {
          notify({ message: 'No duplicate links found on this page' })
        }
        close()
      },
    },
    {
      label: 'Copy Quick-Add bookmarklet',
      icon: <BookmarkPlus />,
      detail: 'Browser shortcut',
      run: () => {
        const code = buildBookmarklet(window.location.origin)
        void navigator.clipboard
          ?.writeText(code)
          .then(() => notify({ message: 'Copied Quick-Add bookmarklet to clipboard' }))
          .catch(() => notify({ message: 'Could not access clipboard' }))
        close()
      },
    },
    {
      label: 'Quick guide',
      icon: <Compass />,
      detail: 'Walkthrough (?)',
      run: () => open({ kind: 'guide' }),
    },
    ...(onStartTour
      ? [
          {
            label: 'Live interactive tour',
            icon: <Compass />,
            detail: 'Spotlight on page',
            run: () => onStartTour(),
          },
        ]
      : []),
  ]
  if (history.canUndo) {
    actions.push({
      label: 'Undo last change',
      icon: <Undo2 />,
      detail: 'History',
      run: () => {
        undo()
        close()
      },
    })
  }
  if (history.canRedo) {
    actions.push({
      label: 'Redo change',
      icon: <Redo2 />,
      detail: 'History',
      run: () => {
        redo()
        close()
      },
    })
  }
  const items = actions.filter(a => (a.label + ' ' + a.detail).toLowerCase().includes(query))
  for (const page of workspace.pages) {
    if (('page ' + page.name).toLowerCase().includes(query))
      items.push({
        label: page.name,
        detail: 'Page',
        icon: <SymbolIcon name={page.icon} />,
        run: () => selectPage(page.id),
      })
    for (const board of page.boards) {
      const boardName = board.name.toLowerCase()
      if (('board ' + boardName).includes(query))
        items.push({
          label: board.name,
          detail: page.name + ' · Board',
          icon: <SymbolIcon name={board.icon} />,
          run: () => selectPage(page.id, board.id),
        })
      if (!query) continue
      const wholeBoard = boardName.includes(query)
      const detail = page.name + ' · ' + board.name
      for (const link of board.links) {
        if (wholeBoard || matchesLink(link, query)) {
          items.push({
            label: link.title,
            detail,
            icon: <SiteIcon url={link.url} icon={link.icon} />,
            link: true,
            run: () => {
              const safe = safeHttpUrl(link.url)
              if (safe) window.open(safe, '_blank', 'noopener,noreferrer')
              close()
            },
          })
        }
      }
    }
  }
  return items
}

interface OptionProps {
  item: Command
  index: number
  selected: boolean
  revealed: boolean
  privacy: boolean
  onPoint: (index: number) => void
}

const CommandOption = memo(function CommandOption({
  item,
  index,
  selected,
  revealed,
  privacy,
  onPoint,
}: OptionProps) {
  return (
    <button
      type="button"
      role="option"
      tabIndex={-1}
      id={'result-' + index}
      aria-selected={selected}
      onClick={item.run}
      onPointerMove={() => onPoint(index)}
      data-revealed={revealed}
      data-private={item.link && privacy}
    >
      {item.icon}
      <span className="truncate">{item.label}</span>
      <small className="ml-auto truncate">{item.detail}</small>
      {item.link && <ArrowUpRight />}
    </button>
  )
})

export function Commands({ dashboard, onStartTour }: { dashboard: Dashboard; onStartTour?: () => void }) {
  const {
    workspace,
    page,
    preferences,
    canUndo,
    canRedo,
    open,
    update,
    selectPage,
    close,
    commit,
    notify,
    undo,
    redo,
  } = dashboard
  const [text, setText] = useState(dashboard.query)
  const [selected, setSelected] = useState(0)
  const [navigating, setNavigating] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const items = useMemo(
    () =>
      matches(
        workspace,
        page.id,
        preferences,
        { canUndo, canRedo },
        { open, update, selectPage, close, commit, notify, undo, redo },
        text,
        onStartTour,
      ),
    [
      workspace,
      page.id,
      preferences,
      canUndo,
      canRedo,
      open,
      update,
      selectPage,
      close,
      commit,
      notify,
      undo,
      redo,
      text,
      onStartTour,
    ],
  )
  const pointTo = useCallback((index: number) => {
    setNavigating(false)
    setSelected(index)
  }, [])

  useEffect(() => {
    list.current?.children[selected]?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  return (
    <>
      <div className="flex gap-3 items-center p-4 border-b border-base-content/10">
        <Search size={19} />
        <input
          data-focus
          className="flex-1 min-w-0 outline-none!"
          value={text}
          role="combobox"
          aria-expanded
          aria-label="Search commands and bookmarks"
          placeholder="Find a command or link"
          aria-controls="results"
          aria-activedescendant={items.length ? 'result-' + selected : undefined}
          onBlur={() => setNavigating(false)}
          onChange={e => {
            setNavigating(false)
            setText(e.target.value)
            setSelected(0)
          }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing || !items.length) return
            if (e.key === 'Enter') {
              e.preventDefault()
              items[selected]?.run()
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setNavigating(true)
              setSelected((selected + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length)
            }
          }}
        />
        <button className="tool" aria-label="Close" onClick={dashboard.close}>
          <X size={18} />
        </button>
      </div>
      <div
        id="results"
        role="listbox"
        aria-label="Results"
        ref={list}
        className="p-2 overflow-y-auto max-h-[48dvh]"
      >
        {items.map((item, i) => (
          <CommandOption
            key={i}
            item={item}
            index={i}
            selected={selected === i}
            revealed={navigating && selected === i}
            privacy={dashboard.preferences.privacy}
            onPoint={pointTo}
          />
        ))}
        {!items.length && (
          <div className="palette-empty" role="status">
            <SearchX size={24} />
            No results found
          </div>
        )}
      </div>
      <div className="palette-hints">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> Navigate
        </span>
        <span>
          <kbd>↵</kbd> Select
        </span>
        <span>
          <kbd>Esc</kbd> Close
        </span>
      </div>
    </>
  )
}
