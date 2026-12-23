import { expect, test } from '@playwright/test'
import { collectErrors, scout } from './helpers'

type BoardHook = { runs(): { tag: string }[]; liveMsg(): { type: string } | null; offlineError(): boolean }
const board = (page: import('@playwright/test').Page) => ({
  tags: () => page.evaluate(() => (window as unknown as { __board: BoardHook }).__board.runs().map(r => r.tag)),
  live: () => page.evaluate(() => (window as unknown as { __board: BoardHook }).__board.liveMsg()?.type ?? null),
})

test('the board window shows the run live and lists it when it ends', async ({ context }) => {
  const boardPage = await context.newPage()
  const boardErrors = collectErrors(boardPage)
  await boardPage.goto('/board.html')
  expect(await board(boardPage).tags()).toEqual([])

  const game = await context.newPage()
  const gameErrors = collectErrors(game)
  await game.goto('/?autoplay=sharp&speed=20')
  await expect.poll(() => board(boardPage).live(), { timeout: 30_000 }).toBe('drill')
  await expect.poll(() => scout(game).runs(), { timeout: 30_000 }).toBe(1)
  await expect.poll(() => board(boardPage).tags(), { timeout: 10_000 }).toEqual(['BOT'])
  expect(boardErrors).toEqual([])
  expect(gameErrors).toEqual([])
})

test('the board window follows a duel and goes back to the rankings', async ({ context }) => {
  const boardPage = await context.newPage()
  const errors = collectErrors(boardPage)
  await boardPage.goto('/board.html')
  const game = await context.newPage()
  await game.goto('/?speed=2') // the wait for a rival lasts 6 s: at 4x a busy PC could miss it
  await game.keyboard.press('a')
  await expect.poll(() => board(boardPage).live()).toBe('duel')
  // Nobody joins: the board must not stay stuck on the duel.
  await expect.poll(() => board(boardPage).live(), { timeout: 10_000 }).toBe('idle')
  expect(errors).toEqual([])
})

test('reloading the game in the middle of a duel clears it from the board', async ({ context }) => {
  const boardPage = await context.newPage()
  await boardPage.goto('/board.html')
  const game = await context.newPage()
  await game.goto('/')
  await game.keyboard.press('a')
  await expect.poll(() => board(boardPage).live()).toBe('duel')
  await game.reload()
  await expect.poll(() => board(boardPage).live()).toBe('idle')
})
