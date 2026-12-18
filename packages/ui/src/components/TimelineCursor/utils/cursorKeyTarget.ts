/**
 * What a key does to the cursor: not its key (`ignore`, the key goes on to the map); its key, with no map that way
 * (`stay`, the key stops there all the same); or a map to ask for (`go`).
 */
export type CursorKeyAction =
  | { readonly kind: 'ignore' }
  | { readonly kind: 'stay' }
  | { readonly kind: 'go'; readonly year: number }

/**
 * The map a key takes the cursor to: ‹←› and ‹↓› the map before the one named, ‹→› and ‹↑› the map after, ‹home› the
 * first, ‹end› the last — the keys of a slider (WAI-ARIA's slider pattern, from memory), by map since a year between
 * two maps shows the earlier one (`core/data/mapOfDate`).
 * @param key - the key pressed, `KeyboardEvent.key`
 * @param year - the year of the map named
 * @param mapYears - the years that have a map, in any order
 * @returns what the key does
 */
export function cursorKeyTarget(
  key: string,
  year: number,
  mapYears: readonly number[]
): CursorKeyAction {
  const sorted = [...new Set(mapYears)].sort((a, b) => a - b)
  let target: number | undefined
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      target = sorted.findLast((map) => map < year)
      break
    case 'ArrowRight':
    case 'ArrowUp':
      target = sorted.find((map) => map > year)
      break
    case 'Home':
      target = sorted[0]
      break
    case 'End':
      target = sorted.at(-1)
      break
    default:
      return { kind: 'ignore' }
  }
  return target === undefined || target === year ? { kind: 'stay' } : { kind: 'go', year: target }
}
