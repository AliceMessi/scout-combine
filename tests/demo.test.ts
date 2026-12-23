import { describe, expect, it } from 'vitest'
import { createDemo, SHOW_MS, TITLE_MS } from '../src/demo'
import { mulberry32 } from '../src/rng'

const run = (d: ReturnType<typeof createDemo>, ms: number) => {
  const types: string[] = []
  for (let t = 0; t < ms; t += 8) types.push(...d.step(8).events.map(e => e.type))
  return types
}

describe('attract screen demo', () => {
  it('title, duel, title, drill, and round again', () => {
    const d = createDemo(mulberry32(1))
    const seen: string[] = []
    for (let i = 0; i < 6; i++) {
      seen.push(d.show().kind)
      run(d, d.show().kind === 'title' ? TITLE_MS : SHOW_MS)
    }
    expect(seen).toEqual(['title', 'duel', 'title', 'drill', 'title', 'duel'])
  })
  it('every game shown is under way for the whole scene and people see points scored', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const d = createDemo(mulberry32(seed))
      run(d, TITLE_MS)
      const s = d.show()
      if (s.kind !== 'duel') throw new Error(s.kind)
      expect(run(d, SHOW_MS - 100)).toContain('last')
      expect(s.duel.phase).toBe('steal')
      run(d, 100 + TITLE_MS)
      const f = d.show()
      if (f.kind !== 'drill') throw new Error(f.kind)
      expect(run(d, SHOW_MS - 100)).toContain('hit')
      expect(f.run.drill).toBe('flick')
    }
  })
  it('stays on the title for people who asked for less motion', () => {
    const d = createDemo(mulberry32(1), true)
    run(d, 60_000)
    expect(d.show().kind).toBe('title')
  })
})
