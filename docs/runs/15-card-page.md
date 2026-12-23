# Run record, task 15: take-home card page

- Launched by: Junie CLI, headless
- Brief: [`.junie/tasks/15-card-page.md`](../../.junie/tasks/15-card-page.md)
- Junie session: `session-261223-054339-k4s7` (the numbers after `session-` are date and time)

| Model | Calls | Input tokens | Cached input | Output tokens | Cost, US$ |
|---|---|---|---|---|---|
| gemini-3.7-flash | 36 | 247160 | 1918401 | 30763 | 0.249 |
| gpt-4.1-mini-2025-04-14 | 44 | 37609 | 4992 | 946 | 0.017 |
| gpt-5.4-nano | 11 | 5086 | 0 | 503 | 0.002 |
| gpt-4.1-2025-04-14 | 1 | 800 | 0 | 4 | 0.002 |
| gemini-3.5-flash-lite | 1 | 2525 | 0 | 2 | 0.001 |
| **Total** | **93** | | | | **0.27** |

Files in the run's change list: `card.html`, `src/card.ts`, `src/cardLink.ts`, `tests/card.test.ts`, `tests/cardLink.test.ts`, `vite.config.ts`.

## Junie's own report, unedited

> Implemented the take-home scouting card page and URL hash encoder/decoder for Scout Combine.
>
> ### Changes
> - Implemented `src/cardLink.ts` with `encodeCard`, `decodeCard`, and `cardUrl`, validating input limits, version, and tags while recomputing overall score and role without trusting the link.
> - Created `card.html` and `src/card.ts` for a phone-first scouting report page featuring overall score, drill scores with metric lines, tip, accessible UI, and image saving (Web Share API with fallback PNG download from an off-screen canvas).
> - Added `card: 'card.html'` rollup entry to `vite.config.ts`.
> - Added unit tests in `tests/cardLink.test.ts` covering round-tripping, edge cases, error conditions, and malformed inputs, as well as DOM/share tests in `tests/card.test.ts`.
>
> ### Verification
> - Ran `npm test` verifying all 111 tests across 20 test files pass.
> - Verified TypeScript checks with `npm run typecheck` and verified production build with `npm run build`.
