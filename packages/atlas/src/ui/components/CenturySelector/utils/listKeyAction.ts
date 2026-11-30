/** What a key pressed in the list does. */
export type ListKeyAction =
  /** The keyboard goes to another line. */
  | { readonly kind: 'move'; readonly to: number }
  /** The line the keyboard is on is chosen. */
  | { readonly kind: 'choose' }
  /** The list closes — the focus back on the century's name or not. */
  | { readonly kind: 'close'; readonly refocus: boolean }

/**
 * The key's gesture in the list (s15: « the arrows move in it, ‹enter› chooses, ‹escape› closes »), laid in columns read
 * row by row (lot B, plates 6 and 23): ‹↑› and ‹↓› go a row up or down, staying put where there is none; ‹←› and ‹→›
 * go to the line before or after, from one row's end to the next row's start; ‹home› and ‹end› to the ends.
 * ‹enter› and ‹space› choose; ‹escape› closes and gives the focus back to the name, ‹tab› closes and lets it go on.
 * @param key - the key, as `KeyboardEvent.key` names it
 * @param active - the line the keyboard is on
 * @param count - how many lines the list has
 * @param columns - how many columns it is laid in
 * @returns its gesture, or `null` for a key the list leaves alone
 */
export function listKeyAction(
  key: string,
  active: number,
  count: number,
  columns: number
): ListKeyAction | null {
  const last = count - 1
  const moves: Readonly<Record<string, number>> = {
    ArrowDown: active + columns > last ? active : active + columns,
    ArrowUp: active - columns < 0 ? active : active - columns,
    ArrowRight: Math.min(last, active + 1),
    ArrowLeft: Math.max(0, active - 1),
    Home: 0,
    End: last,
  }
  const to = moves[key]
  if (to !== undefined) return { kind: 'move', to }
  if (key === 'Enter' || key === ' ') return { kind: 'choose' }
  if (key === 'Escape') return { kind: 'close', refocus: true }
  if (key === 'Tab') return { kind: 'close', refocus: false }
  return null
}
