import { expect, test, type Page } from '@playwright/test'
import { storageKey } from '../../src/workspace/storage'

async function readStoredWorkspace(page: Page): Promise<unknown> {
  const saved = await page.evaluate(key => localStorage.getItem(key), storageKey)
  if (saved === null) throw new Error('No workspace was saved in browser storage')
  return JSON.parse(saved)
}

test('migrate previous browser data on the first edit, retaining original keys and multiline notes', async ({
  page,
}) => {
  const bookmarks = JSON.stringify([
    {
      id: 'a',
      url: 'https://first.example/',
      title: 'Legacy site',
      boardName: 'Daily',
      description: 'First line\nSecond line',
    },
    { id: 'b', url: 'https://second.example/', title: 'Another site', boardName: 'Daily', status: 'trashed' },
  ])
  await page.addInitScript(value => localStorage.setItem('vesper_bookmarks_data', value), bookmarks)
  await page.goto('/')
  await expect(page.getByRole('link')).toHaveCount(1)
  await page.getByRole('link', { name: /Legacy site/ }).hover()
  await page.getByRole('button', { name: 'Edit Legacy site' }).click()
  await page.getByLabel('Title').fill('Updated site')
  await page.getByRole('button', { name: 'Save link' }).click()
  await page.reload()
  await expect(page.getByRole('link', { name: /Updated site/ })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('vesper_bookmarks_data'))).toBe(bookmarks)
  const saved = await readStoredWorkspace(page)
  expect(saved).toHaveProperty('pages.0.boards.0.links.0.description', 'First line\nSecond line')
  expect(await page.pageErrors()).toEqual([])
})

test('the default workspace needs no external services and remains editable after losing connectivity', async ({
  page,
  context,
  baseURL,
}) => {
  const external: string[] = []
  page.on('request', request => {
    if (request.url().startsWith('http') && new URL(request.url()).origin !== baseURL)
      external.push(request.url())
  })
  await page.goto('/')
  await expect(page.getByRole('article')).toHaveCount(6)
  await page.evaluate(() => document.fonts.ready)
  await context.setOffline(true)
  await page.getByRole('button', { name: 'List view' }).click()
  await expect(page.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true')
  expect(external).toEqual([])
  await context.setOffline(false)
  await page.reload()
  await expect(page.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true')
  expect(await page.pageErrors()).toEqual([])
})

test('a custom wallpaper finishing after closing settings cannot undo newer edits', async ({ page }) => {
  const url = 'https://assets.example.test/scene.svg'
  let release: (() => void) | undefined
  const pending = new Promise<void>(resolve => {
    release = resolve
  })
  if (!release) throw new Error('Wallpaper response was not initialized')
  await page.route(url, async route => {
    await pending
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" />',
    })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  const sent = page.waitForRequest(url)
  await page.getByRole('textbox', { name: 'Image address' }).fill(url)
  await page.getByRole('button', { name: 'Apply' }).click()
  await sent
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Privacy blur' }).click()
  const response = page.waitForResponse(url)
  release()
  await (await response).finished()
  await page.evaluate(
    () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  await page.reload()
  await expect(page.getByRole('button', { name: 'Privacy blur' })).toHaveAttribute('aria-pressed', 'true')
  expect(await readStoredWorkspace(page)).toHaveProperty('preferences.wallpaper', 'dusk')
  expect(await page.pageErrors()).toEqual([])
})

test('wallpaper sliders preview during a drag and save on release', async ({ page }) => {
  // Resolve the pointer coordinates with the dialog in its final position.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  const scene = page.locator('.scenery')
  const stored = () => page.evaluate(key => localStorage.getItem(key), storageKey)

  for (const field of ['blur', 'opacity']) {
    const slider = page.getByRole('slider', { name: 'Wallpaper ' + field })
    await slider.scrollIntoViewIfNeeded()
    const bounds = await slider.boundingBox()
    if (!bounds) throw new Error('Wallpaper slider is hidden')
    const before = await stored()
    const y = bounds.y + bounds.height / 2
    await page.mouse.move(bounds.x + bounds.width / 4, y)
    await page.mouse.down()
    await page.mouse.move(bounds.x + bounds.width * 0.7, y, { steps: 10 })
    const value = Number(await slider.inputValue())
    if (field === 'blur') {
      expect(value).toBeGreaterThan(0)
      await expect(scene.locator('img')).toHaveCSS('filter', new RegExp('blur\\(' + value + 'px\\)'))
    } else {
      expect(value).toBeLessThan(100)
      await expect(scene).toHaveCSS('opacity', String(value / 100))
    }
    expect(await stored()).toBe(before)
    await page.mouse.up()
    expect(await readStoredWorkspace(page)).toHaveProperty('preferences.' + field, value)
  }
  expect(await page.pageErrors()).toEqual([])
})

test('a plain workspace skips the default wallpaper download', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Slate' }).click()
  const wallpaper: string[] = []
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/dusk.webp') wallpaper.push(request.url())
  })
  await page.reload()
  await expect(page.locator('.scenery')).toHaveAttribute('data-wallpaper', 'plain')
  expect(wallpaper).toEqual([])
  expect(await page.pageErrors()).toEqual([])
})
