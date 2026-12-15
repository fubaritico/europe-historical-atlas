/**
 * Put the focus on an element as it mounts — in a window already open, where `autofocusOnOpen` is read no more: the
 * failure takes the place of the step line, which held the focus and goes with it (review A11Y-001, 2026-12-15).
 * @param node - the element, or `null` on unmount
 */
export function focusOnMount(node: HTMLElement | null): void {
  node?.focus()
}
