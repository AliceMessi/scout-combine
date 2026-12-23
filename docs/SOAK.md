# Soak test

Run on 2026-12-23 with `npx tsx e2e/soak.ts` against the production build (`vite preview`).

**Machine:** Intel(R) Core(TM) i5-10500 CPU @ 3.10GHz, 12 threads, 64 GB RAM, win32 10.0.22631.
**Browser:** Playwright Chromium 156.0.8078.4, headless, viewport 1600 x 900. Drawing runs on the graphics card, as on a booth PC.
**Build:** commit b78d95f. The only later change to the game is the wording of one label in Last Hit. The PC was also doing other work during the test.

## Part 1: 2000 runs back to back

`?autoplay=average&speed=200`: a bot plays complete runs (tag, three drills, card, back to attract) at 200x game speed. Every run is saved to IndexedDB. Took 20.6 minutes.

| Check | After 100 runs | After 2000 runs | Criterion | Result |
|---|---|---|---|---|
| JS heap after forced GC | 2.36 MB | 4.14 MB | at most +5 MB | PASS |
| DOM elements | 17 | 17 | equal | PASS |

## Part 2: 10 minutes in real time

`?autoplay=average` at normal speed: 4 runs saved.

| Per frame | Frames | p50 | p95 | p99 | max | Criterion | Result |
|---|---|---|---|---|---|---|---|
| Game work (update + draw) | 35977 | 0.50 ms | 0.90 ms | 1.10 ms | 12.80 ms | p95 < 16.7 ms | PASS |
| Gap between frames | 35976 | 16.70 ms | 16.80 ms | 16.90 ms | 66.70 ms | (for reference) | |

## Console errors

None in either part: **PASS**.
