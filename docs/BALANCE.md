# Balance check

200 headless runs per bot level (`npx tsx scripts/balance.ts`), same drill and scoring code as the game, 8 ms steps.
The bots model three kinds of player (see `src/bot.ts`): reaction time mean/sd 330/60, 260/40, 200/25 ms; Flick throughput 3.0, 4.5, 6.0 bit/s with 15%, 8%, 3% misses; Last Hit reads the ally rhythm from the health bar and times its shot with an error sd of 150, 70, 30 ms.

What we want: the three levels clearly separated, and scores spread over most of the 0-100 range so a booth leaderboard means something.

| Bot | Drill | p10 | median | p90 |
|---|---|---|---|---|
| casual | reaction | 5 | 19 | 29 |
| casual | flick | 6 | 9 | 12 |
| casual | lastHit | 23 | 38 | 57 |
| casual | overall | 15 | 22 | 29 |
| average | reaction | 38 | 48 | 55 |
| average | flick | 40 | 43 | 47 |
| average | lastHit | 50 | 64 | 80 |
| average | overall | 45 | 51 | 57 |
| sharp | reaction | 67 | 73 | 77 |
| sharp | flick | 77 | 81 | 85 |
| sharp | lastHit | 67 | 80 | 93 |
| sharp | overall | 73 | 78 | 82 |

## Duel

400 headless matches per pairing, the same bots at one seat each, seats swapped every match. Criteria written before the run (design of 23/12/2026): equal bots win 45-55% from each seat; the better bot wins more than 65%; median match under 75 s.

| Pairing | First bot wins | Blue seat wins | Median points in play | Median margin | Median length | p90 length |
|---|---|---|---|---|---|---|
| casual v casual | — | 48.5% | 13 | 2 | 56 s | 60 s |
| average v average | — | 52.5% | 15 | 2 | 56 s | 62 s |
| sharp v sharp | — | 50.8% | 16 | 3 | 56 s | 59 s |
| average v casual | 98.0% | 50.0% | 14 | 7 | 56 s | 58 s |
| sharp v average | 98.3% | 50.3% | 16 | 7 | 56 s | 58 s |
| sharp v casual | 100.0% | 50.0% | 16 | 11 | 56 s | 58 s |

A player who mashes the key ten times a second and never looks wins this share of duels against each bot: casual 0.0%, average 0.0%, sharp 0.0%. In the solo Last Hit drill the same mashing scores 0, because every robot takes one shot only.

These are bots, not people: they show the rules are fair and reward skill, not that the duel is fun.

Generated 2026-12-23.
