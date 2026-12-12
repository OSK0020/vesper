import type { Board, Bookmark, Page } from './model.ts'

type BoardColumn = [Board, ...Board[]]

export function matchesLink(link: Bookmark, query: string) {
  return (
    link.title.toLowerCase().includes(query) ||
    link.url.toLowerCase().includes(query) ||
    !!link.description?.toLowerCase().includes(query)
  )
}

export function pageResults(page: Page, text: string) {
  const query = text.trim().toLowerCase()
  const groups = new Map<number, BoardColumn>()
  let boardCount = 0
  let linkCount = 0
  for (const board of page.boards) {
    const links =
      !query || board.name.toLowerCase().includes(query)
        ? board.links
        : board.links.filter(link => matchesLink(link, query))
    if (links !== board.links && !links.length) continue
    const result = links.length === board.links.length ? board : { ...board, links }
    const group = groups.get(board.column)
    if (group) group.push(result)
    else groups.set(board.column, [result])
    boardCount++
    linkCount += links.length
  }
  const columns = Array.from(groups.values()).sort((a, b) => a[0].column - b[0].column)
  let firstLink: Bookmark | undefined
  for (const column of columns) {
    firstLink = column.find(board => board.links.length)?.links[0]
    if (firstLink) break
  }
  return { columns, boardCount, linkCount, firstLink, filtering: !!query }
}
