# Scout Combine

A booth mini game for esports events. **Two fans, one keyboard, one key each:** they duel for about a minute, the winner stays on, and the crowd follows the score live on a second monitor. No internet after the first visit, no accounts, no tutorial.

A fan who comes **alone** plays three drills in about two minutes, each measuring a real competitive-gaming skill, and gets a **scouting card** like the reports coaches write about pros. Its **QR code** opens the result on their phone. The second monitor shows today's leaderboard.

Built for the Cloud9 x JetBrains "Sky's The Limit" hackathon, category 3 (Event Mini Game), with WebStorm, JetBrains Air and Junie.

**Demo video (2:39):** https://youtu.be/U29IVTTECA8

**Play it:** https://scout-combine-hoken-tech.pages.dev (game) and https://scout-combine-hoken-tech.pages.dev/board.html (leaderboard, open it in a second window). Runs are saved only in your own browser. After the first visit both pages also work offline.

![Two players, one shot each: Steal the last hit](docs/media/duel-steal.png)

## The duel

From the attract screen, player BLUE presses **A** and player GOLD presses **L**. A match takes about a minute:

1. **Quick Draw**, 5 rounds: press when it turns green. The first one scores; pressing early gives the point away. A ruler shows both reaction times and the gap.
2. **Steal**, 30 seconds: one robot, two guns, one shot each per robot. A shot takes 350 ms to land and only counts below the line, so you time it against the robot and against your rival.
3. **Sudden death** only if the score is level (at most five rounds). Then the winner stays on and the board counts the streak.

On a touchscreen each player taps their own half. Duels are not saved and don't touch the leaderboard. Bots play the rules check: equal bots win 47-53% from each seat, a better bot wins at least 94%, a player who only mashes the key never wins ([`docs/BALANCE.md`](docs/BALANCE.md)).

| Quick Draw | Steal | Board during a duel | Card on the phone |
|---|---|---|---|
| ![](docs/media/duel-quickdraw.png) | ![](docs/media/duel-steal.png) | ![](docs/media/duel-board.png) | ![](docs/media/card-phone.png) |

The QR code holds the result itself, after the `#` of the link: nothing is uploaded or stored on a server. The booth PC works offline; the phone needs its own connection to open the page. Anyone can edit such a link, so it is a souvenir, not proof of a score.

## Alone: the run

| Step | What happens | Time |
|---|---|---|
| Attract screen | The title and bots playing real games (a duel, then Flick) take turns in front of a stand of scouts who follow the action, so people walking past see the game. Two panels show how to start alone or in two. | — |
| Tag | Three arcade letters: type them, or use the mouse or the arrow keys. No free text, no personal data. | ~5 s |
| **Reaction** | Click when the panel turns into a green diamond. Early clicks are counted as false starts. Score: median reaction time. | 30 s |
| **Flick** | Click targets that jump across the screen and shrink. Score: Fitts throughput (bit/s) times accuracy. | 35 s |
| **Last Hit** | Allied drones chip a robot's health in a steady rhythm. You get one shot per robot; it lands 350 ms after the click and kills only below the line, so clicking fast scores nothing. Three kinds of robot lose their health in big, medium or small steps, so firing after a fixed count fails too: read the bar, or learn each robot. Score: share of units you finished. | 35 s |
| After each drill | Your score counts up and gets its grade: Rookie, Solid, Pro or Elite. | 2 s |
| Scouting card | Overall score, role (Opener, Marksman, Finisher or Flex, from the drill where you are furthest above its typical score), radar, the raw number behind each score, a tip for the weakest drill, and how you rank among today's players. | 40 s or a click |

![Scouting card](docs/media/card.png)

## Solo rules

Each drill shows its one rule for four seconds, with a moving example of the right move, before it starts; a click skips the wait. The action key (Space or Enter) also works in Reaction and Last Hit. If nobody plays for 8 seconds the screen counts down, then resets for the next visitor.

| Attract | Reaction, scored | Flick | Last Hit |
|---|---|---|---|
| ![](docs/media/attract.png) | ![](docs/media/score.png) | ![](docs/media/flick.png) | ![](docs/media/lasthit.png) |

## Running it at a booth

```bash
npm ci
npm run build
npx vite preview --port 5180     # or any static server for dist/
```

1. **Game window:** open `http://localhost:5180/` on the player's monitor and press **F11**.
2. **Board window:** open `http://localhost:5180/board.html` in a second window, drag it to the second monitor and press **F11**. It updates live while people play. The table keeps each tag's best run, in eight rows large enough to read from a few steps away, and screen readers get the same table as text.
3. **Offline:** after this first visit a service worker has cached everything. Both pages keep working with the network unplugged, even after a reload.
4. **Operator menu:** **Ctrl+Shift+O** on the game window (players never see it). Sound on/off, fullscreen, **Export CSV** of every run, **Clear today** (three presses in a row, so it can't happen by accident), runs saved and an error count. **Event name** and **sponsor line** appear on the board as soon as you save them. Set a **staff PIN** there before the event, so visitors who know the shortcut can't open it or set a PIN of their own (it is stored in that browser: a deterrent, not a security lock). Forgotten PIN: run `localStorage.removeItem('scout-combine:settings')` in the browser console and reload; the saved runs stay. The game pauses while the menu is open.

Runs are stored in the browser's IndexedDB on that PC. A day is the PC's local calendar date: within a minute of midnight the board switches to the new, empty day, and older runs stay stored for the CSV export. If storage fails, the run still plays, the card says "NOT SAVED — TELL THE BOOTH STAFF", the board says "LEADERBOARD UNAVAILABLE — STORAGE ERROR" instead of looking empty, and the operator menu counts the errors.

![Leaderboard on the second monitor](docs/media/board.png)

## For judges

| What the brief asks | Where to see it |
|---|---|
| Matches under 3 minutes, replayable | About 1 minute per duel, 2 minutes per solo run. Scores are 0–100 per drill and comparable across runs: [`docs/BALANCE.md`](docs/BALANCE.md) shows 200 bot runs per skill level, clearly separated (overall medians 25 / 52 / 76). |
| Mouse, arrows or one button; no tutorial | Mouse only; arrows for the tag; Space/Enter as the action key. One rule card per drill. |
| A real gamer skill | Reaction time, flick aim (Fitts throughput, the standard aiming measure) and last-hit timing from lane-based games. |
| Complete loop: start, play, score screen | Attract → tag → three drills → scouting card → attract. End-to-end test: [`e2e/run.spec.ts`](e2e/run.spec.ts). |
| Resets cleanly, responsive under sustained use | Soak test: 2,000 runs back to back, then 10 minutes in real time. Heap 2.4 to 4.1 MB, DOM constant, 0.9 ms of work per frame at p95, 0 console errors: [`docs/SOAK.md`](docs/SOAK.md). Duels, 150 in a row: [`docs/SOAK-DUEL.md`](docs/SOAK-DUEL.md). |
| Local live leaderboard on a separate monitor, offline | `board.html` over IndexedDB + BroadcastChannel, no server. Tests: [`e2e/board.spec.ts`](e2e/board.spec.ts), [`e2e/offline.spec.ts`](e2e/offline.spec.ts). |
| JetBrains tools actually used | WebStorm project (`.idea/` run configurations), JetBrains Air running Junie for the new board and the booth settings (`.air/`), Junie CLI for the first board, the CSV export, the duel view and the card page (`.junie/`). Every task and what we changed: [`AI_SHOWCASE.md`](AI_SHOWCASE.md). How we worked: [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md). |

## Tools

- **WebStorm 2026.3** is the project IDE: open the folder and run `dev`, `test`, `e2e`, `soak` or `balance` from the shared run configurations in `.idea/runConfigurations`.
- **Junie CLI** (headless, `junie --task`) built four whole features from written briefs: the live board, the CSV export, the duel view on the board and the take-home card page. The briefs are in `.junie/tasks/`, the project rules Junie follows are in `.junie/guidelines.md`.
- **JetBrains Air** (CLI, `air agents run junie`) launched Junie for the board you see now: one row per tag, large rows, event and sponsor names, text for screen readers. Air also ran an independent review of the new code with a different model ([`docs/reviews/`](docs/reviews/2026-12-23-air-review.md)). The briefs are in `.air/tasks/`.
- **Claude Code** was used too, for the spec, the plan, most of the game code, the bots, the tests and the reviews. `AI_SHOWCASE.md` says which tool did what.

## Development

```bash
npm test            # 248 unit tests (Vitest): drills, duel, scoring, run flow, store, board state, card link...
npm run e2e         # 22 Playwright tests on the production build (run, duel, QR code to phone, board, offline, CSV export, storage failure)
npm run balance     # bots at three skill levels, writes docs/BALANCE.md
npm run soak        # 2,000-run soak test against a running preview on port 5180, writes docs/SOAK.md
```

URL parameters for testing: `?autoplay=casual|average|sharp` (a bot plays real runs), `?duel=sharp,average` (two bots duel) and `?speed=n` (game clock n times faster). Bot runs are saved like real ones, tagged `BOT` (or `&tag=KAT`): don't use autoplay on the booth PC during an event, or clear the day afterwards.

Stack: TypeScript, Vite, Canvas 2D, Web Audio. **No image, sound or font files**: every shape is drawn and every sound synthesised in code. Drills are pure state machines with an injected random generator, so tests and bots run them faster than real time.

## Limits

- One booth PC: runs live in that browser's storage. Use Export CSV to keep them.
- Flick needs aiming with a mouse or a finger, so a keyboard-only player scores 0 there. The rule card says so.
- A PC without a graphics card can't draw every glow at 60 frames a second. The game notices within about three seconds and switches to light drawing (no glows, still beams): 17-19 ms per frame on average at 1920 x 1080, measured with software drawing only.
- Original names and art only: no team, league or game trademarks inside the game.

## Licence

MIT, see [`LICENSE`](LICENSE). © 2026 Hoken Tech S.R.L.
