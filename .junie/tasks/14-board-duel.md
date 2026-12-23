# Junie task 14: live duel on the leaderboard window

Read first: `.junie/guidelines.md`, `docs/specs/2026-12-23-duel-and-card-link-design.md`, `src/live.ts` (the `duel` message), `src/boardState.ts`, `src/board.ts`, `src/render/board.ts`.

## What to build

While two fans play a duel, the second monitor shows a big live scoreline in place of the leaderboard table, readable from 5 metres. When the duel ends (an `idle` message or any solo message), the normal board comes back.

## Interfaces (exact)

```ts
// src/boardState.ts
export const DUEL_STALE_MS = 60_000
export type DuelBoard = {
  stage: 'join' | 'quickdraw' | 'steal' | 'sudden' | 'result'
  title: string            // 'WAITING FOR A RIVAL' | 'QUICK DRAW' | 'STEAL THE LAST HIT' | 'SUDDEN DEATH' | 'BLUE WINS' | 'GOLD WINS'
  blue: number
  gold: number
  leader: 0 | 1 | null     // null when level
  streak: string | null    // 'BLUE · 3 IN A ROW', only when streak.n >= 2
}
/** null when the last message is not a duel, or arrived DUEL_STALE_MS or more ago. */
export function duelBoard(live: LiveMsg | null, ageMs: number): DuelBoard | null
```

```ts
// src/render/duelBoard.ts
export function drawDuelBoard(ctx: CanvasRenderingContext2D, d: DuelBoard, status: DataStatus): void
```

## Behaviour

- `src/board.ts` stores when the last live message arrived (`performance.now()`) and draws `drawDuelBoard` instead of `drawBoard` when `duelBoard(...)` is not null. The table must come back by itself once the message is stale; the 500 ms ambient redraw is enough.
- Layout, logical 1600x900: title at the top (about 70 px); BLUE on the left half in `C.cyan`, GOLD on the right half in `C.gold`; scores at least 300 px tall; the leader glows. Under them, one horizontal tug-of-war bar split by share of points (half and half at 0-0). Streak line at the bottom.
- If `status` is `stale` or `unavailable`, still show the small orange line 'STORAGE ERROR — TELL THE BOOTH STAFF' at the top right: a duel must not hide a storage problem.
- `boardState(...).nowPlaying` for a duel message is `'DUEL — BLUE 3 : 2 GOLD'`.
- The board never writes to storage.

## Tests first (watch each fail before writing the code)

`tests/duelBoard.test.ts`: every title; leader and level; streak hidden at 1 and shown at 2; null for solo messages, for `idle`, for no message, and at exactly `DUEL_STALE_MS`; `nowPlaying` text.

## Don't touch

`src/main.ts`, `src/live.ts`, `src/duel/*`, `src/render/screens.ts`, `package.json`.

## Done when

`npm run typecheck` and the whole `npm test` are green. Do not commit; the maintainer reviews and commits. If something is unclear, stop and write the question instead of guessing.
