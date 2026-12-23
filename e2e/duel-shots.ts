/** Duel screenshots for the docs: npx tsx e2e/duel-shots.ts [baseUrl] [outDir] (needs a running preview). */
import { chromium } from '@playwright/test'

const BASE = process.argv[2] ?? 'http://localhost:5180/'
const OUT = process.argv[3] ?? 'docs/media'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
const until = (cond: string) => page.waitForFunction(`(() => { const h = window.__scout; return ${cond} })()`, undefined, { polling: 'raf', timeout: 90_000 })
const shot = (n: string) => page.screenshot({ path: `${OUT}/duel-${n}.png` })
await page.goto(BASE)
await page.waitForTimeout(800)
await page.keyboard.press('a')
await page.waitForTimeout(300)
await shot('join')
await page.goto(new URL('?duel=sharp,average', BASE).toString())
await until(`h.phase() === 'duel-rule'`)
await page.waitForTimeout(700)
await shot('rule')
await until(`h.phase() === 'duel-quickdraw' && h.duelScore()[0] + h.duelScore()[1] === 3`)
await page.waitForTimeout(250)
await shot('quickdraw')
await until(`h.phase() === 'duel-steal'`)
await page.waitForTimeout(9000)
await shot('steal')
await until(`h.phase() === 'duel-result'`)
await page.waitForTimeout(2000)
await shot('result')
await browser.close()
