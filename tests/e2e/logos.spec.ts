import { expect, test, type Locator } from '@playwright/test'

async function expectLogo(container: Locator) {
  // The image can be replaced when a provider fails. Its parent stays mounted.
  await container.scrollIntoViewIfNeeded()
  const icon = container.locator('.site-icon')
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
    'vibeui.dev',
    'smoothui.dev',
    'ui.unlumen.com',
    'kokonutui.com',
    'animejs.com',
    'motion.dev',
    '21st.dev',
    'craftwork.design',
    'ui.shadcn.com',
    'radix-ui.com',
    'chakra-ui.com',
    'mui.com',
    'mantine.dev',
    'nextui.org',
    'lucide.dev',
    'iconify.design',
    'heroicons.com',
    'heroui.com',
    'tailwindcss.com',
    'animmasterlib.dev',
    'ui.aceternity.com',
    'magicui.design',
    'uiverse.io',
    'vividsites.app',
    'reactbits.dev',
    'vengenceui.com',
    'designmotionhq.com',
    'animate-ui.com',
    'forgeui.in',
    'uilora.com',
    'originkit.dev',
    'daisyui.com',
    'vengeanceui.com',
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
  await page.getByRole('combobox', { name: 'Search commands and bookmarks' }).fill('radix-ui.com')
  await expectLogo(page.getByRole('option', { name: 'radix-ui.com' }))
  await page.keyboard.press('Escape')

  await missing.hover()
  await page.getByRole('button', { name: 'Edit missing.invalid' }).click()
  const editor = page.getByRole('dialog', { name: 'Edit link' })
  await editor.getByRole('textbox', { name: 'URL' }).fill('https://ui.shadcn.com/docs')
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

test('automatic lookup sends only a saved domain and privacy mode blocks both providers', async ({
  page,
}) => {
  const requests: string[] = []
  await page.route(
    url => ['www.google.com', 'icons.duckduckgo.com'].includes(url.hostname),
    route => {
      const request = route.request()
      requests.push(request.url())
      expect(request.headers().referer).toBeUndefined()
      return route.fulfill({ path: 'src/assets/brands/instagram.com.png', contentType: 'image/png' })
    },
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Add link', exact: true }).click()
  await page.getByLabel('URL', { exact: true }).fill('https://example.org/private?q=hidden')
  await expect(page.getByRole('dialog').locator('.site-icon')).toHaveText('E')
  expect(requests).toEqual([])
  await page.getByRole('button', { name: 'Save link' }).click()
  const link = page.getByRole('link', { name: /example.org/ })
  await expectLogo(link)
  expect(requests).toEqual(['https://www.google.com/s2/favicons?domain=example.org&sz=128'])
  await page.getByRole('button', { name: 'Privacy blur' }).click()
  await page.reload()
  await expect(link.locator('.site-icon')).toHaveText('E')
  expect(requests).toHaveLength(1)
})

test('import can opt into missing icons without looking up drafts or duplicates in the preview', async ({
  page,
}) => {
  const requests: string[] = []
  await page.route('https://www.google.com/s2/**', route => {
    requests.push(route.request().url())
    return route.fulfill({ path: 'src/assets/brands/instagram.com.png', contentType: 'image/png' })
  })
  const bookmarks = [
    'example.org/one',
    'www.example.org/two',
    'craftwork.design/bento',
    'craftwork.design/ui',
    'private.local',
  ].map(url => ({ url: 'https://' + url, title: url, status: 'active' }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('checkbox', { name: /Look up missing icons/ }).uncheck()
  await page.getByRole('button', { name: 'Backup and restore' }).click()
  await page.getByLabel('Import JSON file').setInputFiles({
    name: 'design.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ exportType: 'lumilist-bookmark-portability', bookmarks })),
  })
  const lookup = page.getByRole('checkbox', { name: /Look up missing icons/ })
  await expect(lookup).toHaveAccessibleName(/1 site has no local logo/)
  await expect(lookup).not.toBeChecked()
  await lookup.check()
  expect(requests).toEqual([])
  await page.getByRole('button', { name: 'Restore workspace' }).click()
  for (const { title } of bookmarks.slice(0, -1)) await expectLogo(page.getByRole('link', { name: title }))
  expect([...new Set(requests)]).toEqual(['https://www.google.com/s2/favicons?domain=example.org&sz=128'])
  await expect(page.getByRole('link', { name: /private.local/ }).locator('.site-icon')).toHaveText('P')
  expect(await page.pageErrors()).toEqual([])
})

test('a failed icon retries when connectivity returns', async ({ page }) => {
  let online = false
  await page.route(
    url => ['www.google.com', 'icons.duckduckgo.com'].includes(url.hostname),
    route => route.abort(),
  )
  await page.route('**/vibeui.dev-*.png', route => (online ? route.continue() : route.abort()))
  await page.addInitScript(() =>
    localStorage.setItem(
      'vesper_bookmarks_data',
      JSON.stringify([{ url: 'https://vibeui.dev', title: 'Vibe UI' }]),
    ),
  )
  await page.goto('/')
  const link = page.getByRole('link', { name: /Vibe UI/ })
  await expect(link.locator('span.site-icon')).toHaveText('V')
  online = true
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expectLogo(link)
  expect(await page.pageErrors()).toEqual([])
})

test('legacy bookmarks use DuckDuckGo only after a Google load failure', async ({ page }) => {
  const requests: string[] = []
  await page.route(
    url => ['www.google.com', 'icons.duckduckgo.com'].includes(url.hostname),
    route => {
      const request = route.request()
      expect(request.headers().referer).toBeUndefined()
      requests.push(request.url())
      if (request.url().startsWith('https://www.google.com/')) return route.abort()
      return route.fulfill({ path: 'src/assets/brands/instagram.com.png', contentType: 'image/png' })
    },
  )
  await page.addInitScript(() => {
    const links = [
      { title: 'Public link', url: 'https://www.example.org/path?q=private#secret' },
      { title: 'Internal link', url: 'https://wiki.internal/' },
      { title: 'Local address', url: 'http://127.0.0.1/' },
    ]
    localStorage.setItem('vesper_bookmarks_data', JSON.stringify(links))
  })
  await page.goto('/')
  await expectLogo(page.getByRole('link', { name: /Public link/ }))
  expect(requests).toEqual([
    'https://www.google.com/s2/favicons?domain=example.org&sz=128',
    'https://icons.duckduckgo.com/ip3/example.org.ico',
  ])
  await expect(page.getByRole('link', { name: /Internal link/ }).locator('.site-icon')).toHaveText('W')
  await expect(page.getByRole('link', { name: /Local address/ }).locator('.site-icon')).toHaveText('1')
  expect(await page.pageErrors()).toEqual([])
})

test('a saved opt-out survives reload and can be changed from the board', async ({ page }) => {
  const requests: string[] = []
  await page.route(
    url => ['www.google.com', 'icons.duckduckgo.com'].includes(url.hostname),
    route => {
      requests.push(route.request().url())
      return route.fulfill({ path: 'src/assets/brands/instagram.com.png', contentType: 'image/png' })
    },
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('checkbox', { name: /Look up missing icons/ }).uncheck()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Add link', exact: true }).click()
  await page.getByLabel('URL', { exact: true }).fill('https://example.org/private')
  await page.getByRole('button', { name: 'Save link' }).click()
  const link = page.getByRole('link', { name: /example.org/ })
  await expect(link.locator('.site-icon')).toHaveText('E')
  await page.reload()
  await expect(link.locator('.site-icon')).toHaveText('E')
  expect(requests).toEqual([])
  await page.getByRole('button', { name: 'Enable logos' }).click()
  await expectLogo(link)
  expect(requests).toEqual(['https://www.google.com/s2/favicons?domain=example.org&sz=128'])
  await page.reload()
  await expectLogo(link)
  await expect(page.getByRole('button', { name: 'Enable logos' })).toHaveCount(0)
  expect(await page.pageErrors()).toEqual([])
})
