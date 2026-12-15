import { decodeWorkspace, encodeWorkspace } from './codec.ts'
import type { Workspace } from './model.ts'

export const storageKey = 'vesper_workspace_v3'
export const guideSeenKey = 'vesper_guide_seen'

export function shouldShowWelcomeGuide(): boolean {
  try {
    return (
      localStorage.getItem(guideSeenKey) === null &&
      localStorage.getItem(storageKey) === null &&
      localStorage.getItem('vesper_bookmarks_data') === null &&
      localStorage.getItem('vesper_boards_meta') === null
    )
  } catch {
    return false
  }
}

export function markGuideSeen(): void {
  try {
    localStorage.setItem(guideSeenKey, '1')
  } catch {
    // Ignore storage write errors in restricted browsing modes.
  }
}

function parseStoredValue(value: string): unknown {
  return JSON.parse(value)
}

export function loadWorkspace(seed: Workspace): { workspace: Workspace; error?: string } {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved !== null) return { workspace: decodeWorkspace(parseStoredValue(saved)) }

    const links = localStorage.getItem('vesper_bookmarks_data')
    const boards = localStorage.getItem('vesper_boards_meta')
    const glassMode = localStorage.getItem('vesper_glass_mode')
    const brightnessMode = localStorage.getItem('vesper_brightness_mode')
    if (links === null && boards === null && !glassMode && !brightnessMode) return { workspace: seed }

    const migrated = decodeWorkspace(
      {
        importedBookmarks: links === null ? [] : parseStoredValue(links),
        importedBoardsMeta: boards === null ? [] : parseStoredValue(boards),
        importedPreferences: { glassMode, brightnessMode },
      },
      seed.preferences,
    )
    const workspace =
      links === null && boards === null ? { ...seed, preferences: migrated.preferences } : migrated
    return { workspace }
  } catch {
    // The caller must keep saving disabled so a failed read never overwrites the original.
    return { workspace: seed, error: 'Could not read your saved workspace. Your browser data is untouched.' }
  }
}

export function saveWorkspace(workspace: Workspace): void {
  localStorage.setItem(storageKey, encodeWorkspace(workspace))
}

const allLocalKeys = [
  storageKey,
  guideSeenKey,
  'vesper_bookmarks_data',
  'vesper_boards_meta',
  'vesper_glass_mode',
  'vesper_brightness_mode',
] as const

export function clearAllLocalData(): void {
  try {
    for (const key of allLocalKeys) localStorage.removeItem(key)
  } catch {
    // Ignore storage removal errors in restricted browsing modes.
  }
}
