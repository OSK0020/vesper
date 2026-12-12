import { expect, test, type Locator } from '@playwright/test'

async function expectLogo(container: Locator) {
  const icon = container.locator('.site-icon')
  await icon.scrollIntoViewIfNeeded()
  await expect(icon).toBeVisible()
  await expect
    .poll(() => icon.evaluate(el => (el instanceof HTMLImageElement && el.complete ? el.naturalWidth : 0)))
    .toBeGreaterThan(0)
}

test('imported logos work offline in boards, private search and the link editor', async ({
  page,
  baseURL,
}) => {
  const external: string[] = []
  if (!baseURL) throw new Error('A Playwright baseURL is required to identify external requests.')
  const origin = new URL(baseURL).origin
  await page.route(
    url => /^https?:$/.test(url.protocol) && url.origin !== origin,
    route => {
      external.push(route.request().url())
      return route.abort()
    },
  )
  const hosts = [
    'x.com',
    'trello.com',
    'instagram.com',
    'docs.google.com',
    'translate.google.co.il',
    'www.tiktok.com',
    'keep.google.com',
    'grok.com',
  ]
  const bookmarks = [...hosts, 'missing.invalid'].map(title => ({
    title,
    url: 'https://' + title + '/saved',
    status: 'active',
  }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Backup and restore' }).click()
  await page.getByLabel('Import JSON file').setInputFiles({
    name: 'links.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ exportType: 'lumilist-bookmark-portability', bookmarks })),
  })
  await page.getByRole('button', { name: 'Restore workspace' }).click()
  for (const name of hosts) await expectLogo(page.getByRole('link', { name }))
  const missing = page.getByRole('link', { name: 'missing.invalid' })
  await expect(missing.locator('.site-icon')).toHaveText('M')

  await page.getByRole('button', { name: 'Privacy blur' }).click()
  const docs = page.getByRole('link', { name: 'docs.google.com' })
  await expect(docs).toHaveCSS('filter', /blur/)
  await expectLogo(docs)
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox', { name: 'Search commands and bookmarks' }).fill('translate.google.co.il')
  await expectLogo(page.getByRole('option', { name: 'translate.google.co.il' }))
  await page.keyboard.press('Escape')

  await missing.hover()
  await page.getByRole('button', { name: 'Edit missing.invalid' }).click()
  const editor = page.getByRole('dialog', { name: 'Edit link' })
  await editor.getByRole('textbox', { name: 'URL' }).fill('https://trello.com/new')
  await expectLogo(editor)
  await editor.getByRole('button', { name: 'Save link' }).click()
  await expectLogo(missing)
  expect(external).toEqual([])
  expect(await page.pageErrors()).toEqual([])
})

test('custom logos survive a reload and reset to the site icon', async ({ page }) => {
  await page.goto('/')
  const link = page.getByRole('link', { name: /Gmail/ })
  const logo = link.locator('.site-icon')
  const original = await logo.getAttribute('src')
  if (!original) throw new Error('Expected Gmail to have a built-in logo')
  async function edit() {
    await link.hover()
    await page.getByRole('button', { name: 'Edit Gmail' }).click()
  }
  await edit()
  const file = page.getByLabel('Logo file')
  await file.setInputFiles({
    name: 'invalid.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not an image'),
  })
  await expect(page.getByRole('alert')).toContainText('Could not read')
  await file.setInputFiles('src/assets/brands/instagram.com.png')
  const preview = page.getByRole('dialog').locator('.site-icon')
  await expect(preview).toHaveAttribute('src', /^data:image\/png;base64,/)
  await expect(page.getByRole('alert')).toHaveCount(0)
  const custom = await preview.getAttribute('src')
  if (!custom) throw new Error('Expected the custom logo preview to have an image source')
  await page.getByRole('button', { name: 'Save link' }).click()
  await page.reload()
  await expectLogo(link)
  await expect(logo).toHaveAttribute('src', custom)
  await edit()
  await page.getByRole('button', { name: 'Reset logo' }).click()
  await page.getByRole('button', { name: 'Save link' }).click()
  await page.reload()
  await expect(logo).toHaveAttribute('src', original)
  expect(await page.pageErrors()).toEqual([])
})

test('online lookup sends only a saved domain after opt-in, and privacy mode blocks it', async ({ page }) => {
  const requests: string[] = []
  await page.route('https://www.google.com/s2/**', route => {
    const request = route.request()
    requests.push(request.url())
    expect(request.headers().referer).toBeUndefined()
    return route.fulfill({ path: 'src/assets/brands/instagram.com.png', contentType: 'image/png' })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('checkbox', { name: /Look up missing icons/ }).check()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Add link', exact: true }).click()
  await page.getByLabel('URL', { exact: true }).fill('https://example.org/private?q=hidden')
  await expect(page.getByRole('dialog').locator('.site-icon')).toHaveText('E')
  expect(requests).toEqual([])
  await page.getByRole('button', { name: 'Save link' }).click()
  const link = page.getByRole('link', { name: /example.org/ })
  await expectLogo(link)
  expect(requests).toEqual(['https://www.google.com/s2/favicons?sz=64&domain=example.org'])
  await page.getByRole('button', { name: 'Privacy blur' }).click()
  await page.reload()
  await expect(link.locator('.site-icon')).toHaveText('E')
  expect(requests).toHaveLength(1)
})
