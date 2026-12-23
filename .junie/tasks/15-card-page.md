# Junie task 15: the take-home card page

Read first: `.junie/guidelines.md`, `docs/specs/2026-12-23-duel-and-card-link-design.md` ("Take-home card"), `src/run.ts` (`RunResult`), `src/scoring.ts`, `src/cardText.ts`, `src/tag.ts`, `src/drills/flick.ts` (metrics type).

## What to build

A fan scans the QR code on the scouting card and sees the card on their phone. All the data is in the link after `#`.

## Interfaces (exact)

```ts
// src/cardLink.ts  (pure: no DOM)
export const CARD_BASE = 'https://scout-combine-hoken-tech.pages.dev/card.html'
/** '1.TAG.reaction.flick.lastHit.medianMs|x.falseStarts.throughputX10.hits.misses.lastHits.units', all integers */
export function encodeCard(r: RunResult): string
/** Accepts the text with or without a leading '#'. null for anything malformed or out of range. */
export function decodeCard(hash: string): RunResult | null
export function cardUrl(r: RunResult): string // CARD_BASE + '#' + encodeCard(r)
```

`decodeCard` recomputes `overall` with `overallScore` and `role` with `roleOf`; it never trusts them from the link. Metrics that are not in the link are filled with 0. Limits: tag passes `isAllowedTag`; scores 0-100; median 100-9999 or `x`; every count 0-999; exactly 12 parts, version `1`, digits only.

`card.html` + `src/card.ts`: a phone-first page (360 px wide, portrait), same colours as the game (`C` in `src/render/theme.ts`):
- heading SCOUTING REPORT, tag, role, overall score, three bars with score and the `metricLines` text, and the `tipFor` line;
- a "Save image" button that draws a 1080x1350 PNG on an off-screen canvas and shares it with `navigator.share({ files })` when `navigator.canShare` accepts it, otherwise downloads `scout-combine-TAG.png`; a cancelled share is not an error;
- a line: "A souvenir from the booth. The result is in this link and isn't stored anywhere.";
- a bad or missing link shows "This card link is incomplete. Scan the code at the booth again." and no card;
- text goes in with `textContent` only, never `innerHTML`. Real headings, a real button, visible focus, contrast at least 4.5:1. React to `hashchange`.

Add `card: 'card.html'` to the build inputs in `vite.config.ts`.

## Tests first (watch each fail before writing the code)

`tests/cardLink.test.ts`: round trip of a full result; no valid reaction (`x`); overall and role recomputed; the URL is under 120 characters; null for: empty text, wrong version, 11 or 13 parts, a blocked tag, score 101, a negative or decimal number, letters in a number, `<script>`.

## Don't touch

`src/main.ts`, `src/live.ts`, `src/duel/*`, `src/board.ts`, `src/render/screens.ts`, `package.json`.

## Done when

`npm run typecheck`, the whole `npm test` and `npm run build` are green. Do not commit; the maintainer reviews and commits. If something is unclear, stop and write the question instead of guessing.
