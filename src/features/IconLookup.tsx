import { useMemo } from 'react'
import { missingLogoCount } from '../ui/siteLogos'
import type { Workspace } from '../workspace/model'

interface Props {
  workspace: Workspace
  onChange: (enabled: boolean) => void
}

export function IconLookup({ workspace, onChange }: Props) {
  const { pages, preferences } = workspace
  const count = useMemo(() => missingLogoCount(pages), [pages])

  return (
    <label className="flex items-center justify-between gap-3">
      <span>
        Look up missing icons
        <small className="mt-0.5 block text-caption text-muted">
          {count > 0 && (count === 1 ? '1 site has no local logo. ' : count + ' sites have no local logo. ')}
          Sends site domains to Google, then to DuckDuckGo if Google fails.
          {preferences.privacy && ' Paused while privacy blur is on.'}
        </small>
      </span>
      <input
        type="checkbox"
        className="toggle toggle-sm shrink-0"
        checked={preferences.remoteIcons}
        onChange={event => onChange(event.currentTarget.checked)}
      />
    </label>
  )
}
