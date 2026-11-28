import { sameTerritory } from '@europe-historical-atlas/core/data/territoryMatch'

import { keyIds } from '../../../../state/holderMatch'

/**
 * The holders ticked that a box of the advanced filters stands for in the map open (`s20`), each read as that box: a
 * holder ticked on another map and listed in none of this one's boxes would hide cities with nothing on screen to untick —
 * so it filters nothing; a territory is its box here by the verdict's rule, whichever of its ids the key carries.
 * @param ticked - the holders ticked, as the store keeps them
 * @param keys - every key a box of the dialogue stands for (`holderChoices`)
 * @returns the boxes ticked, by their keys
 */
export function tickedHolders(
  ticked: ReadonlySet<string>,
  keys: ReadonlySet<string>
): ReadonlySet<string> {
  const boxes = new Set<string>()
  for (const key of ticked) {
    const box = keys.has(key) ? key : sameBox(key, keys)
    if (box !== undefined) boxes.add(box)
  }
  return boxes
}

/**
 * The box of the map open that a territory ticked elsewhere is — the same territory by the verdict's rule (CARTO-591):
 * a key kept by the Wikidata id alone, before, or ticked on a map that knew another of its ids, ticks it here.
 * @param key - the key ticked
 * @param keys - the keys the boxes stand for
 * @returns the first box that is it, or `undefined`
 */
function sameBox(key: string, keys: ReadonlySet<string>): string | undefined {
  const ids = keyIds(key)
  if (ids === null) return undefined
  for (const box of keys) {
    const boxIds = keyIds(box)
    if (boxIds !== null && sameTerritory(ids, boxIds)) return box
  }
  return undefined
}
