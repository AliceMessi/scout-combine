/**
 * README screenshots of the production build: npx tsx e2e/screenshots.ts [baseUrl]
 * (needs `npx vite preview --port 5180` running). Writes docs/media/*.png.
 */
import { chromium, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'

const BASE = process.argv[2] ?? 'http://localhost:5180/'
const out = (n: string) => new URL(`../docs/media/${n}.png`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
type Hook = { phase(): string; drill(): string | null; runs(): number }

async function until(page: Page, f: (h: Hook) => boolean, ms = 120_000) {
  await page.waitForFunction(
    src => new Function('h', `return (${src})(h)`)((window as unknown as { __scout: Hook }).__scout),
    f.toString(),
    { timeout: ms, polling: 'raf' },
  )
}

/** Reads the canvas inside the page, `ms` from now: an ordinary screenshot arrives late on a busy PC and once showed the next screen. */
async function shot(page: Page, name: string, phase: string, ms: number) {
  const [now, data] = await page.evaluate(
    wait =>
      new Promise<[string, string]>(done =>
        setTimeout(() => requestAnimationFrame(() => done([(window as unknown as { __scout: Hook }).__scout.phase(), document.querySelector('canvas')!.toDataURL('image/png')])), wait),
      ),
    ms,
  )
  if (now !== phase) throw new Error(`${name}.png would show the wrong screen: ${now}, not ${phase}`)
  writeFileSync(out(name), Buffer.from(data.split(',')[1], 'base64'))
}

const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] } : {})
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } })
const game = await ctx.newPage()
await game.goto(BASE)
await game.waitForTimeout(9500) // the title lasts 7 s, then two bots play a duel
await game.screenshot({ path: out('attract') })
await game.mouse.click(800, 450)
await until(game, h => h.phase() === 'tag')
await shot(game, 'tag', 'tag', 400)

await game.close()

// A morning at the booth: eight tags, real bot runs, fast forward.
const crowd = [['MIA', 'sharp'], ['ZED', 'average'], ['KAI', 'sharp'], ['LEO', 'average'], ['NOA', 'casual'], ['IVY', 'sharp'], ['MAX', 'average'], ['ROB', 'casual']]
for (const [tag, level] of crowd) {
  const p = await ctx.newPage()
  await p.goto(new URL(`?autoplay=${level}&speed=200&tag=${tag}`, BASE).toString())
  await until(p, h => h.runs() >= 1)
  await p.close()
}
const board = await ctx.newPage()
await board.goto(new URL('board.html', BASE).toString())

// A sharp bot plays the drills; shots are taken a few seconds into each one.
const bot = await ctx.newPage()
await bot.goto(new URL('?autoplay=sharp&speed=2&tag=KAT', BASE).toString())
for (const d of ['reaction', 'flick', 'lasthit']) {
  await until(bot, new Function('h', `return h.phase() === 'drill' && h.drill() === '${d}'`) as (h: Hook) => boolean)
  await shot(bot, d, 'drill', d === 'reaction' ? 4500 : 3000)
  if (d === 'flick') await board.screenshot({ path: out('board') })
  if (d === 'reaction') {
    await until(bot, h => h.phase() === 'score')
    await shot(bot, 'score', 'score', 750)
  }
}
await until(bot, h => h.phase() === 'card')
await shot(bot, 'card', 'card', 1450)
await browser.close()
console.log('screenshots written to docs/media')
