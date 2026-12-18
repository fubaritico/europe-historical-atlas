/** Where a box stands on the screen, horizontally — the part of a `DOMRect` a pointer is read against. */
export interface HorizontalBox {
  /** Its left edge, in CSS pixels from the viewport's. */
  readonly left: number
  /** Its width, in CSS pixels. */
  readonly width: number
}

/**
 * Where a pointer stands along a box.
 * @param clientX - the pointer, in CSS pixels from the viewport's left edge
 * @param box - the box
 * @returns from its left edge (`0`) to its right (`1`), held inside them; `null` for a box of no width — one not laid
 *   out, where no place can be read (the caller says so, never a made-up place)
 */
export function pointerFraction(clientX: number, box: HorizontalBox): number | null {
  if (!(box.width > 0)) return null
  return Math.min(1, Math.max(0, (clientX - box.left) / box.width))
}
