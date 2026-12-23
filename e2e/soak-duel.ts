/**
 * Duel soak: bot duels back to back at 200x, then real-time play with frame timing. About a minute.
 * Needs a running preview: npx tsx e2e/soak-duel.ts [baseUrl] [duels] [seconds]. Writes docs/SOAK-DUEL.md.
 */
import { chromium, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'

const BASE = process.argv[2] ?? 'http://localhost:5180/'
const DUELS = Number(process.argv[3] ?? 150)
const SECONDS = Number(process.argv[4] ?? 25)
const errors: string[] = []
const watch = (p: Page) => {
  p.on('console', m => m.type() === 'error' && errors.push(m.text()))
  p.on('pageerror', e => errors.push(String(e)))
}
const duels = (p: Page, n: number) => p.waitForFunction(`window.__scout.duels() >= ${n}`, undefined, { timeout: 300_000, polling: 100 })
async function heap(p: Page) {
  const cdp = await p.context().newCDPSession(p)
  await cdp.send('HeapProfiler.collectGarbage')
  await cdp.detach()
  return p.evaluate(() => (performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize / 1048576)
}

const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'chromium' } : {}), args: ['--enable-precise-memory-info', ...(process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] : [])] })
const context = await browser.newContext({ viewport: { width: 1600, height: 900 } })
await context.addInitScript(() => {
  const w = window as unknown as { __work: number[] }
  w.__work = []
  const orig = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = cb =>
    orig(t => {
      const s = performance.now()
      cb(t)
      if (w.__work.length < 100_000) w.__work.push(performance.now() - s)
    })
})
const fast = await context.newPage()
watch(fast)
await fast.goto(new URL('?duel=sharp,average&speed=200', BASE).toString())
const early = Math.min(20, DUELS)
await duels(fast, early)
const a = await heap(fast)
await duels(fast, DUELS)
const b = await heap(fast)

// Real time runs alone, so the fast part can't disturb the frame times.
const page = await context.newPage()
watch(page)
await fast.close()
await page.goto(new URL('?duel=sharp,average', BASE).toString())
await page.waitForTimeout(SECONDS * 1000)
const work = (await page.evaluate(() => (window as unknown as { __work: number[] }).__work.slice(10))).sort((x, y) => x - y)
const q = (p: number) => work[Math.floor(p * work.length)].toFixed(2)
await browser.close()

const heapOk = b <= a + 5
const frameOk = Number(q(0.95)) < 16.7
const ok = (x: boolean) => (x ? 'PASS' : '**FAIL**')
const md = `# Duel soak test

Run on ${new Date().toISOString().slice(0, 10)} with \`npx tsx e2e/soak-duel.ts\` against the production build, headless Chromium, 1600 x 900.

| Check | Measured | Criterion | Result |
|---|---|---|---|
| JS heap after forced GC, duel ${early} to duel ${DUELS} | ${a.toFixed(2)} MB to ${b.toFixed(2)} MB | at most +5 MB | ${ok(heapOk)} |
| Game work per frame, ${SECONDS} s in real time (${work.length} frames) | p50 ${q(0.5)} ms, p95 ${q(0.95)} ms, p99 ${q(0.99)} ms | p95 < 16.7 ms | ${ok(frameOk)} |
| Console errors | ${errors.length} | 0 | ${ok(errors.length === 0)} |

Two bots play (sharp v average); this checks stability, not whether people enjoy it.
`
writeFileSync(new URL('../docs/SOAK-DUEL.md', import.meta.url), md)
console.log(md, errors.slice(0, 5))
process.exit(heapOk && frameOk && errors.length === 0 ? 0 : 1)
