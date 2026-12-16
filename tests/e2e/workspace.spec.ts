import { readFile } from 'node:fs/promises'
import { expect, test, type Locator, type Page } from '@playwright/test'

const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true })
const board = (page: Page, name: string) => page.getByRole('article', { name, exact: true })
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true })
const combo = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true })

async function openSettings(page: Page, option: string) {
  await button(page, 'Settings').click()
  await button(page.getByRole('dialog'), 'All').click()
  await button(page.getByRole('dialog'), option).click()
}

async function download(page: Page, action: string) {
  const pending = page.waitForEvent('download')
  await button(page, action).click()
  return readFile(await (await pending).path())
}

async function upload(page: Page, buffer: Buffer) {
  await page
    .getByLabel('Import JSON file')
    .setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(board(page, 'Everyday')).toBeVisible()
})

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([])
  const errors = (await page.consoleMessages()).filter(entry => entry.type() === 'error')
  expect(errors.map(entry => entry.text())).toEqual([])
})

test('empty pages persist and same-named boards stay independent', async ({ page }) => {
  const pages = page.getByRole('navigation', { name: 'Pages' })
  await button(page, 'New page').click()
  await field(page, 'Page name').fill('Research')
  await button(page, 'Create page').click()
  await expect(button(pages, 'Research')).toBeVisible()
  await page.reload()
  await expect(button(pages, 'Research')).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)
  await button(page, 'New board').click()
  await field(page, 'Board name').fill('Everyday')
  await combo(page, 'Column').selectOption('3')
  await button(page, 'Color #ff9dbe').click()
  await button(page, 'book icon').click()
  await button(page, 'Create board').click()
  await expect(board(page, 'Everyday')).toBeVisible()
  await page.reload()
  await button(page, 'Everyday options').click()
  await expect(combo(page, 'Column')).toHaveValue('3')
  await expect(button(page, 'Color #ff9dbe')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'book icon')).toHaveAttribute('aria-pressed', 'true')
  await field(page, 'Board name').fill('Notes')
  await button(page, 'Save board').click()
  await button(page, 'Notes options').click()
  await button(page, 'Delete board').click()
  await button(page, 'Delete').click()
  await expect(page.getByRole('article')).toHaveCount(0)
  await button(pages, 'Home').click()
  await expect(board(page, 'Everyday').getByRole('link', { name: /Gmail/ })).toBeVisible()
})

test('rename a page, delete it, then undo and recover its links', async ({ page }) => {
  const pages = page.getByRole('navigation', { name: 'Pages' })
  await button(pages, 'Personal').click()
  await openSettings(page, 'Edit current page')
  await field(page, 'Page name').fill('home')
  await button(page, 'Save page').click()
  await expect(page.getByRole('alert')).toContainText('already exists')
  await field(page, 'Page name').fill('Places')
  await button(page, 'Delete page').click()
  await button(page, 'Keep page').click()
  await expect(field(page, 'Page name')).toHaveValue('Places')
  await button(page, 'Save page').click()
  await expect(button(pages, 'Places')).toHaveAttribute('aria-current', 'page')
  await openSettings(page, 'Edit current page')
  await button(page, 'Delete page').click()
  await button(page, 'Delete').click()
  await expect(button(pages, 'Places')).toHaveCount(0)
  await button(page, 'Undo').click()
  await page.reload()
  await expect(button(pages, 'Places')).toHaveAttribute('aria-current', 'page')
  await expect(board(page, 'Travel').getByRole('link', { name: /Google Maps/ })).toBeVisible()
})

test('edit and delete a duplicate URL on a different page without touching the original', async ({
  page,
}) => {
  const original = board(page, 'Everyday').getByRole('link', { name: /Gmail/ })
  const url = await original.getAttribute('href')
  if (!url) throw new Error('Gmail has no link destination')
  await button(page, 'Add link to Everyday').click()
  await field(page, 'URL').fill(url)
  await field(page, 'Title').fill('Inbox copy')
  await button(page, 'Save link').click()
  await board(page, 'Everyday')
    .getByRole('link', { name: /Inbox copy/ })
    .hover()
  await button(board(page, 'Everyday'), 'Edit Inbox copy').click()
  await field(page, 'Title').fill('Mail for work')
  await combo(page, 'Page').selectOption({ label: 'Work' })
  await combo(page, 'Board').selectOption({ label: 'New board…' })
  await field(page, 'New board name').fill('Incoming')
  await button(page, 'Save link').click()
  await expect(board(page, 'Incoming').getByRole('link', { name: /Mail for work/ })).toHaveAttribute(
    'href',
    url,
  )
  await page.reload()
  await board(page, 'Incoming')
    .getByRole('link', { name: /Mail for work/ })
    .hover()
  await button(page, 'Edit Mail for work').click()
  await button(page, 'Delete link').click()
  await button(page, 'Delete').click()
  await expect(board(page, 'Incoming').getByRole('link')).toHaveCount(0)
  await button(page.getByRole('navigation', { name: 'Pages' }), 'Home').click()
  await expect(original).toHaveAttribute('href', url)
  await expect(page.getByText('Inbox copy')).toHaveCount(0)
})

test('dragging a link and a board changes their saved positions', async ({ page }) => {
  const everyday = board(page, 'Everyday')
  const design = board(page, 'Design')
  await everyday.getByRole('link', { name: /Gmail/ }).dragTo(design, { steps: 8 })
  await expect(design.getByRole('link', { name: /Gmail/ })).toBeVisible()
  await button(page, 'Design options').click()
  const targetColumn = await combo(page, 'Column').inputValue()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await everyday.locator('header').dragTo(design.locator('header'), { steps: 8 })
  await expect(page.getByText('Board moved')).toBeVisible()
  await page.reload()
  await expect(design.getByRole('link', { name: /Gmail/ })).toBeVisible()
  await expect(everyday.getByRole('link', { name: /Gmail/ })).toHaveCount(0)
  await button(page, 'Everyday options').click()
  await expect(combo(page, 'Column')).toHaveValue(targetColumn)
})

test('search, switch views and restore privacy preferences after reload', async ({ page }) => {
  const search = page.getByRole('searchbox', { name: 'Search bookmarks' })
  await page.keyboard.press('/')
  await expect(search).toBeFocused()
  await search.fill('figma')
  await expect(page.getByRole('link', { name: /Figma/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Gmail/ })).toHaveCount(0)
  await search.fill('unmatched-query')
  await expect(page.getByRole('heading', { name: 'No bookmarks found' })).toBeVisible()
  await search.press('Escape')
  await expect(search).toHaveValue('')
  const card = board(page, 'Everyday')
  const finish = await card.evaluate(element => getComputedStyle(element).backdropFilter)
  await button(page, 'List view').click()
  await expect(card).toHaveCSS('backdrop-filter', finish)
  await button(page, 'Privacy blur').click()
  await page.reload()
  await expect(button(page, 'List view')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Privacy blur')).toHaveAttribute('aria-pressed', 'true')
  const gmail = board(page, 'Everyday').getByRole('link', { name: /Gmail/ })
  await expect(gmail).toHaveCSS('filter', /blur\(/)
  await gmail.focus()
  await expect(gmail).toHaveCSS('filter', 'none')
  await button(page, 'Privacy blur').click()
  await button(page, 'Grid view').click()
  await expect(board(page, 'Development').getByRole('link', { name: /GitHub/ })).toBeVisible()
})

test('the keyboard palette runs commands and opens a saved link in a new tab', async ({ page, context }) => {
  const palette = combo(page, 'Search commands and bookmarks')
  await page.keyboard.press('Control+k')
  await expect(palette).toBeFocused()
  await palette.press('ArrowDown')
  await expect(page.getByRole('option', { name: /New board/ })).toHaveAttribute('aria-selected', 'true')
  await palette.press('Enter')
  await expect(field(page, 'Board name')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await context.route('https://**/*', route => route.fulfill({ body: 'Local test page' }))
  const destination = await board(page, 'Design').getByRole('link', { name: /Figma/ }).getAttribute('href')
  if (!destination) throw new Error('Figma has no link destination')
  await page.keyboard.press('Control+k')
  await palette.fill('board travel')
  await palette.press('Enter')
  await expect(board(page, 'Travel')).toBeFocused()
  await page.keyboard.press('Control+k')
  await palette.fill('Figma')
  const popup = page.waitForEvent('popup')
  await palette.press('Enter')
  await expect(await popup).toHaveURL(destination)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('appearance settings persist and unsupported wallpaper files are rejected', async ({ page }) => {
  await button(page, 'Settings').click()
  await page.getByLabel('Wallpaper file').setInputFiles({
    name: 'scene.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
  })
  await expect(page.getByRole('alert')).toContainText('PNG, JPEG or WebP')
  await button(page, 'Ocean').click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByRole('slider', { name: 'Wallpaper blur' }).press('End')
  await combo(page, 'Clock').selectOption('hidden')
  await combo(page, 'Cards').selectOption('solid')
  await combo(page, 'Brightness').selectOption('dim')
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(board(page, 'Everyday')).toBeVisible()
  await expect(page.locator('time')).toHaveCount(0)
  await button(page, 'Settings').click()
  await expect(button(page, 'Ocean')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('slider', { name: 'Wallpaper blur' })).toHaveValue('32')
  await expect(combo(page, 'Cards')).toHaveValue('solid')
  await expect(combo(page, 'Brightness')).toHaveValue('dim')
  await button(page, 'Reset wallpaper').click()
  await expect(button(page, 'Dusk')).toHaveAttribute('aria-pressed', 'true')
})

test('edits in a stale browser tab cannot overwrite newer saved data', async ({ page, context }) => {
  const other = await context.newPage()
  await other.goto('/')
  await expect(board(other, 'Everyday')).toBeVisible()
  await button(page, 'List view').click()
  await expect(button(other, 'List view')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'New page').click()
  await field(page, 'Page name').fill('Unsaved draft')
  await button(other, 'Grid view').click()
  await button(page, 'Create page').click()
  await expect(page.getByRole('alert')).toContainText(/another tab/i)
  await expect(button(page, 'Unsaved draft')).toBeVisible()
  await page.reload()
  await expect(button(page, 'Grid view')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Unsaved draft')).toHaveCount(0)
  expect(await other.pageErrors()).toEqual([])
})

test('a corrupt saved workspace remains intact while the fallback is in use', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('vesper_workspace_v3', '{bad'))
  await page.reload()
  await expect(page.getByRole('alert')).toContainText(/could not read/i)
  await button(page, 'List view').click()
  expect(await page.evaluate(() => localStorage.getItem('vesper_workspace_v3'))).toBe('{bad')
})

test('reject bad files, import active LumiList links and restore an exported workspace', async ({ page }) => {
  await button(page, 'List view').click()
  await openSettings(page, 'Backup and restore')
  const backup = await download(page, 'Export JSON')
  const exported: unknown = JSON.parse(backup.toString())
  expect(exported).toMatchObject({ exportVersion: 3, preferences: { view: 'list' } })
  await upload(page, Buffer.from('{'))
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Invalid JSON')
  await upload(
    page,
    Buffer.from(
      JSON.stringify({
        exportType: 'lumilist-bookmark-portability',
        bookmarks: [
          { title: 'Imported', url: 'https://example.test/', status: 'active' },
          { title: 'Discarded', url: 'https://example.test/old', status: 'deleted' },
        ],
      }),
    ),
  )
  await expect(page.getByText('1 page · 1 board · 1 link')).toBeVisible()
  await button(page, 'Restore workspace').click()
  await expect(page.getByRole('link', { name: /Imported/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Discarded|Gmail/ })).toHaveCount(0)
  await openSettings(page, 'Backup and restore')
  await upload(page, backup)
  await button(page, 'Restore workspace').click()
  await expect(page.getByRole('link', { name: /Gmail/ })).toBeVisible()
  await page.reload()
  await expect(button(page, 'List view')).toHaveAttribute('aria-pressed', 'true')
  await openSettings(page, 'Backup and restore')
  await button(page, 'Reset workspace').click()
  await button(page, 'Reset').click()
  await expect(button(page, 'Grid view')).toHaveAttribute('aria-pressed', 'true')
})

test('share card downloads a full-size PNG', async ({ page }) => {
  await openSettings(page, 'Share card')
  const image = await download(page, 'Download PNG')
  expect(image.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect(image.readUInt32BE(16)).toBe(1200)
  expect(image.readUInt32BE(20)).toBe(630)
})

test.describe('mobile', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })

  test('add and edit a bookmark by touch with no horizontal overflow', async ({ page }) => {
    const overflows = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    expect(await overflows()).toBe(false)
    await button(page, 'Add link').tap()
    await field(page, 'URL').fill('ftp://example.test/mobile')
    await button(page, 'Save link').tap()
    await expect(page.getByRole('alert')).toContainText(/valid HTTP/i)
    await field(page, 'URL').fill('example.test/mobile')
    await field(page, 'Title').fill('Mobile link')
    await combo(page, 'Board').selectOption({ label: 'Design' })
    expect(await overflows()).toBe(false)
    await button(page, 'Save link').tap()
    const design = board(page, 'Design')
    await expect(design.getByRole('link', { name: /Mobile link/ })).toHaveAttribute(
      'href',
      'https://example.test/mobile',
    )
    await button(design, 'Edit Mobile link').tap()
    await field(page, 'Title').fill('Updated on mobile')
    await button(page, 'Save link').tap()
    await expect(design.getByRole('link', { name: /Updated on mobile/ })).toBeVisible()
    expect(await overflows()).toBe(false)
  })
})
