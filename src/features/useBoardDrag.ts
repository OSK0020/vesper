import { useState, type DragEvent } from 'react'
import { moveBoard, moveLink } from '../workspace/operations'
import type { Board, Workspace } from '../workspace/model'
import type { Dashboard } from '../workspace/useDashboard'

type Source = { id: string; boardId: string; kind: 'link' | 'board'; origin: Workspace }
type Destination = { boardId: string; before: string | undefined }

function lowerHalf(event: DragEvent, node: Element) {
  const bounds = node.getBoundingClientRect()
  return event.clientY >= bounds.top + bounds.height / 2
}

export function useBoardDrag(
  { page, commit, workspace }: Dashboard,
  capture: (kind: Source['kind']) => void,
) {
  const [source, setSource] = useState<Source | null>(null)
  const [over, setOver] = useState<Destination | null>(null)

  function end() {
    setSource(null)
    setOver(null)
  }

  function target(event: DragEvent, board: Board) {
    if (source?.kind === 'link') {
      const row = event.target instanceof Element && event.target.closest<HTMLElement>('[data-link]')
      if (!row) return undefined
      return lowerHalf(event, row)
        ? (row.nextElementSibling?.getAttribute('data-link') ?? undefined)
        : row.dataset.link
    }
    if (!lowerHalf(event, event.currentTarget)) return board.id
    const siblings = page.boards.filter(item => item.column === board.column)
    return siblings[siblings.findIndex(item => item.id === board.id) + 1]?.id
  }

  function zone(board: Board) {
    const hovered = over?.boardId === board.id
    const linkTarget = hovered && source?.kind === 'link'
    const boardTarget = hovered && source?.kind === 'board' && source.id !== board.id
    return {
      'data-moving': source?.kind === 'board' && source.id === board.id,
      'data-target': linkTarget,
      'data-drop': boardTarget ? (over.before === board.id ? 'before' : 'after') : undefined,
      onDragStart(event: DragEvent) {
        // Delegate to the board so link rows do not need new handlers as drag targets change.
        if (!(event.target instanceof Element)) return
        const link = event.target.closest<HTMLElement>('[data-link]')?.dataset.link
        if (!link && !event.target.closest('header')) return
        const id = link ?? board.id
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('application/x-vesper', id)
        setSource({ kind: link ? 'link' : 'board', id, boardId: board.id, origin: workspace })
      },
      onDragOver(event: DragEvent) {
        if (!source || source.origin !== workspace) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        const before = target(event, board)
        if (!hovered || before !== over.before) setOver({ boardId: board.id, before })
      },
      onDragLeave(event: DragEvent) {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)))
          setOver(null)
      },
      onDragEnd: end,
      onDrop(event: DragEvent) {
        if (!source) return
        event.preventDefault()
        end()
        if (source.origin !== workspace) return
        const before = target(event, board)
        if (source.kind === 'link') {
          if (before === source.id) return
          capture('link')
          commit(moveLink(workspace, source.id, board.id, before), 'Link moved')
        } else if (source.id !== board.id) {
          capture('board')
          commit(moveBoard(workspace, source.id, board.column, before), 'Board moved')
        }
      },
    }
  }

  return {
    zone,
    dragging: !!source,
    movingLink: source?.kind === 'link' ? source : undefined,
    linkTarget: source?.kind === 'link' ? over : undefined,
  }
}
