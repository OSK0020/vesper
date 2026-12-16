import { accentAt, domain, isBoardColor, isEmbeddedLogo, isColumn, normalizeUrl, uid } from './model.ts'
import type { Board, Bookmark, Page, Workspace } from './model.ts'
import { isStarterSample } from './sample.ts'

type NamedInput = { id?: string; name: string; icon: string }
type BoardInput = NamedInput & Pick<Board, 'column' | 'color'> & { pageId: string }
type LinkInput = Pick<Bookmark, 'title' | 'url' | 'description' | 'icon'> & {
  id?: string
  pageId: string
  boardId?: string
  newBoardName?: string
}

export function pageById(workspace: Workspace, id: string): Page {
  const page = workspace.pages.find(p => p.id === id)
  if (!page) throw new Error('Choose an existing page.')
  return page
}

function locateBoard(workspace: Workspace, id: string) {
  for (const page of workspace.pages) {
    const board = page.boards.find(b => b.id === id)
    if (board) return { page, board }
  }
  throw new Error('This board no longer exists.')
}

function locateLink(workspace: Workspace, id: string) {
  for (const page of workspace.pages) {
    for (const board of page.boards) {
      const link = board.links.find(l => l.id === id)
      if (link) return { page, board, link }
    }
  }
  throw new Error('This link no longer exists.')
}

function namedFields(kind: 'page' | 'board', siblings: Page[] | Board[], input: NamedInput) {
  const name = input.name.trim()
  const icon = input.icon.trim()
  if (!name) throw new Error(`Enter a ${kind} name.`)
  if (!icon) throw new Error(`Choose a ${kind} icon.`)
  const key = name.toUpperCase()
  if (siblings.some(item => item.id !== input.id && item.name.toUpperCase() === key)) {
    throw new Error(`A ${kind} with that name already exists.`)
  }
  return { name, icon }
}

export function suggestColumn(page: Page): number {
  const counts = [0, 0, 0, 0]
  for (const { column } of page.boards) counts[column] = (counts[column] ?? 0) + 1
  if (!counts[3]) counts.pop()
  return counts.indexOf(Math.min(...counts))
}

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  const index = items.findIndex(i => i.id === item.id)
  if (index === -1) return [...items, item]
  const result = items.slice()
  result[index] = item
  return result
}

function insert<T extends { id: string }>(items: T[], item: T, beforeId?: string): T[] {
  const result = items.filter(i => i.id !== item.id)
  const index = beforeId === undefined ? result.length : result.findIndex(i => i.id === beforeId)
  if (index === -1) throw new Error('That position is no longer available.')
  result.splice(index, 0, item)
  return result
}

function withPage(workspace: Workspace, page: Page): Workspace {
  return { ...workspace, pages: upsert(workspace.pages, page) }
}

function withBoard(workspace: Workspace, pageId: string, board: Board): Workspace {
  const page = pageById(workspace, pageId)
  return withPage(workspace, { ...page, boards: upsert(page.boards, board) })
}

export function savePage(workspace: Workspace, input: NamedInput): Workspace {
  const current = input.id === undefined ? undefined : pageById(workspace, input.id)
  const page = {
    id: current?.id ?? uid(),
    ...namedFields('page', workspace.pages, input),
    boards: current?.boards ?? [],
  }
  return { ...withPage(workspace, page), activePageId: page.id }
}

function buildBoard(page: Page, input: BoardInput, current?: Board): Board {
  if (!isColumn(input.column)) throw new Error('Choose a column from 1 to 4.')
  if (!isBoardColor(input.color)) throw new Error('Choose a board color.')
  return {
    id: current?.id ?? uid(),
    ...namedFields('board', page.boards, input),
    column: input.column,
    color: input.color,
    links: current?.links ?? [],
  }
}

export function saveBoard(workspace: Workspace, input: BoardInput): Workspace {
  const page = pageById(workspace, input.pageId)
  const current = input.id === undefined ? undefined : locateBoard(workspace, input.id)
  const board = buildBoard(page, input, current?.board)
  const next =
    current && (current.page.id !== page.id || current.board.column !== board.column)
      ? removeBoard(workspace, board.id)
      : workspace
  return { ...withBoard(next, page.id, board), activePageId: page.id }
}

function destinationBoard(page: Page, input: LinkInput) {
  if (input.boardId && input.newBoardName?.trim()) throw new Error('Choose one destination board.')
  if (input.boardId) {
    const board = page.boards.find(b => b.id === input.boardId)
    if (!board) throw new Error('Choose a board on the selected page.')
    return board
  }
  return buildBoard(page, {
    pageId: page.id,
    name: input.newBoardName ?? '',
    icon: 'folder',
    column: suggestColumn(page),
    color: accentAt(page.boards.length),
  })
}

export function saveLink(workspace: Workspace, input: LinkInput): Workspace {
  const url = normalizeUrl(input.url)
  if (!url) throw new Error('Enter a valid HTTP or HTTPS address.')
  const page = pageById(workspace, input.pageId)
  const board = destinationBoard(page, input)
  const current = input.id === undefined ? undefined : locateLink(workspace, input.id)
  const now = new Date().toISOString()
  const link: Bookmark = {
    ...current?.link,
    id: current?.link.id ?? uid(),
    title: input.title.trim() || domain(url),
    url,
    createdAt: current?.link.createdAt ?? now,
    updatedAt: now,
  }
  if (input.icon) {
    if (!isEmbeddedLogo(input.icon)) throw new Error('Choose a valid logo image.')
    link.icon = input.icon
  } else if (input.icon === '' || (current && domain(current.link.url) !== domain(url))) {
    delete link.icon
  }
  if (input.description !== undefined) {
    if (input.description.trim()) link.description = input.description.trim()
    else delete link.description
  }
  const next = current && current.board.id !== board.id ? detachLink(workspace, current) : workspace
  const updated = { ...board, links: upsert(board.links, link) }
  return { ...withBoard(next, page.id, updated), activePageId: page.id }
}

export function removePage(workspace: Workspace, id: string): Workspace {
  const index = workspace.pages.findIndex(page => page.id === id)
  if (index === -1) throw new Error('This page no longer exists.')
  const pages = workspace.pages.filter(page => page.id !== id)
  const replacement = pages[index] ?? pages.at(-1)
  if (!replacement) throw new Error('Keep at least one page.')
  const activePageId = workspace.activePageId === id ? replacement.id : workspace.activePageId
  return { ...workspace, pages, activePageId }
}

export function removeBoard(workspace: Workspace, id: string): Workspace {
  const { page } = locateBoard(workspace, id)
  return withPage(workspace, { ...page, boards: page.boards.filter(board => board.id !== id) })
}

function detachLink(workspace: Workspace, { page, board, link }: ReturnType<typeof locateLink>): Workspace {
  return withBoard(workspace, page.id, { ...board, links: board.links.filter(item => item.id !== link.id) })
}

export function removeLink(workspace: Workspace, id: string): Workspace {
  return detachLink(workspace, locateLink(workspace, id))
}

export function moveBoard(workspace: Workspace, id: string, column: number, beforeId?: string): Workspace {
  if (!isColumn(column)) throw new Error('Choose a column from 1 to 4.')
  const { page, board } = locateBoard(workspace, id)
  if (beforeId === id && column === board.column) return workspace
  if (beforeId !== undefined && !page.boards.some(b => b.id === beforeId && b.column === column)) {
    throw new Error('Choose a board in the target column.')
  }
  const boards = insert(page.boards, { ...board, column }, beforeId)
  return withPage(workspace, { ...page, boards })
}

export function moveLink(workspace: Workspace, id: string, boardId: string, beforeId?: string): Workspace {
  const current = locateLink(workspace, id)
  const { page, board } = locateBoard(workspace, boardId)
  const sameBoard = current.board.id === boardId
  if (beforeId === id && sameBoard) return workspace
  const links = insert(board.links, current.link, beforeId)
  const next = sameBoard ? workspace : detachLink(workspace, current)
  return { ...withBoard(next, page.id, { ...board, links }), activePageId: page.id }
}

export function sortPageLinks(workspace: Workspace, pageId: string): Workspace {
  const page = pageById(workspace, pageId)
  let changed = false
  const boards = page.boards.map(board => {
    if (board.links.length < 2) return board
    const sorted = board.links
      .slice()
      .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }))
    if (sorted.every((item, index) => item === board.links[index])) return board
    changed = true
    return { ...board, links: sorted }
  })
  return changed ? withPage(workspace, { ...page, boards }) : workspace
}

export function dedupePageLinks(
  workspace: Workspace,
  pageId: string,
): { workspace: Workspace; removed: number } {
  const page = pageById(workspace, pageId)
  let removed = 0
  const boards = page.boards.map(board => {
    const seen = new Set<string>()
    const unique: Bookmark[] = []
    for (const link of board.links) {
      const key = normalizeUrl(link.url) ?? link.url
      if (seen.has(key)) {
        removed++
        continue
      }
      seen.add(key)
      unique.push(link)
    }
    return unique.length === board.links.length ? board : { ...board, links: unique }
  })
  return removed > 0
    ? { workspace: withPage(workspace, { ...page, boards }), removed }
    : { workspace, removed: 0 }
}

export interface MergeSummary {
  workspace: Workspace
  addedPages: number
  addedBoards: number
  addedLinks: number
  skippedDuplicates: number
}

// Merge an imported or synced workspace into the current workspace without creating duplicate URLs.
export function mergeWorkspaces(current: Workspace, incoming: Workspace): MergeSummary {
  // On a brand-new untouched starter workspace, first import replaces the sample boards cleanly.
  const incomingLinksTotal = incoming.pages.reduce(
    (sum, p) => sum + p.boards.reduce((count, b) => count + b.links.length, 0),
    0,
  )
  if (incomingLinksTotal > 0 && isStarterSample(current)) {
    const cleanPages: Page[] = incoming.pages.map(page => ({
      ...page,
      id: uid(),
      boards: page.boards.map((board, index) => ({
        ...board,
        id: uid(),
        color: isBoardColor(board.color) ? board.color : accentAt(index),
        links: board.links.map(link => ({ ...link, id: uid() })),
      })),
    }))
    const addedBoards = cleanPages.reduce((sum, p) => sum + p.boards.length, 0)
    return {
      workspace: {
        activePageId: cleanPages[0]?.id ?? current.activePageId,
        preferences: current.preferences,
        pages: cleanPages,
      },
      addedPages: cleanPages.length,
      addedBoards,
      addedLinks: incomingLinksTotal,
      skippedDuplicates: 0,
    }
  }

  const usedIds = new Set<string>()
  for (const page of current.pages) {
    usedIds.add(page.id)
    for (const board of page.boards) {
      usedIds.add(board.id)
      for (const link of board.links) usedIds.add(link.id)
    }
  }
  const freshId = (candidate?: string) => {
    let next = candidate?.trim() ?? ''
    while (!next || usedIds.has(next)) next = uid()
    usedIds.add(next)
    return next
  }

  let addedPages = 0
  let addedBoards = 0
  let addedLinks = 0
  let skippedDuplicates = 0

  const pages = current.pages.map(page => ({
    ...page,
    boards: page.boards.map(board => ({ ...board, links: board.links.slice() })),
  }))

  const pageByName = new Map(pages.map(page => [page.name.trim().toUpperCase(), page]))

  for (const inPage of incoming.pages) {
    const pageKey = inPage.name.trim().toUpperCase() || 'HOME'
    let targetPage = pageByName.get(pageKey)
    if (!targetPage) {
      targetPage = {
        id: freshId(inPage.id),
        name: inPage.name.trim() || 'Imported',
        icon: inPage.icon || 'folder',
        boards: [],
      }
      pages.push(targetPage)
      pageByName.set(pageKey, targetPage)
      addedPages++
    }

    const boardByName = new Map(targetPage.boards.map(board => [board.name.toUpperCase(), board]))
    // Track all normalized URLs across the page so moving a link into a different folder doesn't duplicate it either.
    const pageUrls = new Set<string>()
    for (const board of targetPage.boards) {
      for (const link of board.links) pageUrls.add(normalizeUrl(link.url) ?? link.url)
    }

    for (const inBoard of inPage.boards) {
      const boardKey = inBoard.name.trim().toUpperCase() || 'GENERAL'
      let targetBoard = boardByName.get(boardKey)
      const linksToAdd: Bookmark[] = []

      for (const inLink of inBoard.links) {
        const key = normalizeUrl(inLink.url) ?? inLink.url
        if (pageUrls.has(key)) {
          skippedDuplicates++
          // Upgrade missing embedded icon if the incoming link carries a valid local logo.
          if (targetBoard && isEmbeddedLogo(inLink.icon)) {
            const existingIndex = targetBoard.links.findIndex(
              item => (normalizeUrl(item.url) ?? item.url) === key && !isEmbeddedLogo(item.icon),
            )
            const existing = existingIndex >= 0 ? targetBoard.links[existingIndex] : undefined
            if (existing) targetBoard.links[existingIndex] = { ...existing, icon: inLink.icon }
          }
          continue
        }
        pageUrls.add(key)
        linksToAdd.push({ ...inLink, id: freshId(inLink.id) })
      }

      if (!targetBoard) {
        if (!linksToAdd.length && inBoard.links.length > 0) continue
        targetBoard = {
          id: freshId(inBoard.id),
          name: inBoard.name.trim() || 'General',
          icon: inBoard.icon || 'folder',
          color: isBoardColor(inBoard.color) ? inBoard.color : accentAt(targetPage.boards.length),
          column: suggestColumn(targetPage),
          links: linksToAdd,
        }
        targetPage.boards.push(targetBoard)
        boardByName.set(boardKey, targetBoard)
        addedBoards++
        addedLinks += linksToAdd.length
      } else if (linksToAdd.length > 0) {
        targetBoard.links.push(...linksToAdd)
        addedLinks += linksToAdd.length
      }
    }
  }

  if (addedPages === 0 && addedBoards === 0 && addedLinks === 0) {
    return { workspace: current, addedPages, addedBoards, addedLinks, skippedDuplicates }
  }
  return {
    workspace: { ...current, pages },
    addedPages,
    addedBoards,
    addedLinks,
    skippedDuplicates,
  }
}
