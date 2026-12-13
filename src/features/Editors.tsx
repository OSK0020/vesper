import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type SubmitEvent,
} from 'react'
import { Trash2 } from 'lucide-react'
import { ChoicePicker, SymbolIcon } from '../ui/Icons'
import { SiteIcon } from '../ui/SiteIcon'
import { LogoPicker } from './LogoPicker'
import { accentAt, domain, isEmbeddedLogo, normalizeUrl, type Page, type Workspace } from '../workspace/model'
import {
  removeBoard,
  removeLink,
  removePage,
  saveBoard,
  saveLink,
  savePage,
  suggestColumn,
} from '../workspace/operations'
import type { Dashboard, Editor } from '../workspace/useDashboard'

type Props = { dashboard: Dashboard; editor: Editor }

export function Editors({ dashboard, editor }: Props) {
  const { workspace, page, commit, search, close } = dashboard
  const [confirm, setConfirm] = useState(false)
  const [readingLogo, setReadingLogo] = useState(false)
  const returnFocus = useRef<HTMLButtonElement | null>(null)
  const [error, setError] = useState('')
  const target = editor.kind === 'link' ? editor.link : editor.kind === 'board' ? editor.board : editor.page
  const deletable = target && (editor.kind !== 'page' || workspace.pages.length > 1)
  const name = editor.kind
  const verb = target || name === 'link' ? 'Save' : 'Create'

  useLayoutEffect(() => {
    if (!confirm && returnFocus.current) {
      returnFocus.current.focus()
      returnFocus.current = null
    }
  }, [confirm])

  function submit(action: () => Workspace, message: string) {
    try {
      commit(action(), message)
      search('')
      close()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save changes.')
    }
  }

  function remove() {
    if (!target) return
    const actions = { link: removeLink, page: removePage, board: removeBoard }
    submit(() => actions[name](workspace, target.id), 'Deleted ' + name)
  }

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (readingLogo) return
    const form = new FormData(event.currentTarget)
    const get = (key: string) => String(form.get(key) ?? '')
    const identity = target ? { id: target.id } : {}
    const pageId = get('page')
    const values = { ...identity, name: get('name'), icon: get('icon') }
    submit(
      () => {
        switch (editor.kind) {
          case 'page':
            return savePage(workspace, values)
          case 'board':
            return saveBoard(workspace, {
              ...values,
              pageId,
              column: Number(get('column')),
              color: get('color'),
            })
          case 'link': {
            const boardId = get('board')
            return saveLink(workspace, {
              ...identity,
              pageId,
              url: get('url'),
              title: get('title'),
              ...(boardId ? { boardId } : { newBoardName: get('newBoard') }),
              description: get('description'),
              ...(form.has('logo') ? { icon: get('logo') } : {}),
            })
          }
        }
      },
      (target ? 'Updated ' : 'Added ') + name,
    )
  }

  return (
    <>
      {confirm && (
        <div className="space-y-5 text-sm">
          <p role="alert">
            Delete this {name}
            {name !== 'link' && ' and everything in it'}?
          </p>
          {error && (
            <p role="alert" className="text-error">
              {error}
            </p>
          )}
          <div className="flex gap-2 justify-end">
            <button autoFocus className="btn" onClick={() => setConfirm(false)}>
              Keep {name}
            </button>
            <button className="btn btn-error" onClick={remove}>
              Delete
            </button>
          </div>
        </div>
      )}
      <form hidden={confirm} onSubmit={save} className="editor space-y-4" onChange={() => setError('')}>
        {editor.kind === 'link' ? (
          <LinkFields
            dashboard={dashboard}
            editor={editor}
            readingLogo={readingLogo}
            setReadingLogo={setReadingLogo}
          />
        ) : (
          <CollectionFields pages={workspace.pages} current={page} editor={editor} />
        )}
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
        <div className="flex items-center gap-2 pt-2">
          {deletable && (
            <button
              className="tool text-error"
              onClick={event => {
                returnFocus.current = event.currentTarget
                setConfirm(true)
                setError('')
              }}
              type="button"
              title={'Delete ' + name}
              aria-label={'Delete ' + name}
            >
              <Trash2 size={17} />
            </button>
          )}
          <button className="btn btn-ghost ml-auto" onClick={close} type="button">
            Cancel
          </button>
          <button className="btn btn-primary" type="submit" disabled={readingLogo}>
            {verb} {name}
          </button>
        </div>
      </form>
    </>
  )
}

function LocationFields({
  pages,
  page,
  select,
  children,
}: {
  pages: readonly Page[]
  page: Page
  select: (page: Page) => void
  children: ReactNode
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <label>
        Page
        <select
          name="page"
          value={page.id}
          onChange={e => {
            const selected = pages[e.currentTarget.selectedIndex]
            if (selected) select(selected)
          }}
          className="select"
        >
          {pages.map(p => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {children}
    </div>
  )
}

function LinkFields({
  dashboard,
  editor,
  readingLogo,
  setReadingLogo,
}: {
  dashboard: Pick<Dashboard, 'page' | 'workspace'>
  readingLogo: boolean
  setReadingLogo: (busy: boolean) => void
  editor: Extract<Editor, { kind: 'link' }>
}) {
  const { link, board, draft } = editor
  const [url, setUrl] = useState(link?.url ?? draft?.url ?? '')
  const [page, setPage] = useState(dashboard.page)
  const [destination, setDestination] = useState(board?.id ?? page.boards[0]?.id ?? '')
  const [logo, setLogo] = useState<string | undefined>(draft?.icon)
  const preview = normalizeUrl(url)
  // Do not transmit drafts while the user is typing an address.
  const savedHost = link && preview && domain(link.url) === domain(preview)
  const icon = logo ?? (savedHost ? link.icon : undefined)
  return (
    <>
      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="bookmark-url">URL</label>
          <LogoPicker
            custom={isEmbeddedLogo(icon)}
            busy={readingLogo}
            setBusy={setReadingLogo}
            onChange={setLogo}
          />
        </div>
        {logo !== undefined && <input type="hidden" name="logo" value={logo} />}
        <span className="input">
          {preview ? (
            <SiteIcon url={preview} icon={icon} />
          ) : (
            isEmbeddedLogo(icon) && <img className="site-icon" src={icon} alt="" />
          )}
          <input
            id="bookmark-url"
            name="url"
            inputMode="url"
            data-focus
            required
            placeholder="https://example.com"
            value={url}
            onChange={e => setUrl(e.target.value)}
            autoComplete="off"
          />
        </span>
      </div>
      <label>
        Title
        <input
          name="title"
          className="input"
          placeholder={preview ? domain(preview) : 'Use site name'}
          defaultValue={link?.title ?? draft?.title}
        />
      </label>
      <LocationFields
        pages={dashboard.workspace.pages}
        page={page}
        select={next => {
          setPage(next)
          setDestination(next.boards[0]?.id ?? '')
        }}
      >
        <label>
          Board
          <select
            name="board"
            className="select"
            value={destination}
            onChange={e => setDestination(e.target.value)}
          >
            {page.boards.map(b => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
            <option value="">New board…</option>
          </select>
        </label>
      </LocationFields>
      {!destination && (
        <label>
          New board name
          <input required className="input" name="newBoard" />
        </label>
      )}
      <label>
        Notes
        <textarea
          rows={2}
          className="textarea"
          name="description"
          defaultValue={link?.description ?? draft?.description}
          placeholder="Optional"
        />
      </label>
    </>
  )
}

function CollectionFields({
  current,
  pages,
  editor,
}: {
  current: Page
  pages: readonly Page[]
  editor: Exclude<Editor, { kind: 'link' }>
}) {
  const [page, setPage] = useState(current)
  const board = editor.kind === 'board' ? editor.board : undefined
  const item = editor.kind === 'page' ? editor.page : board
  const [icon, setIcon] = useState(item?.icon ?? 'folder')
  const [color, setColor] = useState(board?.color ?? accentAt(page.boards.length))
  const [column, setColumn] = useState(board?.column ?? suggestColumn(page))
  const previewStyle: CSSProperties & { '--accent': string } = {
    '--accent': editor.kind === 'board' ? color : 'var(--color-primary)',
  }
  return (
    <>
      <label>
        {editor.kind === 'page' ? 'Page name' : 'Board name'}
        <span className="name-field" style={previewStyle}>
          <span className="board-symbol">
            <SymbolIcon key={icon} name={icon} size={21} />
          </span>
          <input
            name="name"
            className="input"
            defaultValue={item?.name}
            data-focus
            required
            placeholder={editor.kind === 'page' ? 'Research' : 'Resources'}
          />
        </span>
      </label>
      {editor.kind === 'board' && (
        <>
          <LocationFields
            pages={pages}
            page={page}
            select={next => {
              setPage(next)
              setColumn(suggestColumn(next))
            }}
          >
            <label>
              Column
              <select
                name="column"
                value={column}
                onChange={e => setColumn(Number(e.target.value))}
                className="select"
              >
                {[0, 1, 2, 3].map(n => (
                  <option key={n} value={n}>
                    Column {n + 1}
                  </option>
                ))}
              </select>
            </label>
          </LocationFields>
          <ChoicePicker kind="color" value={color} onChange={setColor} />
        </>
      )}
      <ChoicePicker kind="icon" value={icon} onChange={setIcon} />
    </>
  )
}
