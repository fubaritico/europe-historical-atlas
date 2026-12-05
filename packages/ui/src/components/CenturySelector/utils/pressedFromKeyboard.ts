/**
 * Whether a click came from the keyboard — ‹enter› or ‹space› on a button — and not from a pointer: a browser counts
 * the pointer's presses in the click's `detail`, and gives nought to a click it made itself from a key. **What an
 * assistive technology sends is not known here** (review A11Y-001): its click may read as a pointer's, so nothing
 * that matters to its reader — where the focus goes — may rest on this answer.
 *
 * What the selector reads to decide whether the focus given back to the century's name shows its ring when the list
 * closes (ATLAS-646, `quietFocus`): shown after the keyboard, kept quiet after a pointer.
 * @param event - the click
 * @param event.detail - how many times the pointer pressed, nought for a click made from the keyboard
 * @returns `true` for a click made from the keyboard
 */
export function pressedFromKeyboard(event: { readonly detail: number }): boolean {
  return event.detail === 0
}
