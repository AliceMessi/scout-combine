import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { collectErrors, scout } from './helpers'

test('operator menu exports the saved runs as a CSV download', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/?autoplay=sharp&speed=20')
  await expect.poll(() => scout(page).runs(), { timeout: 30_000 }).toBe(1)
  await page.keyboard.press('Control+Shift+O')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export CSV' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^scout-combine-\d{4}-\d{2}-\d{2}\.csv$/)
  const lines = readFileSync(await download.path(), 'utf-8').trim().split('\n')
  expect(lines[0]).toBe('id,day,endedAt,tag,role,overall,reaction,flick,lastHit')
  expect(lines.length).toBeGreaterThanOrEqual(2)
  expect(lines[1].split(',')[3]).toBe('BOT')
  await expect(page.locator('#operator .status')).toHaveText(/^Exported \d+ runs?$/)
  expect(errors).toEqual([])
})

test('a staff PIN keeps visitors out of the operator menu', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('Control+Shift+O')
  await page.getByLabel(/Staff PIN/).fill('12')
  await page.getByRole('button', { name: 'Set PIN' }).click()
  await expect(page.getByText('Not set: use 4 to 8 digits')).toBeVisible()
  await page.getByLabel(/Staff PIN/).fill('4821')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/PIN set/)).toBeVisible()
  await page.reload()
  await page.keyboard.press('Control+Shift+O')
  await expect(page.getByRole('button', { name: 'Clear today' })).toHaveCount(0)
  await page.getByLabel('PIN').fill('0000')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Wrong PIN')).toBeVisible()
  // Five misses in a row: even the right PIN has to wait.
  await page.clock.install()
  for (let i = 0; i < 4; i++) {
    await page.getByLabel('PIN').fill('0000')
    await page.keyboard.press('Enter')
  }
  await page.getByLabel('PIN').fill('4821')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/Too many tries: wait \d+ s/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Clear today' })).toHaveCount(0)
  await page.clock.fastForward(31_000)
  await expect(page.getByRole('button', { name: 'Clear today' })).toHaveCount(0)
  await page.getByLabel('PIN').fill('4821')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Clear today' })).toBeVisible()
})
