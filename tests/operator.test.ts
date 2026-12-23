import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createClearFlow, createOperatorMenu, type OperatorDeps } from '../src/operator'
import { EVENT_MAX, SPONSOR_MAX } from '../src/settings'

describe('clear-today flow', () => {
  it('needs three presses: ask, confirm, delete', () => {
    const f = createClearFlow()
    expect(f.label()).toBe('Clear today')
    expect(f.press()).toBe(false)
    expect(f.label()).toBe('Sure? Deletes all of today’s runs')
    expect(f.press()).toBe(false)
    expect(f.label()).toBe('Press once more to delete')
    expect(f.press()).toBe(true)
    expect(f.label()).toBe('Clear today')
  })
  it('reset goes back to the start (menu closed or another button pressed)', () => {
    const f = createClearFlow()
    f.press()
    f.press()
    f.reset()
    expect(f.label()).toBe('Clear today')
    expect(f.press()).toBe(false)
  })
})

/** Just enough DOM for the operator menu: tests run in node. */
class FakeEl {
  children: FakeEl[] = []
  attrs: Record<string, string> = {}
  listeners: Record<string, ((e: unknown) => void)[]> = {}
  hidden = false
  className = ''
  id = ''
  type = ''
  inputMode = ''
  autocomplete = ''
  maxLength = -1
  value = ''
  own = ''
  constructor(public tagName: string) {}
  get textContent(): string {
    return this.own + this.children.map(c => c.textContent).join('')
  }
  set textContent(v: string) {
    this.own = v
    this.children = []
  }
  append(...n: FakeEl[]) {
    this.children.push(...n)
  }
  appendChild(n: FakeEl) {
    this.children.push(n)
  }
  replaceChildren(...n: FakeEl[]) {
    this.children = n
  }
  setAttribute(k: string, v: string) {
    this.attrs[k] = v
  }
  addEventListener(t: string, fn: (e: unknown) => void) {
    ;(this.listeners[t] ??= []).push(fn)
  }
  focus() {
    fakeDocument.activeElement = this
  }
  fire(t: string) {
    const e = { preventDefault: vi.fn() }
    for (const fn of this.listeners[t] ?? []) fn(e)
    return e
  }
  private matches(sel: string) {
    return sel.split(',').some(part => {
      const [tag, cls] = part.trim().split('.')
      return this.tagName === tag.toUpperCase() && (!cls || this.className.split(' ').includes(cls))
    })
  }
  querySelectorAll(sel: string): FakeEl[] {
    return this.children.flatMap(c => [...(c.matches(sel) ? [c] : []), ...c.querySelectorAll(sel)])
  }
  querySelector(sel: string): FakeEl | null {
    return this.querySelectorAll(sel)[0] ?? null
  }
}

const fakeDocument = {
  activeElement: null as FakeEl | null,
  fullscreenElement: null,
  body: new FakeEl('BODY'),
  createElement: (t: string) => new FakeEl(t.toUpperCase()),
}
let keyHandlers: ((e: unknown) => void)[] = []

function setup(over: Partial<OperatorDeps> = {}) {
  fakeDocument.body = new FakeEl('BODY')
  fakeDocument.activeElement = null
  keyHandlers = []
  vi.stubGlobal('document', fakeDocument)
  vi.stubGlobal('window', { addEventListener: (_t: string, fn: (e: unknown) => void) => keyHandlers.push(fn) })
  let names = { event: 'Summer Cup', sponsor: 'Thanks to Acme' }
  let pin = ''
  const setNames = vi.fn((n: { event: string; sponsor: string }) => {
    names = n
  })
  const deps: OperatorDeps = {
    pin: () => pin,
    setPin: p => {
      pin = p
    },
    sound: () => true,
    setSound: () => undefined,
    clearToday: () => Promise.resolve(0),
    errors: () => 0,
    savedRuns: () => 0,
    names: () => names,
    setNames,
    ...over,
  }
  const menu = createOperatorMenu(deps)
  const root = fakeDocument.body.children[0]
  menu.toggle()
  const nameForm = () => root.querySelectorAll('form')[0]
  const inputs = () => nameForm().querySelectorAll('input')
  const status = () => root.querySelector('p.status')!.textContent
  return { menu, root, deps, setNames, nameForm, inputs, status }
}

describe('operator menu: booth names form', () => {
  beforeEach(() => vi.unstubAllGlobals())
  afterEach(() => vi.unstubAllGlobals())

  it('has one form with two labelled text fields, filled with the current names, and one button', () => {
    const { nameForm, inputs } = setup()
    const form = nameForm()
    expect(form.querySelectorAll('label').map(l => l.textContent)).toEqual(['Event name', 'Sponsor line'])
    expect(inputs().length).toBe(2)
    expect(inputs().map(i => i.value)).toEqual(['Summer Cup', 'Thanks to Acme'])
    expect(inputs().map(i => i.maxLength)).toEqual([EVENT_MAX, SPONSOR_MAX])
    expect(form.querySelectorAll('button').map(b => b.textContent)).toEqual(['Save names'])
  })

  it('the fields are plain text, not password fields', () => {
    const { inputs } = setup()
    for (const i of inputs()) expect(i.type === 'password').toBe(false)
  })

  it('comes before the PIN form, and Close (Esc) stays the last button', () => {
    const { root } = setup()
    const forms = root.querySelectorAll('form')
    expect(forms.length).toBe(2)
    expect(forms[0].querySelectorAll('button')[0].textContent).toBe('Save names')
    expect(forms[1].querySelectorAll('button')[0].textContent).toBe('Set PIN')
    const buttons = root.querySelectorAll('button').map(b => b.textContent)
    expect(buttons[buttons.length - 1]).toBe('Close (Esc)')
  })

  it('saving passes the cleaned names to setNames and says Names saved', () => {
    const { nameForm, inputs, setNames, status } = setup()
    inputs()[0].value = '  Spring \n Open  '
    inputs()[1].value = 'Sponsor   line'
    const e = nameForm().fire('submit')
    expect(e.preventDefault).toHaveBeenCalled()
    expect(setNames).toHaveBeenCalledWith({ event: 'Spring Open', sponsor: 'Sponsor line' })
    expect(status()).toBe('Names saved')
  })

  it('the form shows the saved names again after saving', () => {
    const { nameForm, inputs } = setup()
    inputs()[0].value = '  Spring Open  '
    nameForm().fire('submit')
    expect(inputs().map(i => i.value)).toEqual(['Spring Open', 'Thanks to Acme'])
  })

  it('saving two empty fields says Names cleared', () => {
    const { nameForm, inputs, setNames, status } = setup()
    inputs()[0].value = ''
    inputs()[1].value = '   '
    nameForm().fire('submit')
    expect(setNames).toHaveBeenCalledWith({ event: '', sponsor: '' })
    expect(status()).toBe('Names cleared')
  })

  it('saving only one empty name still says Names saved', () => {
    const { nameForm, inputs, status } = setup()
    inputs()[0].value = ''
    nameForm().fire('submit')
    expect(status()).toBe('Names saved')
  })

  it('the PIN lock hides the form like the other controls', () => {
    const { root, menu } = setup({ pin: () => '4821' })
    menu.toggle()
    menu.toggle()
    expect(root.querySelectorAll('form').length).toBe(1)
    expect(root.querySelectorAll('label').map(l => l.textContent)).toEqual(['PIN'])
    expect(root.querySelectorAll('button').map(b => b.textContent)).not.toContain('Save names')
  })

  it('typing in the fields never reaches the game', () => {
    setup()
    for (const key of ['a', ' ', 'Enter', 'Backspace']) {
      const e = {
        key,
        code: key === ' ' ? 'Space' : key === 'Enter' ? 'Enter' : `Key${key.toUpperCase()}`,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        metaKey: false,
        preventDefault: vi.fn(),
        stopImmediatePropagation: vi.fn(),
      }
      for (const h of keyHandlers) h(e)
      expect(e.stopImmediatePropagation).toHaveBeenCalled()
      expect(e.preventDefault).not.toHaveBeenCalled()
    }
  })
})
