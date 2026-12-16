import { memo, useEffect, useRef, useState, type RefObject } from 'react'
import { ArrowUpRight, Command, Ellipsis, Eye, EyeOff, Plus, Search, Settings, Share2, X } from 'lucide-react'
import { useT } from '../i18n'
import { SymbolIcon } from '../ui/Icons'
import type { Dashboard } from '../workspace/useDashboard'
import { safeHttpUrl, type Preferences } from '../workspace/model'

export function Header({ dashboard }: { dashboard: Dashboard }) {
  const { workspace, page, preferences, mobileFocused, open, update, selectPage } = dashboard
  const t = useT()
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
            <div key={p.id} className="page-tab">
              <button
                type="button"
                className="page-select"
                ref={p === page ? active : undefined}
                onClick={() => selectPage(p.id)}
                aria-current={p === page ? 'page' : undefined}
              >
                <SymbolIcon name={p.icon} size={16} />
                <span className="truncate">{p.name}</span>
              </button>
              <button
                type="button"
                className="tool page-edit"
                aria-label={`Edit ${p.name} page`}
                title={`Edit or delete ${p.name}`}
                onClick={() => open({ kind: 'page', page: p })}
              >
                <Ellipsis size={13} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="tool"
            aria-label={t('newPage')}
            title={t('newPage')}
            onClick={() => open({ kind: 'page' })}
          >
            <Plus size={18} />
          </button>
        </nav>
      )}
      <div className="tools ms-auto flex items-center">
        <a
          href="https://github.com/OSK0020/vesper"
          target="_blank"
          rel="noopener noreferrer"
          className="tool repo-link"
          title={t('githubRepo')}
          aria-label={t('githubRepo')}
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.4-5.26 5.68.41.36.78 1.07.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
          </svg>
          <ArrowUpRight size={11} strokeWidth={2.5} className="repo-ext" aria-hidden="true" />
        </a>
        <button
          type="button"
          className="tool"
          aria-pressed={preferences.privacy}
          aria-label={t('privacyBlur')}
          title={preferences.privacy ? t('disablePrivacy') : t('enablePrivacy')}
          onClick={() => update({ privacy: !preferences.privacy })}
        >
          {preferences.privacy ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
        <button
          type="button"
          className="tool share"
          title={t('shareCard')}
          aria-label={t('shareCard')}
          onClick={() => open({ kind: 'share' })}
        >
          <Share2 size={18} />
        </button>
        <button
          type="button"
          className="tool"
          title={t('settings')}
          aria-label={t('settings')}
          onClick={() => open({ kind: 'settings' })}
        >
          <Settings size={19} />
        </button>
        <button type="button" className="btn btn-primary" onClick={() => open({ kind: 'link' })}>
          <Plus size={18} />
          {t('addLink')}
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
  const t = useT()
  const hours = now.getHours()
  const clock = format === '12h' ? hours % 12 || 12 : String(hours).padStart(2, '0')
  const trimmedName = greetingName.trim()
  const nameSuffix = trimmedName ? `, ${trimmedName}` : ''
  const greeting = showGreeting
    ? hours >= 5 && hours <= 11
      ? { headline: `${t('goodMorning')}${nameSuffix}`, note: t('greetingMorningNote') }
      : hours >= 12 && hours <= 17
        ? { headline: `${t('goodAfternoon')}${nameSuffix}`, note: t('greetingAfternoonNote') }
        : hours >= 18 && hours <= 21
          ? { headline: `${t('goodEvening')}${nameSuffix}`, note: t('greetingEveningNote') }
          : { headline: `${t('lateNight')}${nameSuffix}`, note: t('greetingNightNote') }
    : null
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
  const t = useT()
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
          aria-label={t('searchAria')}
          ref={input}
          value={query}
          autoComplete="off"
          onChange={e => search(e.target.value)}
          placeholder={t('searchPlaceholder')}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape') {
              search('')
              input.current?.blur()
            }
            const { filtering, firstLink } = dashboard.results
            if (e.key === 'Enter' && filtering && firstLink) {
              const safe = safeHttpUrl(firstLink.url)
              if (safe) window.open(safe, '_blank', 'noopener,noreferrer')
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
