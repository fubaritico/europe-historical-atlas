import { useEffect, useId, useState } from 'react'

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
  /** Whether the list is open. */
  readonly open: boolean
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
   * @param refocus - `true` to give the focus back to the century's name (‹escape›, a choice); `false` when the focus
   *   is going elsewhere (‹tab›, a press outside)
   */
  close: (refocus: boolean) => void
}

/**
 * The century list's opening, its keyboard line and its focus (s15, « the century's name opens the list, the arrows
 * move in it, ‹enter› chooses, ‹escape› closes »): the focus goes to the list when it opens and back to the name when
 * it closes, and a press anywhere outside the selector closes it.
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
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  // Handlers
  const openAt = (at: number): void => {
    setActive(at)
    setOpen(true)
  }
  const close = (refocus: boolean): void => {
    setOpen(false)
    if (refocus) button.current?.focus()
  }

  // Effects
  useEffect(() => {
    if (open) list.current?.focus()
  }, [open, list])
  useEffect(() => {
    if (!open) return
    const onPress = (event: PointerEvent): void => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPress)
    return () => {
      document.removeEventListener('pointerdown', onPress)
    }
  }, [open, root])

  // Return
  return { id, open, active, openAt, moveTo: setActive, close }
}
