/**
 * Say on the cursor's line whether the pointer drags it (`data-dragging`): it glides to a new map, but follows the
 * pointer at once while dragged — the stylesheet drops its transition then (`ui/styles/interface.css`).
 * @param line - the cursor's line; nothing is done before it is mounted
 * @param dragging - whether the pointer drags it
 */
export function markDragging(line: HTMLElement | null, dragging: boolean): void {
  if (line === null) return
  if (dragging) line.dataset.dragging = ''
  else delete line.dataset.dragging
}
