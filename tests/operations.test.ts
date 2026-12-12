import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultPreferences } from '../src/workspace/model.ts'
import type { Workspace } from '../src/workspace/model.ts'
import {
  moveBoard,
  moveLink,
  removeBoard,
  removeLink,
  removePage,
  saveBoard,
  saveLink,
  savePage,
  suggestColumn,
} from '../src/workspace/operations.ts'
import { boardAt, pageAt } from './fixtures.ts'

const board = { name: 'Reading', icon: 'folder', color: '#89abcd', column: 0 }
const link = { url: 'https://example.org/', title: 'Example' }

function workspace(): Workspace {
  return {
    activePageId: 'home',
    preferences: defaultPreferences,
    pages: [
      {
        id: 'home',
        name: 'Home',
        icon: 'home',
        boards: [
          {
            ...board,
            id: 'a',
            links: [
              { ...link, id: '1', category: 'Dev', description: 'Saved notes', createdAt: '2025-06-06' },
              { ...link, id: '2' },
            ],
          },
          { ...board, id: 'b', name: 'Later', column: 1, links: [{ ...link, id: '3' }] },
        ],
      },
      { id: 'work', name: 'Work', icon: 'briefcase', boards: [{ ...board, id: 'c', links: [] }] },
    ],
  }
}

test('a new page is reachable before adding boards and deleting it selects a surviving page', () => {
  const initial = workspace()
  const added = savePage(initial, { name: '  Travel  ', icon: 'globe' })
  const page = pageAt(added, 2)
  assert.equal(page.name, 'Travel')
  assert.equal(page.id, added.activePageId)
  assert.deepEqual(page.boards, [])
  const renamed = savePage(added, { ...page, name: 'Paris' })
  assert.equal(pageAt(renamed, 2).name, 'Paris')
  assert.throws(() => savePage(renamed, { ...page, name: ' HOME ' }), /already exists/)
  const next = removePage(renamed, page.id)
  assert.equal(next.activePageId, 'work')
  const last = removePage(next, 'home')
  assert.equal(last.activePageId, 'work')
  assert.throws(() => removePage(last, 'work'), /at least one page/)
  assert.deepEqual(initial, workspace())
})

test('board names are unique within one page and edits preserve all children', () => {
  const initial = workspace()
  const updated = saveBoard(initial, { ...board, id: 'a', name: 'Read', color: '#aabbcc', pageId: 'home' })
  assert.equal(boardAt(updated).name, 'Read')
  assert.deepEqual(pageAt(updated, 1), pageAt(initial, 1))
  assert.throws(() => saveBoard(updated, { ...board, name: ' read ', pageId: 'home' }), /already exists/)
  assert.throws(() => saveBoard(initial, { ...board, pageId: 'work', id: 'a' }), /already exists/)
  const moved = saveBoard(updated, { ...board, id: 'a', name: 'Read', pageId: 'work' })
  assert.equal(moved.activePageId, 'work')
  assert.deepEqual(
    pageAt(moved).boards.map(b => b.id),
    ['b'],
  )
  assert.deepEqual(boardAt(moved, 1, 1).links, boardAt(initial).links)
  const removed = removeBoard(initial, 'a')
  assert.deepEqual(pageAt(removed, 1), pageAt(initial, 1))
  assert.deepEqual(initial, workspace())
})

test('deleting one bookmark preserves duplicate URLs and empty boards', () => {
  const initial = workspace()
  const next = removeLink(initial, '1')
  assert.deepEqual(
    pageAt(next).boards.map(b => b.links.map(l => l.id)),
    [['2'], ['3']],
  )
  assert.deepEqual(boardAt(removeLink(next, '2')).links, [])
  assert.deepEqual(initial, workspace())
})

test('saving a link can create its target board, add HTTPS and derive a title', () => {
  const saved = saveLink(workspace(), {
    pageId: 'home',
    newBoardName: '  Design  ',
    title: '',
    url: ' www.example.com/docs ',
  })
  const created = boardAt(saved, 0, 2)
  assert.equal(created.name, 'Design')
  assert.equal(created.column, 2)
  const [bookmark] = created.links
  assert.ok(bookmark)
  assert.equal(bookmark.title, 'example.com')
  assert.equal(bookmark.url, 'https://www.example.com/docs')
  assert.equal(suggestColumn(pageAt(saved)), 0)
  assert.throws(() => saveLink(saved, { ...link, pageId: 'home', newBoardName: 'DESIGN' }), /already exists/)
})

test('automatic placement uses the least crowded column and respects four-column pages', () => {
  let state = workspace()
  for (const column of [2, 0, 1, 2]) {
    const page = pageAt(state)
    assert.equal(suggestColumn(page), column)
    const name = 'News ' + page.boards.length
    state = saveBoard(state, { ...board, pageId: 'home', name, column })
  }
  assert.equal(suggestColumn(pageAt(state)), 0)
  const four = saveBoard(state, { ...board, pageId: 'home', name: 'Work', column: 3 })
  assert.equal(suggestColumn(pageAt(four)), 3)
})

test('editing and moving a bookmark preserves metadata and updates the correct parent', () => {
  const initial = workspace()
  const input = { ...link, id: '1', pageId: 'home', boardId: 'a', title: 'New title' }
  const edited = saveLink(initial, input)
  assert.deepEqual(
    boardAt(edited).links.map(l => l.title),
    ['New title', 'Example'],
  )
  const saved = saveLink(edited, { ...input, pageId: 'work', boardId: 'c' })
  assert.equal(saved.activePageId, 'work')
  assert.deepEqual(
    boardAt(saved).links.map(l => l.id),
    ['2'],
  )
  const [moved] = boardAt(saved, 1).links
  assert.ok(moved)
  assert.equal(moved.category, 'Dev')
  assert.equal(moved.description, 'Saved notes')
  assert.equal(moved.createdAt, '2025-06-06')
  const cleared = saveLink(saved, { ...input, description: ' ' })
  const returned = boardAt(cleared).links[1]
  assert.ok(returned)
  assert.equal(returned.id, input.id)
  assert.equal(returned.description, undefined)
  assert.deepEqual(initial, workspace())
})

test('board drag targets a specific position or the end of a column', () => {
  const initial = workspace()
  const moved = moveBoard(initial, 'b', 0, 'a')
  assert.deepEqual(
    pageAt(moved).boards.map(b => [b.id, b.column]),
    [
      ['b', 0],
      ['a', 0],
    ],
  )
  assert.deepEqual(
    pageAt(moveBoard(moved, 'b', 0)).boards.map(b => b.id),
    ['a', 'b'],
  )
  assert.deepEqual(moveBoard(moved, 'b', 0, 'b'), moved)
  assert.throws(() => moveBoard(initial, 'a', 1, 'c'), /target column/)
  assert.deepEqual(initial, workspace())
})

test('link drag works within a board, between siblings and across pages', () => {
  const initial = workspace()
  const reordered = moveLink(initial, '2', 'a', '1')
  assert.deepEqual(
    boardAt(reordered).links.map(l => l.id),
    ['2', '1'],
  )
  const moved = moveLink(reordered, '1', 'b', '3')
  assert.deepEqual(
    pageAt(moved).boards.map(b => b.links.map(l => l.id)),
    [['2'], ['1', '3']],
  )
  const across = moveLink(moved, '3', 'c')
  assert.equal(across.activePageId, 'work')
  assert.deepEqual(
    boardAt(across, 1).links.map(l => l.id),
    ['3'],
  )
  assert.deepEqual(moveLink(initial, '2', 'a', '2'), initial)
  assert.throws(() => moveLink(initial, '1', 'b', '2'), /position/)
  assert.deepEqual(initial, workspace())
})

test('invalid and stale form destinations fail without overwriting data', () => {
  const initial = workspace()
  const input = { ...link, pageId: 'home', boardId: 'a' }
  assert.throws(() => saveLink(initial, { ...input, url: 'javascript:alert(1)' }), /HTTP/)
  assert.throws(() => saveLink(initial, { ...input, id: 'gone' }), /no longer exists/)
  assert.throws(() => saveLink(initial, { ...input, boardId: 'c' }), /selected page/)
  assert.throws(() => savePage(initial, { name: ' ', icon: 'home' }), /name/)
  assert.throws(() => saveBoard(initial, { ...board, pageId: 'home', color: 'red' }), /color/)
  assert.throws(() => saveBoard(initial, { ...board, pageId: 'home', column: 4 }), /column/)
  assert.throws(() => moveBoard(initial, 'a', -1), /column/)
  assert.deepEqual(initial, workspace())
})
