/**
 * The median of a list of numbers without sorting it whole (2026-12-15): the names of a map are laid at the median
 * height of the ground under them (`scene/political/names/nameGeometry`), some hundred thousand samples a map, and a sort
 * of them all was 168 ms of a change of year — 53 ms once typed. A selection finds the one value in linear time.
 */

/**
 * The upper median: the value a sort in ascending order would put at index `⌊length / 2⌋` — the middle one of an odd
 * count, the higher of the two middle ones of an even count. **The values are reordered in place.**
 * @param values - the numbers, none `NaN` (a `NaN` compares false either way and its place would be arbitrary)
 * @returns the upper median; `NaN` for no value
 */
export function upperMedian(values: Float64Array): number {
  const wanted = values.length >> 1
  // Indices the loops keep in range (`noUncheckedIndexedAccess`): the `NaN` never stands in for anything.
  const at = (index: number): number => values[index] ?? Number.NaN
  let low = 0
  let high = values.length - 1
  // Hoare's selection: partition around the middle value, then keep only the side that holds the wanted index.
  while (low < high) {
    const pivot = at((low + high) >> 1)
    let i = low
    let j = high
    while (i <= j) {
      while (at(i) < pivot) i++
      while (at(j) > pivot) j--
      if (i <= j) {
        const swap = at(i)
        values[i] = at(j)
        values[j] = swap
        i++
        j--
      }
    }
    if (wanted <= j) high = j
    else if (wanted >= i) low = i
    else break
  }
  return at(wanted)
}
