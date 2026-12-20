/** The part of a key event this reads and acts on — React's and the DOM's alike. */
export interface ModifiedKeyEvent {
  /** ‹alt› held. */
  readonly altKey: boolean
  /** ‹ctrl› held. */
  readonly ctrlKey: boolean
  /** ‹cmd› held. */
  readonly metaKey: boolean
  /** Keep the event from the listeners above, the window's included. */
  readonly stopPropagation: () => void
}

/**
 * Whether a key is held with a modifier, and so the browser's or the system's (‹alt ←› goes back a page, review
 * A11Y-002): its default is kept, but it is stopped here — the map's camera reads the arrows on the window and would
 * prevent that default (Copilot, PR #8).
 * @param event - the key event
 * @returns whether the key was the browser's, stopped and left to it
 */
export function stopModifiedKey(event: ModifiedKeyEvent): boolean {
  if (!event.altKey && !event.ctrlKey && !event.metaKey) return false
  event.stopPropagation()
  return true
}
