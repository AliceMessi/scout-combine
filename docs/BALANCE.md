# Balance check

200 headless runs per bot level (`npx tsx scripts/balance.ts`), same drill and scoring code as the game, 8 ms steps.
The bots model three kinds of player (see `src/bot.ts`): reaction time mean/sd 330/60, 260/40, 200/25 ms; Flick throughput 3.0, 4.5, 6.0 bit/s with 15%, 8%, 3% misses; Last Hit reads the ally rhythm from the health bar and times its shot with an error sd of 150, 70, 30 ms.

What we want: the three levels clearly separated, and scores spread over most of the 0-100 range so a booth leaderboard means something.

| Bot | Drill | p10 | median | p90 |
|---|---|---|---|---|
| casual | reaction | 5 | 19 | 29 |
| casual | flick | 6 | 9 | 12 |
| casual | lastHit | 33 | 47 | 60 |
| casual | overall | 18 | 25 | 31 |
| average | reaction | 38 | 48 | 55 |
| average | flick | 40 | 43 | 47 |
| average | lastHit | 53 | 64 | 75 |
| average | overall | 47 | 52 | 56 |
| sharp | reaction | 67 | 73 | 77 |
| sharp | flick | 77 | 81 | 85 |
| sharp | lastHit | 67 | 75 | 88 |
| sharp | overall | 73 | 76 | 81 |

Counting instead of reading: clicking after the same number of hits on every robot has a median of 36 in Last Hit at best (1 to 6 hits, four delays). Before the three kinds of robot it was 100. A player who recognises each robot and knows its own count and delay reaches 94: that is learning the game, and it is meant to pay.

## Roles

The role compares each drill with its typical score. Aim: no role above 45% at any level.

| Bot | Opener | Marksman | Finisher | Flex |
|---|---|---|---|---|
| casual | 29% | 23% | 29% | 21% |
| average | 28% | 22% | 32% | 19% |
| sharp | 23% | 31% | 10% | 37% |

## Duel

1000 headless matches per pairing, the same bots at one seat each, seats swapped every match. Criteria written before the run (design of 23/12/2026): equal bots win 45-55% from each seat; the better bot wins more than 65%; median match under 75 s.

| Pairing | First bot wins | Blue seat wins | Median points in play | Median margin | Median length | p90 length |
|---|---|---|---|---|---|---|
| casual v casual | — | 49.7% | 13 | 3 | 56 s | 61 s |
| average v average | — | 50.8% | 15 | 3 | 56 s | 61 s |
| sharp v sharp | — | 53.0% | 16 | 3 | 56 s | 60 s |
| average v casual | 97.8% | 50.4% | 14 | 7 | 56 s | 58 s |
| sharp v average | 94.7% | 50.5% | 16 | 6 | 56 s | 58 s |
| sharp v casual | 99.9% | 49.9% | 15 | 10 | 56 s | 58 s |

A player who mashes the key ten times a second and never looks wins this share of duels against each bot: casual 0.0%, average 0.0%, sharp 0.0%. In the solo Last Hit drill the same mashing scores 0, because every robot takes one shot only.

These are bots, not people: they show the rules are fair and reward skill, not that the duel is fun.

Generated 2026-12-23.
