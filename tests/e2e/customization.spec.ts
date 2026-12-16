import { expect, test } from '@playwright/test'
import { storageKey } from '../../src/workspace/storage'

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([])
  const errors = (await page.consoleMessages()).filter(entry => entry.type() === 'error')
  expect(errors.map(entry => entry.text())).toEqual([])
})

test('Super Dark mode skips default wallpaper download, persists, and toggles off cleanly', async ({
  page,
}) => {
  await page.goto('/')
  const workspace = page.locator('.workspace')
  await expect(workspace).toHaveAttribute('data-super-dark', 'false')
  await expect(page.locator('.scenery')).toHaveCount(1)

  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const toggle = page.getByRole('checkbox', { name: 'Super Dark', exact: true })
  await toggle.check()
  await expect(workspace).toHaveAttribute('data-super-dark', 'true')
  await expect(workspace).toHaveCSS('background-color', 'rgb(0, 0, 0)')
  await expect(page.locator('.scenery')).toHaveCount(0)
  await page.keyboard.press('Escape')

  const wallpaperRequests: string[] = []
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/dusk.webp') wallpaperRequests.push(request.url())
  })
  await page.reload()
  await expect(workspace).toHaveAttribute('data-super-dark', 'true')
  await expect(page.locator('.scenery')).toHaveCount(0)
  expect(wallpaperRequests).toEqual([])

  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Super Dark', exact: true }).uncheck()
  await expect(workspace).toHaveAttribute('data-super-dark', 'false')
  await expect(page.locator('.scenery')).toHaveCount(1)
})

test('compact density, monospace font, display toggles and custom greeting persist across reload', async ({
  page,
}) => {
  await page.goto('/')
  const workspace = page.locator('.workspace')
  await expect(page.locator('.greeting')).toBeVisible()

  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: 'All', exact: true }).click()
  await page.getByRole('combobox', { name: 'Density', exact: true }).selectOption('compact')
  await page.getByRole('checkbox', { name: 'Monospace font', exact: true }).check()
  await page.getByRole('checkbox', { name: 'Show domains', exact: true }).uncheck()
  await page.getByRole('checkbox', { name: 'Show link counts', exact: true }).uncheck()
  await page.getByRole('textbox', { name: 'Display name', exact: true }).fill('Ori')
  await page.getByRole('combobox', { name: 'Clock', exact: true }).selectOption('hidden')
  await page.keyboard.press('Escape')

  await expect(workspace).toHaveAttribute('data-density', 'compact')
  await expect(workspace).toHaveAttribute('data-mono', 'true')
  await expect(workspace).toHaveAttribute('data-domains', 'false')
  await expect(workspace).toHaveAttribute('data-counts', 'false')
  await expect(page.locator('.domain').first()).toBeHidden()
  await expect(page.locator('.quantity').first()).toBeHidden()
  await expect(page.locator('time')).toHaveCount(0)
  await expect(page.locator('.greeting')).toContainText(', Ori')

  await page.reload()
  await expect(workspace).toHaveAttribute('data-density', 'compact')
  await expect(workspace).toHaveAttribute('data-mono', 'true')
  await expect(workspace).toHaveAttribute('data-domains', 'false')
  await expect(workspace).toHaveAttribute('data-counts', 'false')
  await expect(page.locator('.domain').first()).toBeHidden()
  await expect(page.locator('.quantity').first()).toBeHidden()
  await expect(page.locator('time')).toHaveCount(0)
  await expect(page.locator('.greeting')).toContainText(', Ori')
})

test('live hashchange with #add=... opens Add link pre-filled without reloading the tab', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('article', { name: 'Everyday' })).toBeVisible()
  await page.evaluate(() => {
    ;(window as unknown as { __vesperOpen?: boolean }).__vesperOpen = true
    const params = new URLSearchParams({
      url: 'https://example.test/live-capture',
      title: 'Live Capture Docs',
    })
    window.location.hash = '#add=' + params.toString()
  })

  const dialog = page.getByRole('dialog', { name: 'Add link' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('textbox', { name: 'URL', exact: true })).toHaveValue(
    'https://example.test/live-capture',
  )
  await expect(dialog.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('Live Capture Docs')
  expect(await page.evaluate(() => window.location.hash)).toBe('')
  expect(await page.evaluate(() => (window as unknown as { __vesperOpen?: boolean }).__vesperOpen)).toBe(true)
})

test('mobile viewport stays focused on page 1 while preserving all pages in storage and on desktop', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  const pagesNav = page.getByRole('navigation', { name: 'Pages' })
  await expect(pagesNav.getByRole('button', { name: 'Home', exact: true })).toBeVisible()
  await expect(pagesNav.getByRole('button', { name: 'Work', exact: true })).toBeVisible()
  await expect(pagesNav.getByRole('button', { name: 'Personal', exact: true })).toBeVisible()

  // Switch to Page 2 on desktop so we also verify mobile defaults to Page 1 without losing pages.
  await pagesNav.getByRole('button', { name: 'Work', exact: true }).click()
  await expect(pagesNav.getByRole('button', { name: 'Work', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )

  await page.setViewportSize({ width: 375, height: 812 })
  await expect(pagesNav).toHaveCount(0)
  await expect(page.getByRole('article', { name: 'Everyday' })).toBeVisible()

  // Digit shortcuts must not switch pages while mobile single-page mode is active.
  await page.keyboard.press('2')
  await expect(page.getByRole('article', { name: 'Everyday' })).toBeVisible()

  const storedPageNames = await page.evaluate(key => {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw) as { pages: { name: string }[] }
    return parsed.pages.map(p => p.name)
  }, storageKey)
  expect(storedPageNames).toEqual(['Home', 'Work', 'Personal'])

  // Switching back to desktop restores all page tabs intact.
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(pagesNav).toBeVisible()
  await expect(pagesNav.getByRole('button', { name: 'Work', exact: true })).toBeVisible()
  await expect(pagesNav.getByRole('button', { name: 'Personal', exact: true })).toBeVisible()

  // Unlocking all pages in Settings on mobile restores the page tabs on mobile too.
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(pagesNav).toHaveCount(0)
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: 'Behavior', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Mobile single-page mode', exact: true }).uncheck()
  await page.keyboard.press('Escape')
  await expect(pagesNav).toBeVisible()
  await expect(pagesNav.getByRole('button', { name: 'Home', exact: true })).toBeVisible()
  await expect(pagesNav.getByRole('button', { name: 'Work', exact: true })).toBeVisible()
  await expect(pagesNav.getByRole('button', { name: 'Personal', exact: true })).toBeVisible()
})
