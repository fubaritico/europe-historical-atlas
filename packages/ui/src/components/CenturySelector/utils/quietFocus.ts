/** The attribute a name given the focus quietly wears: the stylesheet draws no ring on it (`interface.css`). */
export const QUIET_FOCUS_ATTRIBUTE = 'data-quiet-focus'

/**
 * Give an element the focus without its ring showing — for a focus handed back after a pointer's click (ATLAS-646):
 * Safari draws the ring on any focus given by the code, even after a click, and the century's name wore a rectangle
 * no keyboard had asked for. **The focus itself is always given**, so a reader of a screen reader keeps their place
 * (WCAG 2.4.3); only the ring is kept quiet, until the element loses the focus or a key is pressed on it — the
 * keyboard then has it, and its ring shows again.
 * @param element - the element to focus
 */
export function quietFocus(element: HTMLElement): void {
  const loud = (): void => {
    element.removeAttribute(QUIET_FOCUS_ATTRIBUTE)
    element.removeEventListener('blur', loud)
    element.removeEventListener('keydown', loud)
  }
  element.setAttribute(QUIET_FOCUS_ATTRIBUTE, 'true')
  element.addEventListener('blur', loud)
  element.addEventListener('keydown', loud)
  element.focus()
}
