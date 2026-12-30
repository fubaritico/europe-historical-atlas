import { alignedTerritory } from '@europe-historical-atlas/core/data/cmsAlignment'

import type { CartographerStore } from '../../../../state/store'
import type { TiedTerritory } from '@europe-historical-atlas/core/data/cmsAlignment'

/**
 * Align rows of [Check this year] on the CMS (CARTO-568), as one undoable step: each territory takes its record's French
 * name, number and the dates it gives (`alignedTerritory`).
 * @param state - the store's state, read at the click
 * @param rows - the rows to align
 * @param label - the history's name of the gesture, from the territories aligned
 * @returns whether the document took them — `false` for a territory gone or a change refused, and nothing changed
 */
export function alignRows(
  state: CartographerStore,
  rows: readonly TiedTerritory[],
  label: (count: number, name: string) => string
): boolean {
  const territories = rows.flatMap((row) => {
    const territory = state.document.territories.find(({ id }) => id === row.id)
    return territory === undefined ? [] : [alignedTerritory(territory, row.cms)]
  })
  const [first] = territories
  if (first === undefined || territories.length !== rows.length) return false
  return state.editTerritories(territories, {
    kind: 'align-on-cms',
    label: label(territories.length, first.name),
  })
}
