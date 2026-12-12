import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pageResults } from '../src/workspace/search.ts'
import type { Page } from '../src/workspace/model.ts'

const common = { icon: 'folder', color: '#000000' }
const page: Page = {
  id: 'page',
  name: 'Home',
  icon: 'home',
  boards: [
    {
      ...common,
      column: 2,
      name: 'Writing',
      id: 'writing',
      links: [{ id: '2', title: 'Notes', url: 'https://example.com/notes', description: 'Design checklist' }],
    },
    { ...common, column: 0, name: 'Empty', id: 'empty', links: [] },
    {
      ...common,
      column: 1,
      name: 'Design',
      id: 'design',
      links: [{ id: '1', title: 'Sketch', url: 'https://sketch.com/' }],
    },
  ],
}

test('a board match includes the whole board and results open in visible column order', () => {
  const result = pageResults(page, ' DESIGN ')
  assert.equal(result.boardCount, 2)
  assert.equal(result.linkCount, 2)
  assert.equal(result.firstLink?.id, '1')
  assert.equal(page.boards[0]?.id, 'writing')
  assert.equal(pageResults(page, 'checklist').firstLink?.title, 'Notes')
  assert.equal(pageResults(page, '/notes').linkCount, 1)
})

test('empty boards are searchable, and a blank search shows every board', () => {
  assert.equal(pageResults(page, 'empty').boardCount, 1)
  assert.equal(pageResults(page, '  ').boardCount, 3)
  assert.equal(pageResults(page, '  ').filtering, false)
  assert.equal(pageResults(page, 'missing').firstLink, undefined)
})
