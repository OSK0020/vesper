import { expect, test, type Page } from '@playwright/test'

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement
    return root.scrollWidth - root.clientWidth
  })
  expect(overflow).toBeLessThanOrEqual(1)
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([])
})

test('four columns reflow without clipping long names or bookmark actions', async ({ page }) => {
  const links = Array.from({ length: 4 }, (_, column) => ({
    pageName: 'Research'.repeat(16),
    boardName: 'Board' + column + 'Reference'.repeat(14),
    boardColumnIndex: column,
    title: 'Notes' + column + 'Collection'.repeat(16),
    url: 'https://long-subdomain-for-layout-testing.example.test/' + column,
  }))
  await page.addInitScript(rows => localStorage.setItem('vesper_bookmarks_data', JSON.stringify(rows)), links)
  await page.goto('/')
  const cards = page.getByRole('article')
  await expect(cards).toHaveCount(4)
  await page.evaluate(() => document.fonts.ready)

  const layouts = [
    [1440, 4],
    [820, 2],
    [320, 1],
  ] as const
  for (const [width, columns] of layouts) {
    await page.setViewportSize({ width, height: 800 })
    await expect
      .poll(() =>
        cards.evaluateAll(
          elements => new Set(elements.map(el => Math.round(el.getBoundingClientRect().left))).size,
        ),
      )
      .toBe(columns)
    await expectNoHorizontalScroll(page)
    const clipped = await cards.evaluateAll(elements =>
      elements.flatMap(card => {
        const bounds = card.getBoundingClientRect()
        return Array.from(card.querySelectorAll('button, a'))
          .filter(control => {
            const box = control.getBoundingClientRect()
            return box.left < bounds.left - 1 || box.right > bounds.right + 1
          })
          .map(control => control.getAttribute('aria-label') ?? control.textContent)
      }),
    )
    expect(clipped, 'Controls outside their board at ' + width + 'px').toEqual([])
  }

  const link = links[3]
  if (!link) throw new Error('Expected a bookmark in the fourth column')
  const last = page.getByRole('article', { name: link.boardName })
  await last.getByRole('link').focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue(link.title)
})

test('the link editor takes keyboard focus and returns it to the original control', async ({ page }) => {
  await page.goto('/')
  const trigger = page.getByRole('button', { name: 'Add link to Everyday' })
  await trigger.press('Enter')
  const editor = page.getByRole('dialog', { name: 'Add link' })
  await expect(editor.getByRole('textbox', { name: 'URL' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(editor.getByRole('textbox', { name: 'Title' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(editor).toBeHidden()
  await expect(trigger).toBeFocused()
})

test.describe('narrow touch screen', () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })

  test('clear an empty search by touch and reach dialog controls with reduced motion', async ({ page }) => {
    await page.goto('/')
    const results = page.getByRole('region', { name: 'Bookmarks' })
    const search = page.getByRole('searchbox', { name: 'Search bookmarks' })
    await search.tap()
    await search.fill('nonexistent'.repeat(12))
    await expect(results.getByRole('link')).toHaveCount(0)
    await expectNoHorizontalScroll(page)
    await results.getByRole('button', { name: 'Clear search' }).tap()
    await expect(search).toHaveValue('')
    await expect(results.getByRole('article').first()).toBeVisible()
    const continuousMotion = await page.evaluate(() =>
      document
        .getAnimations()
        .some(
          animation =>
            animation.playState === 'running' && animation.effect?.getTiming().iterations === Infinity,
        ),
    )
    expect(continuousMotion).toBe(false)
    await results.getByRole('button', { name: 'New board' }).tap()
    const dialog = page.getByRole('dialog')
    const submit = dialog.getByRole('button', { name: 'Create board' })
    await submit.scrollIntoViewIfNeeded()
    await expect(submit).toBeInViewport({ ratio: 0.95 })
    await dialog.getByRole('button', { name: 'Cancel' }).tap()
    await expect(dialog).toBeHidden()
  })
})

test('private palette results stay blurred until deliberate keyboard navigation', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Privacy blur' }).click()
  await page.keyboard.press('Control+k')
  const palette = page.getByRole('combobox', { name: 'Search commands and bookmarks' })
  await palette.fill('figma')
  const label = page.getByRole('option').getByText('Figma', { exact: true })
  await expect(label).toHaveCSS('filter', /blur/)
  const community = page.getByRole('option').getByText('Figma Community', { exact: true })
  await palette.press('ArrowDown')
  await expect(community).toHaveCSS('filter', 'none')
  await expect(label).toHaveCSS('filter', /blur/)
  await palette.press('ArrowUp')
  await expect(community).toHaveCSS('filter', /blur/)
  await expect(label).toHaveCSS('filter', 'none')
  await palette.fill('figm')
  await expect(label).toHaveCSS('filter', /blur/)
})

test('Ctrl+Z respects text editing and undoes the most recent change outside search', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Add link', exact: true }).click()
  await page.getByRole('textbox', { name: 'URL' }).fill('undo.example')
  await page.getByRole('button', { name: 'Save link' }).click()
  const link = page.getByRole('link', { name: /undo.example/ })
  await expect(link).toBeVisible()
  const search = page.getByRole('searchbox')
  await search.press('u')
  await expect(search).toHaveValue('u')
  await search.press('Control+z')
  await expect(search).toHaveValue('')
  await expect(link).toBeVisible()
  await search.press('Escape')
  await page.keyboard.press('Control+z')
  await expect(link).toHaveCount(0)
  await page.reload()
  await expect(link).toHaveCount(0)
})

test('switching views retains board elements and skips motion when requested', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const board = page.getByRole('article', { name: 'Everyday' })
  const first = await board.elementHandle()
  if (!first) throw new Error('Missing board')
  for (const view of ['List view', 'Grid view']) {
    const button = page.getByRole('button', { name: view })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(await first.evaluate(el => el.isConnected)).toBe(true)
    expect(await board.evaluate(el => el.getAnimations().length)).toBe(0)
  }
})

test('a narrow tablet keeps the page tabs on a separate row and domains under titles', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 880 })
  await page.goto('/')
  const tabs = page.getByRole('navigation', { name: 'Pages' })
  const add = page.getByRole('button', { name: 'Add link', exact: true })
  const link = page.getByRole('link', { name: /Google Calendar/ })
  await expect(link).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const controls = await add.boundingBox()
  const nav = await tabs.boundingBox()
  if (!nav || !controls) throw new Error('Missing navigation')
  expect(nav.y).toBeGreaterThanOrEqual(controls.y + controls.height)
  const name = await link.getByText('Google Calendar', { exact: true }).boundingBox()
  const host = await link.getByText('calendar.google.com', { exact: true }).boundingBox()
  if (!name || !host) throw new Error('Missing bookmark title or domain')
  expect(host.y).toBeGreaterThanOrEqual(name.y + name.height)
  await expectNoHorizontalScroll(page)
})
