# Duel soak test

Run on 2026-12-23 with `npx tsx e2e/soak-duel.ts` against the production build, headless Chromium, 1600 x 900.

| Check | Measured | Criterion | Result |
|---|---|---|---|
| JS heap after forced GC, duel 20 to duel 150 | 2.32 MB to 2.19 MB | at most +5 MB | PASS |
| Game work per frame, 60 s in real time (3590 frames) | p50 0.20 ms, p95 0.40 ms, p99 0.90 ms | p95 < 16.7 ms | PASS |
| Console errors | 0 | 0 | PASS |

Two bots play (sharp v average); this checks stability, not whether people enjoy it.
