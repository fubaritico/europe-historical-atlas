/**
 * Give the keyboard back to `{Territories}`' list, once a dialogue about a territory has closed — nothing when the panel is
 * folded, where the list cannot take it.
 */
export function focusTerritoryList(): void {
  document.querySelector<HTMLElement>('.territories__list')?.focus()
}
