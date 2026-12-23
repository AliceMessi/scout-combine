# Air task 16: a board the crowd can read, and booth settings

Agent: Junie, launched by JetBrains Air (`air agents run junie`). Read first: `.junie/guidelines.md`, `src/boardState.ts`, `src/render/board.ts`, `src/board.ts`, `src/settings.ts`, `src/operator.ts`, `src/main.ts` (only the `createOperatorMenu({...})` block), and their tests.

## Why

Reviewers found three problems with the second monitor: from 2 metres rows 2 to 10 are too small; one keen player fills the table with their own runs; a screen reader finds only a picture. Booth staff also want the name of their event and of their sponsor on it.

## 1. One row per tag, eight big rows

- `boardState().top`: only the best run of each tag (same ordering as now: overall, then earlier `endedAt`, then `id`), at most `BOARD_ROWS = 8` rows. Export `BOARD_ROWS`. `count` still counts every run. `best` is unchanged.
- `src/render/board.ts`: rows fill the table panel. Logical sizes (the area is 1600 x 900): row 1 tag and score at least 60 px; rows 2-8 tag at least 46 px, score at least 48 px, role at least 32 px, rank at least 40 px. Nothing overlaps and nothing leaves the panel. Column headers stay.

## 2. Booth settings

- `Settings` gets `event: string` and `sponsor: string`, both '' by default. Export `EVENT_MAX = 28`, `SPONSOR_MAX = 40` and the pure function `cleanLabel(s: string, max: number): string`: control characters become spaces, runs of white space become one space, trimmed, cut to `max` characters without splitting an emoji, and trimmed again.
- `loadSettings` cleans both values, accepts settings saved before this change (fields missing), and ignores values that are not strings. It must keep `sound` and `pin` in all these cases.
- Operator menu: one form with two text fields, "Event name" and "Sponsor line", with `maxLength`, filled with the current values, and one button "Save names". After saving, the status line says `Names saved` (or `Names cleared` when both are empty). New deps: `names(): { event: string; sponsor: string }` and `setNames(n: { event: string; sponsor: string }): void`; wire them in `main.ts`. Typing in these fields must not reach the game. The form comes before the PIN form; "Close (Esc)" stays the last button. The menu's PIN lock hides this form like the others.
- Board window: the event name at the top right (when there is no storage error message there), the sponsor line at the bottom centre between "RUNS TODAY" and "NOW PLAYING". Text that is too wide shrinks to fit its space (`ctx.measureText`); it never overlaps its neighbours. Empty values draw nothing.
- The board window picks up new names at once through the `storage` event, and also when it reloads its data. Set them with `textContent` or `fillText` only, never as HTML.

## 3. A text version for screen readers

- Pure function in a new file `src/boardText.ts`:
  `boardText(state: ReturnType<typeof boardState>, duel: DuelBoard | null, status: DataStatus, names: { event: string; sponsor: string }): { heading: string; notice: string; rows: string[]; best: string[] }`
  - `heading`: `Today's scouts`, or `Today's scouts, <event>`.
  - `rows`: `AAA, Opener, 82 out of 100`, in order. Empty when status is `loading` or `unavailable`.
  - `best`: `Best reaction: AAA, 90`, `Best flick: ...`, `Best last hit: ...`; a missing record gives no line.
  - `notice`: the duel (`Duel: Steal the last hit, blue 3, gold 5`, `Duel: Blue wins, blue 8, gold 5`) if there is one, else `Leaderboard unavailable, storage error` / `Loading` / `No scouts yet today, be the first`, else `Now playing: ...`, else ''. With status `stale` it starts with `Storage error, showing the last saved data. `.
- `board.html`: a visually hidden section (clip technique, not `display: none`) with an `h1`, a `p` with `role="status"`, an `ol` and a `ul`. The canvas becomes `aria-hidden="true"` and loses its role and label.
- `src/board.ts` writes it only when the text changed, so a screen reader is not interrupted twice a second.

## Rules

Tests first (Vitest). Update existing tests only where this brief changes the behaviour (for example the cap of 10 becomes 8, with different tags). Do not weaken or delete any other test. No new dependencies. No changes to the drills, the duel, the scoring or the card. Do not commit or push. Do not start a browser or Playwright: the reviewer runs those.

If something is unclear, stop and write the question instead of guessing.

Finished means: `npm run typecheck` and `npm test` are green, with new tests for one row per tag, the cap of 8, `cleanLabel`, old saved settings, the operator form and `boardText`; and a short summary of the files changed.
