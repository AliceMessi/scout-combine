# Air task 17: independent review of the new version

Agent: Junie, launched by JetBrains Air (`air agents run junie`), with a model that did not write this code. Read only: do not change, create or delete any project file except the report named below. Do not commit, push, install anything or start a browser.

Scout Combine runs for hours on one PC at a noisy booth, with players who mash keys. Most of the code between commit `b398341` and `HEAD` was written by another agent. Find what it got wrong.

Look at `git diff b398341 HEAD -- src board.html card.html index.html` and read the full files around the changes. In order of importance:

1. Rules that a player can break or that are unfair: `src/duel/*`, `src/drills/robots.ts`, `src/drills/lasthit.ts`, `src/run.ts`, `src/scoring.ts`.
2. States the game cannot leave, timers that never end, input that leaks from one screen to the next: `src/main.ts`, `src/demo.ts`, `src/operator.ts`.
3. Memory or work that grows over a day: `src/render/arena.ts` (canvas cache), `src/render/fx.ts`, `src/quality.ts`, `src/board.ts`.
4. What a crafted link can do to `card.html`: `src/cardLink.ts`, `src/card.ts`.
5. Text shown to the player that is false or contradicts the code.

For each problem give: file and line, the exact steps or inputs that trigger it, what happens, what should happen, and how sure you are. Prove it where you can with a small script run with `npx tsx` from the system temp folder, or by naming the test that is missing. No style remarks, no renaming, no praise. If you find nothing in a point, say so.

Finished means: `docs/reviews/2026-12-23-air-review.md` exists, with the problems ordered from worst to mildest, at most 12, each with its steps.
