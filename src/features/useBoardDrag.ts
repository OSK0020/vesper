import { useLayoutEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { moveBoard, moveLink } from '../workspace/operations'
import type { Board, Workspace } from '../workspace/model'
import type { Dashboard } from '../workspace/useDashboard'

type Source = { id: string; boardId: string; kind: 'link' | 'board'; origin: Workspace }
type Destination = { boardId: string; before: string | undefined }

export interface BoardDragHandlers {
  onDragStart: (board: Board, event: DragEvent) => void
  onDragOver: (board: Board, event: DragEvent) => void
  onDragLeave: (event: DragEvent) => void
  onDragEnd: () => void
  onDrop: (board: Board, event: DragEvent) => void
}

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

  const boardsByColumn = useMemo(() => {
    const columns = new Map<number, Board[]>()
    for (const board of page.boards) {
      const list = columns.get(board.column)
      if (list) list.push(board)
      else columns.set(board.column, [board])
    }
    return columns
  }, [page.boards])

  const latest = useRef({ workspace, source, over, commit, capture, boardsByColumn })
  useLayoutEffect(() => {
    latest.current = { workspace, source, over, commit, capture, boardsByColumn }
  }, [workspace, source, over, commit, capture, boardsByColumn])

  const handlers = useMemo<BoardDragHandlers>(() => {
    function end() {
      latest.current.source = null
      latest.current.over = null
      setSource(null)
      setOver(null)
    }

    function target(event: DragEvent, board: Board, currentSource: Source) {
      if (currentSource.kind === 'link') {
        const row = event.target instanceof Element && event.target.closest<HTMLElement>('[data-link]')
        if (!row) return undefined
        return lowerHalf(event, row)
          ? (row.nextElementSibling?.getAttribute('data-link') ?? undefined)
          : row.dataset.link
      }
      if (!lowerHalf(event, event.currentTarget)) return board.id
      const siblings = latest.current.boardsByColumn.get(board.column) ?? []
      return siblings[siblings.findIndex(item => item.id === board.id) + 1]?.id
    }

    return {
      onDragStart(board, event) {
        // Delegate to the board so link rows do not need new handlers as drag targets change.
        if (!(event.target instanceof Element)) return
        const link = event.target.closest<HTMLElement>('[data-link]')?.dataset.link
        if (!link && !event.target.closest('header')) return
        const id = link ?? board.id
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('application/x-vesper', id)
        const nextSource: Source = {
          kind: link ? 'link' : 'board',
          id,
          boardId: board.id,
          origin: latest.current.workspace,
        }
        latest.current.source = nextSource
        setSource(nextSource)
      },
      onDragOver(board, event) {
        const { source: currentSource, over: currentOver, workspace: currentWorkspace } = latest.current
        if (!currentSource || currentSource.origin !== currentWorkspace) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        const before = target(event, board, currentSource)
        const hovered = currentOver?.boardId === board.id
        if (!hovered || before !== currentOver.before) {
          const nextOver: Destination = { boardId: board.id, before }
          latest.current.over = nextOver
          setOver(nextOver)
        }
      },
      onDragLeave(event) {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) {
          latest.current.over = null
          setOver(current => (current ? null : current))
        }
      },
      onDragEnd: end,
      onDrop(board, event) {
        const {
          source: currentSource,
          workspace: currentWorkspace,
          commit: save,
          capture: snap,
        } = latest.current
        if (!currentSource) return
        event.preventDefault()
        const before = target(event, board, currentSource)
        end()
        if (currentSource.origin !== currentWorkspace) return
        if (currentSource.kind === 'link') {
          if (before === currentSource.id) return
          snap('link')
          save(moveLink(currentWorkspace, currentSource.id, board.id, before), 'Link moved')
        } else if (currentSource.id !== board.id) {
          snap('board')
          save(moveBoard(currentWorkspace, currentSource.id, board.column, before), 'Board moved')
        }
      },
    }
  }, [])

  function boardDropFor(boardId: string): 'before' | 'after' | undefined {
    if (source?.kind !== 'board' || source.id === boardId || over?.boardId !== boardId) return undefined
    return over.before === boardId ? 'before' : 'after'
  }

  return {
    handlers,
    dragging: !!source,
    movingBoardId: source?.kind === 'board' ? source.id : undefined,
    movingLink: source?.kind === 'link' ? source : undefined,
    linkTarget: source?.kind === 'link' ? over : undefined,
    boardDropFor,
  }
}
