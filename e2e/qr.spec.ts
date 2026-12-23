import { expect, test, type Page } from '@playwright/test'
import jsQR from 'jsqr'
import { collectErrors, waitPhase } from './helpers'

/** Reads a QR code from what is really on screen: a screenshot, not the canvas behind it. */
async function readQr(page: Page): Promise<string | null> {
  const png = (await page.screenshot()).toString('base64')
  const { data, width, height } = await page.evaluate(async b64 => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const g = c.getContext('2d')!
    g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, c.width, c.height)
    let s = ''
    for (let i = 0; i < d.data.length; i += 32768) s += String.fromCharCode(...d.data.subarray(i, i + 32768))
    return { data: btoa(s), width: c.width, height: c.height }
  }, png)
  return jsQR(new Uint8ClampedArray(Buffer.from(data, 'base64')), width, height)?.data ?? null
}

for (const [width, height] of [[1280, 720], [1920, 1080]]) {
  test(`the card's QR code opens the same result on a phone (${width}x${height})`, async ({ page, browser, baseURL }) => {
    const errors = collectErrors(page)
    await page.setViewportSize({ width, height })
    await page.goto('/?autoplay=sharp&speed=8')
    await waitPhase(page, 'card', 60_000)
    const url = await readQr(page)
    expect(url).toMatch(/^https:\/\/scout-combine-hoken-tech\.pages\.dev\/card\.html#1\.[A-Z]{3}\./)
    const parts = url!.split('#')[1].split('.')

    const phone = await browser.newPage({ viewport: { width: 390, height: 844 } })
    const phoneErrors = collectErrors(phone)
    // Where the system can share files the page opens its share sheet, which a test can't answer: use the download.
    await phone.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: () => false }))
    const requests: string[] = []
    phone.on('request', r => requests.push(r.url()))
    await phone.goto(new URL(`card.html#${url!.split('#')[1]}`, baseURL).toString())
    await expect(phone.locator('#tag')).toHaveText(parts[1])
    await expect(phone.locator('#reaction-score')).toHaveText(parts[2])
    await expect(phone.locator('#flick-score')).toHaveText(parts[3])
    await expect(phone.locator('#lasthit-score')).toHaveText(parts[4])
    // The result must never leave the phone.
    expect(requests.filter(r => r.includes(parts.slice(1).join('.')) && !r.includes('#'))).toEqual([])
    expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const download = phone.waitForEvent('download', { timeout: 10_000 })
    await phone.locator('#save-btn').click()
    expect((await download).suggestedFilename()).toBe(`scout-combine-${parts[1]}.png`)
    expect([...errors, ...phoneErrors]).toEqual([])
    await phone.close()
  })
}

test('a broken card link says so', async ({ page }) => {
  await page.goto('/card.html#1.AAA.999')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.locator('#card')).toBeHidden()
})
