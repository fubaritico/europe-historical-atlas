/**
 * Give the keyboard back to `{Polities}`' list, once a dialogue about a polity has closed — nothing when the panel is
 * folded, where the list cannot take it.
 */
export function focusPolityList(): void {
  document.querySelector<HTMLElement>('.polities__list')?.focus()
}
