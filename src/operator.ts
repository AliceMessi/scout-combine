/** Operator menu for booth staff: Ctrl+Shift+O opens it, Esc closes it. The game pauses while it is open. */
import { cleanLabel, EVENT_MAX, isPin, SPONSOR_MAX } from './settings'

const CLEAR_LABELS = ['Clear today', 'Sure? Deletes all of today’s runs', 'Press once more to delete']

/** "Clear today" needs three presses in a row; no window.confirm (it would freeze the booth PC's full-screen tab). */
export function createClearFlow() {
  let step = 0
  return {
    label: () => CLEAR_LABELS[step],
    /** Returns true on the press that should delete. */
    press(): boolean {
      step++
      if (step < CLEAR_LABELS.length) return false
      step = 0
      return true
    },
    reset() {
      step = 0
    },
  }
}

/** After this many wrong PINs in a row the menu refuses every PIN for a while. */
const PIN_TRIES = 5
const PIN_PAUSE_MS = 30_000

export interface OperatorDeps {
  pin(): string
  setPin(pin: string): void
  sound(): boolean
  setSound(on: boolean): void
  clearToday(): Promise<number>
  errors(): number
  savedRuns(): number
  /** Event name and sponsor line shown on the board window. */
  names(): { event: string; sponsor: string }
  setNames(n: { event: string; sponsor: string }): void
  /** Extra buttons added by other modules (e.g. Export CSV). */
  extra?: { label: string; run(): Promise<string> | string }[]
}

export interface OperatorMenu {
  isOpen(): boolean
  toggle(): void
}

export function createOperatorMenu(deps: OperatorDeps): OperatorMenu {
  const root = document.createElement('div')
  root.id = 'operator'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-label', 'Operator menu')
  root.hidden = true
  document.body.appendChild(root)
  const clear = createClearFlow()
  let status = ''
  let locked = false
  let misses = 0
  let retryAt = 0

  /** One number field with its button: used to unlock the menu and to set the PIN. */
  const pinForm = (label: string, action: string, onSubmit: (v: string) => void) => {
    const f = document.createElement('form')
    const l = document.createElement('label')
    l.textContent = label
    const i = document.createElement('input')
    i.type = 'password'
    i.inputMode = 'numeric'
    i.autocomplete = 'off'
    i.maxLength = 8
    l.append(i)
    const b = document.createElement('button')
    b.textContent = action
    f.append(l, b)
    f.addEventListener('submit', e => {
      e.preventDefault()
      onSubmit(i.value)
    })
    return f
  }

  /** Two text fields with one button: the names shown on the board window. */
  const namesForm = () => {
    const f = document.createElement('form')
    const current = deps.names()
    const field = (label: string, value: string, max: number) => {
      const l = document.createElement('label')
      l.textContent = label
      const i = document.createElement('input')
      i.type = 'text'
      i.autocomplete = 'off'
      i.maxLength = max
      i.value = value
      l.append(i)
      return { l, i }
    }
    const event = field('Event name', current.event, EVENT_MAX)
    const sponsor = field('Sponsor line', current.sponsor, SPONSOR_MAX)
    const b = document.createElement('button')
    b.textContent = 'Save names'
    f.append(event.l, sponsor.l, b)
    f.addEventListener('submit', e => {
      e.preventDefault()
      clear.reset()
      const n = { event: cleanLabel(event.i.value, EVENT_MAX), sponsor: cleanLabel(sponsor.i.value, SPONSOR_MAX) }
      deps.setNames(n)
      status = n.event || n.sponsor ? 'Names saved' : 'Names cleared'
      render()
      root.querySelector<HTMLElement>('form button')?.focus()
    })
    return f
  }

  const button = (label: string, onClick: () => void) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    b.addEventListener('click', onClick)
    return b
  }

  function render() {
    // Every action redraws the menu: keep the focus on the button just used.
    const focused = [...root.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement)
    root.replaceChildren()
    const h = document.createElement('h2')
    h.textContent = 'Operator menu'
    const s = document.createElement('p')
    s.className = 'status'
    s.setAttribute('aria-live', 'polite')
    s.textContent = status
    if (locked) {
      const form = pinForm('PIN', 'Unlock', v => {
        const wait = Math.ceil((retryAt - Date.now()) / 1000)
        if (wait > 0) status = `Too many tries: wait ${wait} s`
        else {
          locked = v !== deps.pin()
          misses = locked ? misses + 1 : 0
          if (misses >= PIN_TRIES) {
            misses = 0
            retryAt = Date.now() + PIN_PAUSE_MS
          }
          status = !locked ? '' : retryAt > Date.now() ? `Too many tries: wait ${PIN_PAUSE_MS / 1000} s` : 'Wrong PIN'
        }
        render()
        root.querySelector<HTMLElement>(locked ? 'input' : 'button')?.focus()
      })
      root.append(h, form, button('Close (Esc)', () => toggle()), s)
      return
    }
    const info = document.createElement('p')
    info.textContent = `Runs saved this session: ${deps.savedRuns()} · Errors: ${deps.errors()}`
    const buttons: HTMLButtonElement[] = []
    buttons.push(
      button(`Sound: ${deps.sound() ? 'ON' : 'OFF'}`, () => {
        clear.reset()
        deps.setSound(!deps.sound())
        render()
      }),
    )
    buttons.push(
      button(document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen', () => {
        clear.reset()
        const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
        p.catch(() => undefined).finally(render)
      }),
    )
    for (const x of deps.extra ?? []) {
      buttons.push(
        button(x.label, () => {
          clear.reset()
          Promise.resolve()
            .then(() => x.run())
            .then(
              msg => (status = msg),
              err => (status = `Failed: ${err instanceof Error ? err.message : String(err)}`),
            )
            .finally(render)
        }),
      )
    }
    const clearBtn = button(clear.label(), () => {
      if (!clear.press()) {
        render()
        root.querySelector<HTMLButtonElement>('button.danger')?.focus()
        return
      }
      status = 'Deleting…'
      deps
        .clearToday()
        .then(
          n => (status = `Deleted ${n} run${n === 1 ? '' : 's'} of today`),
          err => (status = `Not deleted: ${err instanceof Error ? err.message : String(err)}`),
        )
        .finally(render)
      render()
    })
    clearBtn.className = 'danger'
    buttons.push(clearBtn)
    const pin = pinForm(deps.pin() ? 'New PIN (empty = no PIN)' : 'Staff PIN, 4 to 8 digits', 'Set PIN', v => {
      clear.reset()
      if (v && !isPin(v)) status = 'Not set: use 4 to 8 digits'
      else {
        deps.setPin(v)
        status = v ? 'PIN set: this menu now asks for it' : 'No PIN: anyone can open this menu'
      }
      render()
      const inputs = root.querySelectorAll<HTMLElement>('input')
      inputs[inputs.length - 1]?.focus()
    })
    root.append(h, info, ...buttons, namesForm(), pin, button('Close (Esc)', () => toggle()), s)
    root.querySelectorAll('button')[focused]?.focus()
  }

  function toggle() {
    root.hidden = !root.hidden
    clear.reset()
    status = ''
    locked = deps.pin() !== ''
    if (!root.hidden) {
      render()
      root.querySelector<HTMLElement>(locked ? 'input' : 'button')?.focus()
    }
  }

  window.addEventListener(
    'keydown',
    e => {
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyO') {
        e.preventDefault()
        e.stopImmediatePropagation()
        toggle()
      } else if (!root.hidden) {
        // Keys belong to the menu while it is open: the game never sees them.
        e.stopImmediatePropagation()
        if (e.key === 'Escape') toggle()
        else if (e.key === 'Tab') {
          // Tab goes round inside the menu.
          const all = [...root.querySelectorAll<HTMLElement>('button, input')]
          const at = all.indexOf(document.activeElement as HTMLElement)
          all[(at + (e.shiftKey ? (at < 0 ? 0 : -1) : 1) + all.length) % all.length].focus()
          e.preventDefault()
        }
      }
    },
    { capture: true },
  )

  return { isOpen: () => !root.hidden, toggle }
}
