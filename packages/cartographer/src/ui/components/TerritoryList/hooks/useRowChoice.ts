import { useEffect } from 'react'

import type { ChoiceKeys } from '../../../../state/territoryChoice'

/**
 * The choice of several in `{Territories}`' list (CARTO-769, `s26`): a plain click aims at one row as before, a click with
 * ‹ctrl›, ‹cmd› or ‹shift› hands the rows shown on, for a range never to reach a row the filter hides; and when the rows
 * shown change while several are chosen, the choice keeps only those still shown.
 * @param shown - the rows shown, in their order
 * @param several - whether several territories are chosen together (`isSeveral`)
 * @param on - what a click does alone, with keys, and what narrowing the choice does
 * @param on.onChoose - a row chosen alone
 * @param on.onChooseWith - a row clicked with keys, given the keys and the rows shown
 * @param on.onNarrow - the rows shown, for the choice to keep only those
 * @returns the click on a row: its territory and the keys it was made with
 */
export function useRowChoice(
  shown: readonly { readonly id: string }[],
  several: boolean,
  on: {
    readonly onChoose: (id: string) => void
    readonly onChooseWith: (id: string, keys: ChoiceKeys, order: readonly string[]) => void
    readonly onNarrow: (shown: readonly string[]) => void
  }
): (id: string, keys: ChoiceKeys) => void {
  // Derived
  const shownIds = shown.map((row) => row.id)
  // The rows as one string: an array rebuilt at each render would run the effect at each render.
  const shownKey = shownIds.join('\n')
  const { onNarrow } = on

  // Effects
  // A territory the filter comes to hide leaves a choice of several: an action never touches a row not shown.
  useEffect(() => {
    if (several) onNarrow(shownKey === '' ? [] : shownKey.split('\n'))
  }, [shownKey, several, onNarrow])

  // Return
  return (id, keys) => {
    if (keys === 'only') on.onChoose(id)
    else on.onChooseWith(id, keys, shownIds)
  }
}
