import { describeDrawingTarget } from '../../../../state/drawingTarget'
import { isSeveral } from '../../../../state/polityChoice'

import { PolitiesActions } from './PolitiesActions'

import type { CartographerStoreHook } from '../../../../state/store'

/**
 * The panel's foot: the action bar, whose `[+]` asks for the new-polity dialogue and whose trash asks to delete — the
 * dialogues are `PolityDialogs`'. The trash deletes the polity aimed at (D3), and is disabled when none resolves — an undo
 * that takes the target away disables it too.
 * @param props - the store
 * @param props.store - the store holding the document
 * @returns the bar
 */
export function PolitiesFoot({ store }: { store: CartographerStoreHook }) {
  // Store
  const target = store((state) => state.target)
  const choice = store((state) => state.choice)
  // Read so an undo that removes or restores the target re-renders the bar. Today the panel's own
  // re-render carries the foot along too, so no test can tell this line is missing; it is what keeps the
  // foot right on its own, the day it is memoised.
  store((state) => state.version)

  // Store actions
  const openNewPolity = store((state) => state.openNewPolity)
  const askDeletion = store((state) => state.askDeletion)

  // Derived
  // A choice of several in the list (`s26`) is deletable too: whether it still is, the question checks.
  const canDelete =
    isSeveral(choice) || describeDrawingTarget(store.getState().document, target) !== null

  // Render
  return <PolitiesActions onNew={openNewPolity} onDelete={askDeletion} canDelete={canDelete} />
}
