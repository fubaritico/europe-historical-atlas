import { availableMoves } from '@europe-historical-atlas/core/editor/stacking'

import { describeDrawingTarget } from '../../../../state/drawingTarget'
import { useCmsChannel } from '../../../hooks/useCmsChannel'

import type { CartographerStoreHook } from '../../../../state/store'
import type { TerritoriesMenuState } from '../editorMenusProps'

/**
 * What the territories' menu reads of the store (CARTO-795): how the territory selected can move, how many are chosen together,
 * and whether the CMS can be reached.
 * @param store - the store
 * @returns the state
 */
export function useTerritoriesMenuState(store: CartographerStoreHook): TerritoriesMenuState {
  // Store
  const target = store((state) => state.target)
  const chosen = store((state) => state.choice.length)
  // The document is mutated in place: the version is what changes when the stacking does.
  store((state) => state.version)

  // Context
  const cms = useCmsChannel()

  // Derived
  const { document } = store.getState()
  // The target may name a territory an undo has taken away
  const held = describeDrawingTarget(document, target)

  // Return
  return {
    moves: held === null ? null : availableMoves(document, held.id),
    chosen,
    canSync: cms.mode === 'offline',
  }
}
