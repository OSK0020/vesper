import { readdirSync } from 'node:fs'
import { expect, test, type Locator } from '@playwright/test'
import { storageKey } from '../../src/workspace/storage'
import { sample } from '../../src/workspace/sample'

async function expectLogo(container: Locator) {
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
  // Exercise the complete public catalog without embedding any exported bookmark list.
  const hosts = readdirSync('src/assets/brands')
    .filter(name => /\.(png|svg)$/.test(name))
    .map(name => name.slice(0, name.lastIndexOf('.')))
  hosts.push('gmail.com', 'docs.github.com')
  const bookmarks = [...hosts, 'missing.invalid'].map(title => ({
    title,
    url: 'https://' + title + '/saved',
    status: 'active',
  }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Backup & Sync', exact: true }).click()
  await page.getByRole('button', { name: 'Backup and restore' }).click()
  await page.getByLabel('Import JSON file').setInputFiles({
    name: 'links.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ exportType: 'lumilist-bookmark-portability', bookmarks })),
  })
  await page.getByRole('button', { name: 'Restore workspace' }).click()
  await expect(page.locator('a[href="https://' + hosts[0] + '/saved"]')).toBeVisible()
  const logoFailures = await page.evaluate(async expectedHosts => {
    const failures: string[] = []
    for (const name of expectedHosts) {
      const link = document.querySelector<HTMLAnchorElement>(`a[href="https://${name}/saved"]`)
      const img = link?.querySelector<HTMLImageElement>('img.site-icon')
      if (!img) {
        failures.push(`${name}: missing img`)
        continue
      }
      img.scrollIntoView({ block: 'center', behavior: 'instant' })
      if (!/^data:image\//.test(img.getAttribute('src') ?? '')) {
        failures.push(`${name}: non-data src`)
        continue
      }
      if (!img.complete) await img.decode().catch(() => undefined)
      if (!img.complete || img.naturalWidth <= 0) failures.push(`${name}: failed to decode`)
    }
    return failures
  }, hosts)
  expect(logoFailures).toEqual([])
  const missing = page.getByRole('link', { name: 'missing.invalid' })
  await expect(missing.locator('.site-icon')).toHaveText('M')

  await page.getByRole('button', { name: 'Privacy blur' }).click()
  const docs = page.getByRole('link', { name: 'docs.google.com' })
  await expect(docs).toHaveCSS('filter', /blur/)
  await expectLogo(docs)
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox', { name: 'Search commands and bookmarks' }).fill('gmail.com')
  await expectLogo(page.getByRole('option', { name: 'gmail.com' }))
  await page.getByRole('combobox', { name: 'Search commands and bookmarks' }).fill('docs.github.com')
  await expectLogo(page.getByRole('option', { name: 'docs.github.com' }))
  await page.keyboard.press('Escape')

  await missing.hover()
  await page.getByRole('button', { name: 'Edit missing.invalid' }).click()
  const editor = page.getByRole('dialog', { name: 'Edit link' })
  await editor.getByRole('textbox', { name: 'URL' }).fill('https://github.com/features')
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
  await file.setInputFiles('src/assets/brands/docs.google.com.png')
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

test('drafts and saved domains stay local across reload and privacy changes', async ({ page, baseURL }) => {
  const requests: string[] = []
  await page.route(
    url => /^https?:$/.test(url.protocol) && url.origin !== baseURL,
    route => {
      requests.push(route.request().url())
      return route.abort()
    },
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('checkbox', { name: 'Online site logos' }).uncheck()
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Add link', exact: true }).click()
  await page.getByLabel('URL', { exact: true }).fill('https://example.org/article?q=fixture')
  await expect(page.getByRole('dialog').locator('.site-icon')).toHaveText('E')
  await page.getByRole('button', { name: 'Save link' }).click()
  const icon = page.getByRole('link', { name: /example.org/ }).locator('.site-icon')
  await expect(icon).toHaveText('E')
  await page.getByRole('button', { name: 'Privacy blur' }).click()
  await page.reload()
  await expect(icon).toHaveText('E')
  await page.getByRole('button', { name: 'Privacy blur' }).click()
  await expect(icon).toHaveText('E')
  expect(requests).toEqual([])
  expect(await page.pageErrors()).toEqual([])
})

test('previously enabled lookups and imported icon addresses cannot trigger requests', async ({
  page,
  baseURL,
}) => {
  const requests: string[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (/^https?:$/.test(url.protocol) && (url.origin !== baseURL || url.href.includes('example.org')))
      requests.push(url.href)
  })
  const backup = {
    exportType: 'vesper-full-workspace-backup',
    exportVersion: 3,
    ...sample,
    preferences: { ...sample.preferences, remoteIcons: true, onlineFavicons: false },
    pages: sample.pages.map(item => ({
      ...item,
      boards: item.boards.map(board => ({
        ...board,
        links: [
          {
            id: board.id,
            title: board.name,
            url: 'https://example.org/',
            icon: 'https://example.org/image.png',
          },
        ],
      })),
    })),
  }
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Backup & Sync', exact: true }).click()
  await page.getByRole('button', { name: 'Backup and restore' }).click()
  await page.getByLabel('Import JSON file').setInputFiles({
    name: 'example.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('button', { name: 'Restore workspace' }).click()
  const icon = page.getByRole('link', { name: /Everyday/ }).locator('.site-icon')
  await expect(icon).toHaveText('E')
  await page.reload()
  await expect(icon).toHaveText('E')
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toContain('"remoteIcons":false')
  expect(requests).toEqual([])
  expect(await page.pageErrors()).toEqual([])
})

test('broken embedded logos fall back to the bundled logo or initial', async ({ page }) => {
  await page.addInitScript(() => {
    const icon = 'data:image/png;base64,AA=='
    const links = [
      { title: 'Example', url: 'https://example.invalid/', icon },
      { title: 'Source', url: 'https://github.com/', icon },
    ]
    localStorage.setItem('vesper_bookmarks_data', JSON.stringify(links))
  })
  await page.goto('/')
  await expect(page.getByRole('link', { name: /Example/ }).locator('.site-icon')).toHaveText('E')
  await expectLogo(page.getByRole('link', { name: /Source/ }))
  expect(await page.pageErrors()).toEqual([])
})
