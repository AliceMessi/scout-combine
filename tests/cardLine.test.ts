import { describe, expect, it } from 'vitest'
import { createCardLine } from '../src/cardLine'

describe('createCardLine', () => {
  it('starts empty and shows what the newest writer wrote', () => {
    const card = createCardLine()
    expect(card.text()).toBe('')
    const write = card.begin()
    write('SAVING…')
    expect(card.text()).toBe('SAVING…')
    write('SAVED')
    expect(card.text()).toBe('SAVED')
  })
  it('a slow save of an earlier player does not write on the next card', () => {
    const card = createCardLine()
    const first = card.begin()
    first('SAVING…')
    const second = card.begin()
    second('SAVING…')
    second('BETTER THAN 50% OF TODAY\'S PLAYERS')
    first('NOT SAVED — TELL THE BOOTH STAFF')
    expect(card.text()).toBe('BETTER THAN 50% OF TODAY\'S PLAYERS')
  })
  it('the earlier writer stays silent even if the newer one has not written yet', () => {
    const card = createCardLine()
    const first = card.begin()
    card.begin()
    first('SAVED')
    expect(card.text()).toBe('')
  })
})
