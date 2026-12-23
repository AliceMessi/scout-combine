import { expect, test } from '@playwright/test'
import { collectErrors, scout, waitPhase } from './helpers'

test('A then L opens and starts a duel; one player alone goes back to attract', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/?speed=4')
  // Watch every frame from before the press: at this speed the wait lasts only 3 s.
  await Promise.all([waitPhase(page, 'duel-join', 10_000), page.keyboard.press('a')])
  await waitPhase(page, 'attract', 10_000)
  await page.keyboard.press('l')
  await page.keyboard.press('a')
  await waitPhase(page, 'duel-rule', 5_000)
  await waitPhase(page, 'duel-quickdraw', 5_000)
  expect(errors).toEqual([])
})

test('a click while waiting for a rival starts the solo run', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('a')
  await expect.poll(() => scout(page).phase()).toBe('duel-join')
  await page.mouse.click(800, 450)
  await expect.poll(() => scout(page).phase()).toBe('tag')
})

test('the duel keys do nothing in a solo run', async ({ page }) => {
  await page.goto('/')
  await page.mouse.click(800, 450)
  await expect.poll(() => scout(page).phase()).toBe('tag')
  await page.keyboard.press('a')
  await page.keyboard.press('l')
  await page.waitForTimeout(200)
  expect(await scout(page).phase()).toBe('tag')
})

test('bots play a whole duel and a rematch, nothing is saved', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/?duel=sharp,average&speed=20')
  await waitPhase(page, 'duel-steal')
  await waitPhase(page, 'duel-result')
  const score = await page.evaluate(() => (window as unknown as { __scout: { duelScore(): [number, number] } }).__scout.duelScore())
  expect(score[0]).not.toBe(score[1])
  await waitPhase(page, 'duel-quickdraw')
  expect(await scout(page).runs()).toBe(0)
  expect(errors).toEqual([])
})

test('on a phone the duel is played by touch, one half of the screen each', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 800, height: 450 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  await page.goto('/')
  await page.touchscreen.tap(580, 380) // the duel panel
  await expect.poll(() => scout(page).phase()).toBe('duel-join')
  await page.touchscreen.tap(600, 200)
  await page.waitForTimeout(150)
  expect(await page.evaluate(() => (window as unknown as { __scout: { phase(): string } }).__scout.phase())).toBe('duel-join') // the opening tap chose no side
  await page.touchscreen.tap(200, 200)
  await expect.poll(() => scout(page).phase()).toBe('duel-rule')
  await context.close()
})

test('the two panels of the attract screen: left plays alone, right opens a duel', async ({ page }) => {
  await page.goto('/')
  await page.mouse.click(1160, 750)
  await expect.poll(() => scout(page).phase()).toBe('duel-join')
  await page.mouse.click(440, 750) // a click on the join screen: alone after all
  await expect.poll(() => scout(page).phase()).toBe('tag')
})
