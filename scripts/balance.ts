// Balance report: 200 headless runs per bot level -> docs/BALANCE.md
import { writeFileSync } from 'node:fs'
import { playHeadless, type BotLevel } from '../src/bot'
import { playDuelHeadless } from '../src/duel/bot'

const N = 200
const q = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(p * s.length))]
}
const rows: string[] = []
for (const level of ['casual', 'average', 'sharp'] as BotLevel[]) {
  const runs = Array.from({ length: N }, (_, i) => playHeadless(level, 50000 + i))
  for (const key of ['reaction', 'flick', 'lastHit', 'overall'] as const) {
    const xs = runs.map(r => r.scores[key])
    rows.push(`| ${level} | ${key} | ${q(xs, 0.1)} | ${q(xs, 0.5)} | ${q(xs, 0.9)} |`)
  }
}
const M = 400
const duelRows: string[] = []
for (const [a, b] of [['casual', 'casual'], ['average', 'average'], ['sharp', 'sharp'], ['average', 'casual'], ['sharp', 'average'], ['sharp', 'casual']] as [BotLevel, BotLevel][]) {
  // Swap seats every match, so a seat advantage can't pass for skill.
  const ds = Array.from({ length: M }, (_, i) => ({ swap: i % 2 === 1, ...playDuelHeadless(i % 2 ? [b, a] : [a, b], 90000 + i) }))
  const pct = (n: number) => `${((100 * n) / M).toFixed(1)}%`
  const firstWins = ds.filter(d => (d.winner === 0) !== d.swap).length
  const blueWins = ds.filter(d => d.winner === 0).length
  const pts = (d: (typeof ds)[number]) => d.score[0] + d.score[1]
  duelRows.push(`| ${a} v ${b} | ${a === b ? '—' : pct(firstWins)} | ${pct(blueWins)} | ${q(ds.map(pts), 0.5)} | ${q(ds.map(d => Math.abs(d.score[0] - d.score[1])), 0.5)} | ${(q(ds.map(d => d.ms), 0.5) / 1000).toFixed(0)} s | ${(q(ds.map(d => d.ms), 0.9) / 1000).toFixed(0)} s |`)
}
// Hitting the key ten times a second without looking must not pay.
const mash = (['casual', 'average', 'sharp'] as BotLevel[]).map(l => {
  const n = Array.from({ length: M }, (_, i) => playDuelHeadless(i % 2 ? ['masher', l] : [l, 'masher'], 70000 + i).winner === (i % 2 ? 0 : 1)).filter(Boolean).length
  return `${l} ${((100 * n) / M).toFixed(1)}%`
})
const md = `# Balance check

${N} headless runs per bot level (\`npx tsx scripts/balance.ts\`), same drill and scoring code as the game, 8 ms steps.
The bots model three kinds of player (see \`src/bot.ts\`): reaction time mean/sd 330/60, 260/40, 200/25 ms; Flick throughput 3.0, 4.5, 6.0 bit/s with 15%, 8%, 3% misses; Last Hit reads the ally rhythm from the health bar and times its shot with an error sd of 150, 70, 30 ms.

What we want: the three levels clearly separated, and scores spread over most of the 0-100 range so a booth leaderboard means something.

| Bot | Drill | p10 | median | p90 |
|---|---|---|---|---|
${rows.join('\n')}

## Duel

${M} headless matches per pairing, the same bots at one seat each, seats swapped every match. Criteria written before the run (design of 23/12/2026): equal bots win 45-55% from each seat; the better bot wins more than 65%; median match under 75 s.

| Pairing | First bot wins | Blue seat wins | Median points in play | Median margin | Median length | p90 length |
|---|---|---|---|---|---|---|
${duelRows.join('\n')}

A player who mashes the key ten times a second and never looks wins this share of duels against each bot: ${mash.join(', ')}. In the solo Last Hit drill the same mashing scores 0, because every robot takes one shot only.

These are bots, not people: they show the rules are fair and reward skill, not that the duel is fun.

Generated ${new Date().toISOString().slice(0, 10)}.
`
writeFileSync('docs/BALANCE.md', md)
console.log(md)
