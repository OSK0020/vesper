import { expect, test } from '@playwright/test'

test('board choices use one Tab stop per group and keep edits after cancelling deletion', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const press = (key: string) => page.keyboard.press(key)
  await page.goto('/')
  await button('Everyday options').press('Enter')
  await page.getByRole('combobox', { name: 'Column' }).press('Tab')
  await expect(button('Color #b09aff')).toBeFocused()
  await press('ArrowRight')
  await expect(button('Color #ff9dbe')).toBeFocused()
  await expect(button('Color #ff9dbe')).toHaveAttribute('aria-pressed', 'true')
  await press('Tab')
  await expect(button('star icon')).toBeFocused()
  await press('ArrowDown')
  await expect(button('plane icon')).toBeFocused()
  await press('ArrowLeft')
  await press('ArrowUp')
  await expect(button('folder icon')).toBeFocused()
  await expect(button('folder icon')).toHaveAttribute('aria-pressed', 'true')
  await press('Tab')
  await expect(button('Delete board')).toBeFocused()
  await press('Enter')
  await expect(button('Keep board')).toBeFocused()
  await press('Enter')
  await expect(button('Delete board')).toBeFocused()
  await press('Shift+Tab')
  await expect(button('folder icon')).toBeFocused()
  await press('Shift+Tab')
  await expect(button('Color #ff9dbe')).toBeFocused()
  await button('Save board').press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button('Everyday options').press('Enter')
  await expect(button('Color #ff9dbe')).toHaveAttribute('aria-pressed', 'true')
  await expect(button('folder icon')).toHaveAttribute('aria-pressed', 'true')
})

test('cancelling a reset or restore returns focus to its original action', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('/')
  await button('Settings').press('Enter')
  await button('Backup & Sync').press('Enter')
  await button('Backup and restore').press('Enter')
  await button('Reset workspace').press('Enter')
  await expect(button('Cancel')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(button('Reset workspace')).toBeFocused()
  await page.getByLabel('Import JSON file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ importedBookmarks: [] })),
  })
  await expect(button('Cancel')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(button('Import JSON')).toBeFocused()
})
