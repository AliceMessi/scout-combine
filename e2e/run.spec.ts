import { expect, test } from '@playwright/test'
import { collectErrors, scout, waitPhase } from './helpers'

test('a click on the attract screen opens the tag screen', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')
  await expect.poll(() => scout(page).phase()).toBe('attract')
  await page.mouse.click(800, 450)
  await expect.poll(() => scout(page).phase()).toBe('tag')
  expect(errors).toEqual([])
})

test('a bot run goes from tag to card, is saved, and the next run starts clean', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/?autoplay=sharp&speed=20')
  const s = scout(page)
  await waitPhase(page, 'drill')
  await waitPhase(page, 'card')
  await expect.poll(s.runs, { timeout: 10_000 }).toBe(1)
  // The card ends, the run is dropped and autoplay starts a fresh one.
  await waitPhase(page, 'drill')
  expect(await s.runs()).toBe(1)
  expect(errors).toEqual([])
})

test('clicks left over from the last drill do not close the card', async ({ page }) => {
  await page.goto('/?autoplay=average&speed=8')
  await waitPhase(page, 'drill')
  // A real player keeps clicking all the way through.
  const shown = page.evaluate(
    () =>
      new Promise<number>(resolve => {
        const h = (window as unknown as { __scout: { phase(): string } }).__scout
        let start = 0
        let last = performance.now()
        let slowest = 0 // the measure can be off by one frame at each end
        const c = document.getElementById('game')!
        const tick = () => {
          slowest = Math.max(slowest, performance.now() - last)
          last = performance.now()
          c.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 800, clientY: 800, pointerType: 'mouse' }))
          if (!start && h.phase() === 'card') start = performance.now()
          if (start && h.phase() !== 'card') resolve((performance.now() - start + 2 * slowest) * 8)
          else requestAnimationFrame(tick)
        }
        tick()
      }),
  )
  expect(await shown).toBeGreaterThanOrEqual(3000) // game time; the card ignores the first 3 s
})

test('on a phone the card opens its page by touch, and the operator menu keeps the focus', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 800, height: 450 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  await page.goto('/?autoplay=sharp&speed=6')
  await waitPhase(page, 'card')
  // Taps in the first 3 s may be left over from the last drill: they do nothing, later ones open the page.
  await page.touchscreen.tap(378, 112)
  await page.waitForTimeout(100)
  expect(page.url()).not.toContain('card.html')
  await expect(async () => {
    if (!page.url().includes('card.html')) await page.touchscreen.tap(378, 112)
    expect(page.url()).toMatch(/card\.html#1\.BOT\./)
  }).toPass({ intervals: [100], timeout: 10_000 })
  await expect(page.locator('#card')).toBeVisible()
  await page.goto('/')
  await page.keyboard.press('Control+Shift+O')
  const sound = page.getByRole('button', { name: /^Sound/ })
  await expect(sound).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(sound).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByRole('button', { name: /^Close/ })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(sound).toBeFocused()
  await context.close()
})
