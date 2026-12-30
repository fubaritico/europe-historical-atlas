import { describeDrawingTarget } from '../../../../state/drawingTarget'

import type { CartographerStoreHook } from '../../../../state/store'
import type { TerritoryListProps } from '../../TerritoryList'

/**
 * What `{Territories}`' list chooses, as it takes it: the target and a plain click aiming at a row (`s02`), and the choice
 * of several (CARTO-769, `s26`) — the territories chosen together, a click with ‹ctrl›, ‹cmd› or ‹shift›, the filter
 * narrowing the choice. The store's, read here so the panel hands them on in one.
 * @param store - the store the target and the choice live in
 * @returns the list's five props of the choice
 */
export function useTerritoryChoice(
  store: CartographerStoreHook
): Pick<TerritoryListProps, 'targetId' | 'onChoose' | 'choice' | 'onChooseWith' | 'onNarrow'> {
  // Store
  const target = store((state) => state.target)
  const choice = store((state) => state.choice)

  // Store actions
  const onChoose = store((state) => state.chooseTarget)
  const onChooseWith = store((state) => state.chooseWith)
  const onNarrow = store((state) => state.narrowChoice)

  // Derived
  // The target may name a territory the document no longer holds: only one it holds is marked.
  const targetId = describeDrawingTarget(store.getState().document, target)?.id ?? null

  // Return
  return { targetId, onChoose, choice, onChooseWith, onNarrow }
}
