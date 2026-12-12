import assert from 'node:assert/strict'
import type { Workspace } from '../src/workspace/model.ts'

export function pageAt(workspace: Workspace, index = 0) {
  const page = workspace.pages[index]
  assert.ok(page, 'Expected a page at index ' + index)
  return page
}

export function boardAt(workspace: Workspace, pageIndex = 0, boardIndex = 0) {
  const page = pageAt(workspace, pageIndex)
  const board = page.boards[boardIndex]
  assert.ok(board, 'Expected a board at index ' + boardIndex + ' on ' + page.name)
  return board
}
