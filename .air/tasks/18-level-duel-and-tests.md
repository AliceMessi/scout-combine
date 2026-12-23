# Air task 18: a duel that ends level, and the tests the review asked for

Agent: Junie, launched by JetBrains Air (`air agents run junie`). Read first: `.junie/guidelines.md`, `src/duel/duel.ts`, `src/duel/bot.ts`, `src/render/duel.ts`, `src/render/duelBoard.ts`, `src/boardState.ts`, `src/boardText.ts`, `src/live.ts`, `src/main.ts`, `src/render/drills.ts` (flick), and their tests.

## Why

The independent review (task 17) proved that two players who hammer their keys together could play for ever. Sudden death now stops after `SUDDEN_ROUNDS` level rounds, but the duel then jumps to the start screen: the players never learn how it ended. A second reviewer undid three of the fixes of that review and all unit tests still passed.

## 1. Level result

- In `src/duel/duel.ts`, when the last sudden-death round is level, go to phase `result` with `winner() === null` instead of `over`. The streak is forgotten (`streak() === null`). Both seats can press again for a rematch exactly as after a win, and `RESULT_MS` without both still leads to `over`.
- Result screen (`src/render/duel.ts`): title `LEVEL`, neutral colour (`C.white`), the score as usual, same rematch prompts. No confetti or winner highlight for either side.
- Board (`src/boardState.ts`, `src/boardText.ts`, `src/render/duelBoard.ts`): title `LEVEL`; text version `Duel: Level, blue 3, gold 3`.
- `src/main.ts`: the status line for screen readers says `Level, 3 to 3.`; nothing may treat a `null` winner as Gold. Check every use of `winner()`.
- `playDuelHeadless` returns `winner: Seat | null` and no longer throws for a level result; it still throws when the duel ends in `over`. `scripts/balance.ts` counts a level duel as a win for nobody.

## 2. Three fixes without a test

Make each one testable with the smallest possible extraction, keep the behaviour, and write a test that fails when the fix is undone:

- **Late save.** The part of `saveRun` in `src/main.ts` that lets only the newest save write the line on the card: move it to a new file `src/cardLine.ts` as `createCardLine(): { begin(): (line: string) => void; text(): string }`. `begin()` returns a writer; a writer of an earlier `begin()` does nothing.
- **Target size.** In the first frame after a Flick target appears, the outer circle is drawn with exactly the radius that counts as a hit. Test the real renderer with a recording fake context.
- **Board prompt.** Before the first duel the board must not speak of a winner. Move the choice of the bottom line of `drawDuelBoard` to a pure exported function `duelBoardLine(d)` in the same file and test the stages join, playing, result with a winner, result level (`LEVEL — PLAY AGAIN?`), and a running streak.

## 3. WebStorm run configurations

Add shared npm configurations for `build`, `preview`, `typecheck` and `screenshots` in `.idea/runConfigurations/`, same format as the existing ones.

## Rules

Tests first (Vitest), and see them fail. Do not weaken or delete tests; change an existing one only where section 1 changes the behaviour. No new dependencies. Do not change drills, scoring, timing constants or the solo card's look. Do not commit or push. Do not start a browser, Playwright, the soak or the balance script: the reviewer runs those.

If something is unclear, stop and write the question instead of guessing.

Finished means: `npm run typecheck` and `npm test` are green; there are new tests for the level result, its rematch, its timeout, the lost streak and the three fixes above; four new run configurations exist; and a short summary lists the files changed and which tests failed before the code was written.
