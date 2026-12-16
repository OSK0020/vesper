import { expect, test } from '@playwright/test'

test('quick-capture hash link pre-fills the editor, cleans the URL bar and saves', async ({ page }) => {
  const payload = new URLSearchParams({
    url: 'https://canva.com/templates',
    title: 'Canva Templates',
    note: 'Captured via shortcut',
  }).toString()
  await page.goto('/#add=' + payload)
  const editor = page.getByRole('dialog', { name: 'Add link' })
  await expect(editor).toBeVisible()
  await expect(editor.getByRole('textbox', { name: 'URL' })).toHaveValue('https://canva.com/templates')
  await expect(editor.getByRole('textbox', { name: 'Title' })).toHaveValue('Canva Templates')
  await expect(editor.getByRole('textbox', { name: 'Notes' })).toHaveValue('Captured via shortcut')
  expect(new URL(page.url()).hash).toBe('')

  await editor.getByRole('button', { name: 'Save link' }).click()
  await expect(page.getByRole('link', { name: /Canva Templates/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: /Canva Templates/ })).toBeVisible()
  expect(await page.pageErrors()).toEqual([])
})

test('keyboard shortcuts switch pages, toggle privacy, add links and support undo/redo', async ({ page }) => {
  await page.goto('/')
  const pages = page.getByRole('navigation', { name: 'Pages' })
  await page.keyboard.press('2')
  await expect(pages.getByRole('button', { name: 'Work', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await page.keyboard.press('1')
  await expect(pages.getByRole('button', { name: 'Home', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )

  await page.keyboard.press('p')
  await expect(page.getByRole('button', { name: 'Privacy blur' })).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('p')
  await expect(page.getByRole('button', { name: 'Privacy blur' })).toHaveAttribute('aria-pressed', 'false')

  await page.keyboard.press('n')
  const editor = page.getByRole('dialog', { name: 'Add link' })
  await expect(editor).toBeVisible()
  await editor.getByRole('textbox', { name: 'URL' }).fill('https://alpha.example/')
  await editor.getByRole('textbox', { name: 'Title' }).fill('AAA First')
  await editor.getByRole('button', { name: 'Save link' }).click()
  await expect(page.getByRole('link', { name: /AAA First/ })).toBeVisible()

  await page.keyboard.press('Control+z')
  await expect(page.getByRole('link', { name: /AAA First/ })).toHaveCount(0)
  await page.keyboard.press('Control+Shift+z')
  await expect(page.getByRole('link', { name: /AAA First/ })).toBeVisible()
  expect(await page.pageErrors()).toEqual([])
})

test('browser HTML bookmarks export imports folders and embedded icons offline', async ({ page }) => {
  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
  <DL><p>
    <DT><H3>Studio Tools</H3>
    <DL><p>
      <DT><A HREF="https://canva.com/" ICON="${png}">Canva</A>
      <DT><A HREF="https://runwayml.com/">Runway</A>
    </DL><p>
  </DL><p>`

  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Backup & Sync', exact: true }).click()
  await page.getByRole('button', { name: 'Backup and restore' }).click()
  await page.getByLabel('Import JSON file').setInputFiles({
    name: 'bookmarks.html',
    mimeType: 'text/html',
    buffer: Buffer.from(html),
  })
  await expect(page.getByText('1 page · 1 board · 2 links')).toBeVisible()
  await page.getByRole('button', { name: 'Restore workspace' }).click()
  const board = page.getByRole('article', { name: 'Studio Tools' })
  await expect(board).toBeVisible()
  await expect(board.getByRole('link', { name: /Canva/ }).locator('img.site-icon')).toHaveAttribute(
    'src',
    png,
  )
  expect(await page.pageErrors()).toEqual([])
})

test('command palette sorts links A–Z and removes duplicates within a board', async ({ page }) => {
  await page.goto('/')
  // Add a duplicate Gmail link into Everyday and a link starting with A to test sorting + deduping.
  const everyday = page.getByRole('article', { name: 'Everyday' })
  await everyday.getByRole('button', { name: 'Add link to Everyday' }).click()
  await page.getByRole('textbox', { name: 'URL' }).fill('https://mail.google.com/')
  await page.getByRole('textbox', { name: 'Title' }).fill('AAA Duplicate Gmail')
  await page.getByRole('button', { name: 'Save link' }).click()
  await expect(everyday.getByRole('link')).toHaveCount(5)

  await page.keyboard.press('Control+k')
  const palette = page.getByRole('combobox', { name: 'Search commands and bookmarks' })
  await palette.fill('remove duplicate')
  await palette.press('Enter')
  await expect(everyday.getByRole('link')).toHaveCount(4)

  await page.keyboard.press('Control+k')
  await palette.fill('sort links')
  await palette.press('Enter')
  const titles = await everyday.locator('.link-title').allTextContents()
  expect(titles).toEqual(['Gmail', 'Google Calendar', 'Google Drive', 'Notion'])
  expect(await page.pageErrors()).toEqual([])
})

test('first-time visitors see a non-blocking welcome prompt and can complete the quick guide', async ({
  page,
}) => {
  await page.goto('/')
  const welcomeButton = page.getByRole('button', { name: 'Quick guide' })
  await expect(welcomeButton).toBeVisible()
  await welcomeButton.click()

  const dialog = page.getByRole('dialog', { name: 'Welcome to Vesper' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Step 1 of 4')).toBeVisible()
  await dialog.getByRole('button', { name: 'Next' }).click()
  await expect(dialog.getByText('Step 2 of 4')).toBeVisible()
  await dialog.getByRole('button', { name: 'Next' }).click()
  await expect(dialog.getByText('Step 3 of 4')).toBeVisible()
  await dialog.getByRole('button', { name: 'Next' }).click()
  await expect(dialog.getByText('Step 4 of 4')).toBeVisible()
  await dialog.getByRole('button', { name: 'Get started' }).click()
  await expect(dialog).toBeHidden()

  // Does not reappear after reload, but remains reachable via the ? shortcut.
  await page.reload()
  await expect(welcomeButton).toHaveCount(0)
  await page.keyboard.press('?')
  await expect(dialog).toBeVisible()
  expect(await page.pageErrors()).toEqual([])
})
