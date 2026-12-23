// Balance report: 200 headless runs per bot level -> docs/BALANCE.md
import { execFile } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { playHeadless, type BotLevel } from '../src/bot'
import { createLastHit } from '../src/drills/lasthit'
import type { RobotKind } from '../src/drills/robots'
import { mulberry32 } from '../src/rng'
import { lastHitScore } from '../src/scoring'
import { playDuelHeadless } from '../src/duel/bot'

const N = 200
const q = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(p * s.length))]
}
const rows: string[] = []
const roleRows: string[] = []
for (const level of ['casual', 'average', 'sharp'] as BotLevel[]) {
  const runs = Array.from({ length: N }, (_, i) => playHeadless(level, 50000 + i))
  roleRows.push(`| ${level} | ${['Opener', 'Marksman', 'Finisher', 'Flex'].map(r => `${((100 * runs.filter(x => x.role === r).length) / N).toFixed(0)}%`).join(' | ')} |`)
  for (const key of ['reaction', 'flick', 'lastHit', 'overall'] as const) {
    const xs = runs.map(r => r.scores[key])
    rows.push(`| ${level} | ${key} | ${q(xs, 0.1)} | ${q(xs, 0.5)} | ${q(xs, 0.9)} |`)
  }
}
const M = 1000
type Side = BotLevel | 'masher'
type Match = { swap: boolean; winner: number | null; score: [number, number]; ms: number }

// Duels are the slow part: this script starts itself once per pairing, four at a time.
if (process.argv[2] === '--pair') {
  const [a, b] = process.argv.slice(3) as [Side, Side]
  // Swap seats every match, so a seat advantage can't pass for skill.
  const ds: Match[] = Array.from({ length: M }, (_, i) => ({ swap: i % 2 === 1, ...playDuelHeadless(i % 2 ? [b, a] : [a, b], 90000 + i) }))
  process.stdout.write(JSON.stringify(ds))
  process.exit()
}
const PAIRS: [Side, Side][] = [
  ['casual', 'casual'], ['average', 'average'], ['sharp', 'sharp'], ['average', 'casual'], ['sharp', 'average'], ['sharp', 'casual'],
  ['masher', 'casual'], ['masher', 'average'], ['masher', 'sharp'],
]
const played = new Map<string, Match[]>()
const queue = [...PAIRS]
const run = promisify(execFile)
const duelsDone = Promise.all(Array.from({ length: 4 }, async () => {
  for (let p = queue.shift(); p; p = queue.shift()) {
    const { stdout } = await run(process.execPath, [...process.execArgv, process.argv[1], '--pair', ...p], { maxBuffer: 1e8 })
    played.set(p.join(), JSON.parse(stdout))
  }
}))

// Counting hits instead of reading the bar: the player clicks `delay` ms (sd 50) after hit number `count`.
function countingPlayer(seed: number, count: (kind: RobotKind) => number, delay: number) {
  const noise = mulberry32(seed + 99991)
  const d = createLastHit(mulberry32(seed))
  let hits = 0, hp = 100, id = -1, at = Infinity
  for (let t = 0; !d.done(); t += 8) {
    const v = d.view()
    if (v.unitId !== id) [id, hits, hp, at] = [v.unitId, 0, 100, Infinity]
    if (v.hp > 0 && v.hp < hp - 0.01) {
      hp = v.hp
      if (++hits === count(v.kind)) at = t + delay + 50 * Math.sqrt(-2 * Math.log(noise() + 1e-9)) * Math.cos(2 * Math.PI * noise())
    }
    const press = t >= at
    if (press) at = Infinity
    d.step(8, press ? [{ x: 0, y: 0, source: 'key' }] : [])
  }
  return lastHitScore(d.metrics().lastHits, d.metrics().units)
}
const best = (counts: ((k: RobotKind) => number)[]) => Math.max(...counts.flatMap(c => [0, 100, 200, 300].map(delay => q(Array.from({ length: N }, (_, i) => countingPlayer(i + 1, c, delay)), 0.5))))
const sameCount = best([1, 2, 3, 4, 5, 6].map(n => () => n))
const perRobot = best([k => ({ scout: 1, standard: 3, heavy: 6 })[k]])
await duelsDone
const pct = (n: number) => `${((100 * n) / M).toFixed(1)}%`
// A level duel is a win for nobody.
const wins = (ds: Match[]) => ds.filter(d => d.winner !== null && (d.winner === 0) !== d.swap).length
const duelRows = PAIRS.slice(0, 6).map(([a, b]) => {
  const ds = played.get(`${a},${b}`)!
  const pts = (d: Match) => d.score[0] + d.score[1]
  return `| ${a} v ${b} | ${a === b ? '—' : pct(wins(ds))} | ${pct(ds.filter(d => d.winner === 0).length)} | ${q(ds.map(pts), 0.5)} | ${q(ds.map(d => Math.abs(d.score[0] - d.score[1])), 0.5)} | ${(q(ds.map(d => d.ms), 0.5) / 1000).toFixed(0)} s | ${(q(ds.map(d => d.ms), 0.9) / 1000).toFixed(0)} s |`
})
// Hitting the key ten times a second without looking must not pay.
const mash = PAIRS.slice(6).map(p => `${p[1]} ${pct(wins(played.get(p.join())!))}`)
const md = `# Balance check

${N} headless runs per bot level (\`npx tsx scripts/balance.ts\`), same drill and scoring code as the game, 8 ms steps.
The bots model three kinds of player (see \`src/bot.ts\`): reaction time mean/sd 330/60, 260/40, 200/25 ms; Flick throughput 3.0, 4.5, 6.0 bit/s with 15%, 8%, 3% misses; Last Hit reads the ally rhythm from the health bar and times its shot with an error sd of 150, 70, 30 ms.

What we want: the three levels clearly separated, and scores spread over most of the 0-100 range so a booth leaderboard means something.

| Bot | Drill | p10 | median | p90 |
|---|---|---|---|---|
${rows.join('\n')}

Counting instead of reading: clicking after the same number of hits on every robot has a median of ${sameCount} in Last Hit at best (1 to 6 hits, four delays). Before the three kinds of robot it was 100. A player who recognises each robot and knows its own count and delay reaches ${perRobot}: that is learning the game, and it is meant to pay.

## Roles

The role compares each drill with its typical score. Aim: no role above 45% at any level.

| Bot | Opener | Marksman | Finisher | Flex |
|---|---|---|---|---|
${roleRows.join('\n')}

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
