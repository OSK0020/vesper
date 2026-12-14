import { memo, useEffect, useRef, useState, type RefObject } from 'react'
import { Command, Eye, EyeOff, Plus, Search, Settings, Share2, Star, X } from 'lucide-react'
import { SymbolIcon } from '../ui/Icons'
import { timeGreeting } from '../workspace/greeting'
import type { Dashboard } from '../workspace/useDashboard'
import type { Preferences } from '../workspace/model'

export function Header({ dashboard }: { dashboard: Dashboard }) {
  const { workspace, page, preferences, mobileFocused, open, update, selectPage } = dashboard
  const active = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [page.id])

  return (
    <header className="topbar mx-auto flex items-center text-bright">
      <div className="brand flex items-center text-white">
        <img width={32} height={32} src="/favicon.svg" alt="" />
        Vesper
      </div>
      {!mobileFocused && (
        <nav className="pages flex min-w-0 items-center overflow-x-auto" aria-label="Pages">
          {workspace.pages.map(p => (
            <button
              key={p.id}
              type="button"
              ref={p === page ? active : undefined}
              onClick={() => selectPage(p.id)}
              aria-current={p === page ? 'page' : undefined}
            >
              <SymbolIcon name={p.icon} size={16} />
              <span className="truncate">{p.name}</span>
            </button>
          ))}
          <button
            type="button"
            className="tool"
            aria-label="New page"
            title="New page"
            onClick={() => open({ kind: 'page' })}
          >
            <Plus size={18} />
          </button>
        </nav>
      )}
      <div className="tools ml-auto flex items-center">
        <a
          href="https://github.com/OSK0020/vesper"
          target="_blank"
          rel="noopener noreferrer"
          className="tool"
          title="Star Vesper on GitHub"
          aria-label="Star Vesper on GitHub"
        >
          <Star size={18} />
        </a>
        <button
          type="button"
          className="tool"
          aria-pressed={preferences.privacy}
          aria-label="Privacy blur"
          title={preferences.privacy ? 'Disable privacy blur' : 'Enable privacy blur'}
          onClick={() => update({ privacy: !preferences.privacy })}
        >
          {preferences.privacy ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
        <button
          type="button"
          className="tool share"
          title="Share card"
          aria-label="Share card"
          onClick={() => open({ kind: 'share' })}
        >
          <Share2 size={18} />
        </button>
        <button
          type="button"
          className="tool"
          title="Settings"
          aria-label="Settings"
          onClick={() => open({ kind: 'settings' })}
        >
          <Settings size={19} />
        </button>
        <button type="button" className="btn btn-primary" onClick={() => open({ kind: 'link' })}>
          <Plus size={18} />
          Add link
        </button>
      </div>
    </header>
  )
}

const dateFormat = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

const Clock = memo(function Clock({
  format,
  showGreeting,
  greetingName,
}: {
  format: Preferences['clock']
  showGreeting: boolean
  greetingName: string
}) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: number | undefined
    function schedule() {
      timer = window.setTimeout(sync, 60_000 - (Date.now() % 60_000))
    }
    function sync() {
      clearTimeout(timer)
      if (document.hidden) return
      setNow(new Date())
      schedule()
    }
    if (!document.hidden) schedule()
    document.addEventListener('visibilitychange', sync)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  const hours = now.getHours()
  const clock = format === '12h' ? hours % 12 || 12 : String(hours).padStart(2, '0')
  const greeting = showGreeting ? timeGreeting(now, greetingName) : null
  return (
    <>
      {format !== 'hidden' && (
        <time dateTime={now.toISOString()}>
          <span className="clock text-clock tabular-nums">
            <span>{clock}</span>
            <span className="clock-separator">:</span>
            <span>{String(now.getMinutes()).padStart(2, '0')}</span>
            {format === '12h' && <small>{hours < 12 ? 'AM' : 'PM'}</small>}
          </span>
          <span className="date flex items-center justify-center">
            <i aria-hidden="true" />
            {dateFormat.format(now)}
            <i aria-hidden="true" />
          </span>
        </time>
      )}
      {greeting && (
        <p className="greeting">
          <span className="greeting-headline">{greeting.headline}</span>
          <span className="greeting-sep" aria-hidden="true">
            ·
          </span>
          <span className="greeting-note">{greeting.note}</span>
        </p>
      )}
    </>
  )
})

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export function Masthead({
  dashboard,
  input,
}: {
  dashboard: Dashboard
  input: RefObject<HTMLInputElement | null>
}) {
  const { preferences, search, query, open } = dashboard
  return (
    <section className="masthead text-center" aria-label="Bookmark search">
      {(preferences.clock !== 'hidden' || preferences.showGreeting) && (
        <Clock
          format={preferences.clock}
          showGreeting={preferences.showGreeting}
          greetingName={preferences.greetingName}
        />
      )}
      <div role="search" className="search-field flex items-center">
        <Search size={20} />
        <input
          type="search"
          aria-label="Search bookmarks"
          ref={input}
          value={query}
          autoComplete="off"
          onChange={e => search(e.target.value)}
          placeholder="Search bookmarks..."
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape') {
              search('')
              input.current?.blur()
            }
            const { filtering, firstLink } = dashboard.results
            if (e.key === 'Enter' && filtering && firstLink) {
              window.open(firstLink.url, '_blank', 'noopener,noreferrer')
            }
          }}
        />
        {query ? (
          <button
            type="button"
            className="tool"
            aria-label="Clear search"
            onClick={() => {
              search('')
              input.current?.focus()
            }}
          >
            <X size={18} />
          </button>
        ) : (
          <button
            type="button"
            className="shortcut"
            title="Open command palette"
            aria-label="Open command palette"
            onClick={() => open({ kind: 'commands' })}
          >
            <kbd className="kbd">{isMac ? '⌘' : 'Ctrl'} K</kbd>
            <Command size={17} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  )
}
