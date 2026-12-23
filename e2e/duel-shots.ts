/** Duel and card screenshots for the docs: npx tsx e2e/duel-shots.ts [baseUrl] [outDir] (needs a running preview). */
import { chromium, type Page } from '@playwright/test'

const BASE = process.argv[2] ?? 'http://localhost:5180/'
const OUT = process.argv[3] ?? 'docs/media'
const url = (p: string) => new URL(p, BASE).toString()
const browser = await chromium.launch()
const viewport = { width: 1600, height: 900 }
const until = (p: Page, cond: string) => p.waitForFunction(`(() => { const h = window.__scout; return ${cond} })()`, undefined, { polling: 'raf', timeout: 90_000 })

// Each group has its own browser context, so they run side by side.
async function join() {
  const page = await browser.newPage({ viewport })
  await page.goto(BASE)
  await page.waitForTimeout(800)
  await page.keyboard.press('a')
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${OUT}/duel-join.png` })
}

async function duel() {
  const ctx = await browser.newContext({ viewport })
  const board = await ctx.newPage()
  await board.goto(url('board.html'))
  const page = await ctx.newPage()
  const shot = (n: string) => page.screenshot({ path: `${OUT}/duel-${n}.png` })
  await page.goto(url('?duel=sharp,average&speed=3'))
  await until(page, `h.phase() === 'duel-rule'`)
  await page.waitForTimeout(250)
  await shot('rule')
  await until(page, `h.phase() === 'duel-quickdraw' && h.duelScore()[0] + h.duelScore()[1] === 3`)
  await page.waitForTimeout(80)
  await shot('quickdraw')
  await until(page, `h.phase() === 'duel-steal'`)
  await page.waitForTimeout(3000)
  await shot('steal')
  await board.screenshot({ path: `${OUT}/duel-board.png` })
  await until(page, `h.phase() === 'duel-result'`)
  await page.waitForTimeout(700)
  await shot('result')
}

async function card() {
  const page = await browser.newPage({ viewport })
  await page.goto(url('?autoplay=average&speed=4')) // slow enough that a busy PC still catches the card
  await until(page, `h.phase() === 'card'`)
  await page.screenshot({ path: `${OUT}/card.png` })
}

async function phone() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  await page.goto(url('card.html#1.KAT.74.82.56.215.0.59.31.1.9.16'))
  await page.screenshot({ path: `${OUT}/card-phone.png`, fullPage: true })
  const saved = page.waitForEvent('download')
  await page.locator('#save-btn').click()
  await (await saved).saveAs(`${OUT}/card-image.png`)
}

await Promise.all([join(), duel(), card(), phone()])
await browser.close()
