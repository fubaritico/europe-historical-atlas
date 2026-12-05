import { useEffect, useId, useState } from 'react'

import { quietFocus } from '../utils/quietFocus'

import type { RefObject } from 'react'

/** The elements the list moves the focus between — the component's own, handed to the hook. */
export interface CenturyListElements {
  /** The selector's element: a press outside it closes the list. */
  readonly root: RefObject<HTMLDivElement | null>
  /** The century's name, which opens the list and takes the focus back when it closes. */
  readonly button: RefObject<HTMLButtonElement | null>
  /** The list, which takes the focus when it opens. */
  readonly list: RefObject<HTMLUListElement | null>
}

/** The list's state and its gestures. */
export interface CenturyListState {
  /** The list's id, which the century's name points to while it is open. */
  readonly id: string
  /** Whether the list is open — not while it closes. */
  readonly open: boolean
  /** Whether the list is on screen: open, or on its way out (the dev, 2026-11-30: « le chemin inverse »). */
  readonly shown: boolean
  /** The line the keyboard is on, by its index in the list. */
  readonly active: number
  /**
   * Open the list, the keyboard on a line.
   * @param at - the line's index — the century shown
   */
  openAt: (at: number) => void
  /**
   * Put the keyboard on another line.
   * @param at - its index, already kept inside the list by the caller
   */
  moveTo: (at: number) => void
  /**
   * Close the list.
   * @param focus - where the focus goes ({@link FocusBack})
   */
  close: (focus: FocusBack) => void
  /** Its way out is over: it leaves the page. Called at the end of its closing animation. */
  settled: () => void
}

/**
 * Where the focus goes when the list closes: `ring`, back to the century's name with its ring (‹escape›, a choice made
 * from the keyboard); `quiet`, back to the name without its ring (a pointer's click, ATLAS-646 — `utils/quietFocus`);
 * `none`, left alone because it is going elsewhere (‹tab›, a press outside).
 */
export type FocusBack = 'ring' | 'quiet' | 'none'

/** Where the list stands: closed, open, or on its way out. */
type ListPhase = 'closed' | 'open' | 'closing'

/**
 * Only an open list goes out: a close asked of a list already closed or closing changes nothing.
 * @param now - where the list stands
 * @returns where it stands after a close
 */
const goOut = (now: ListPhase): ListPhase => (now === 'open' ? 'closing' : now)

/**
 * The century list's opening, its keyboard line and its focus (s15, « the century's name opens the list, the arrows
 * move in it, ‹enter› chooses, ‹escape› closes »): the focus goes to the list when it opens and back to the name when
 * it closes, and a press anywhere outside the selector closes it. **A closed list goes the way it came** (ATLAS-609):
 * it stays on screen, out of reach, until its closing animation ends (`settled`).
 * The effects depend on the refs, never on the object that carries them — a new one each render, which re-ran the focus
 * at every render and pulled it off an arrow clicked while the list was open (review A11Y-002).
 * @param elements - the selector's, the name's and the list's elements
 * @param elements.root - the selector's element
 * @param elements.button - the century's name
 * @param elements.list - the list
 * @returns the list's state and its gestures
 */
export function useCenturyList({ root, button, list }: CenturyListElements): CenturyListState {
  // Ids
  const id = useId()

  // State
  const [phase, setPhase] = useState<ListPhase>('closed')
  const [active, setActive] = useState(0)

  // Derived
  const open = phase === 'open'

  // Handlers
  const openAt = (at: number): void => {
    setActive(at)
    setPhase('open')
  }
  const close = (focus: FocusBack): void => {
    setPhase(goOut)
    const name = button.current
    // No name to focus: the selector is leaving the page with its list.
    if (focus === 'none' || name === null) return
    if (focus === 'quiet') quietFocus(name)
    else name.focus()
  }
  const settled = (): void => {
    setPhase((now) => (now === 'closing' ? 'closed' : now))
  }

  // Effects
  useEffect(() => {
    if (open) list.current?.focus()
  }, [open, list])
  useEffect(() => {
    if (!open) return
    const onPress = (event: PointerEvent): void => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return
      setPhase(goOut)
    }
    document.addEventListener('pointerdown', onPress)
    return () => {
      document.removeEventListener('pointerdown', onPress)
    }
  }, [open, root])

  // Return
  return { id, open, shown: phase !== 'closed', active, openAt, moveTo: setActive, close, settled }
}
