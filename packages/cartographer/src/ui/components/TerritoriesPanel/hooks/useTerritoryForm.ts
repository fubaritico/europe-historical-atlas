import { useEffect } from 'react'

import type { CartographerStoreHook } from '../../../../state/store'

/**
 * The territory whose form is open, and the two gestures on it — from the store (CARTO-246), so the map's
 * double-click opens it as the list's does. Resolved each render: an undo can take the territory away while
 * its form is open, and then there is nothing to edit — the form is not shown.
 * @param store - the store
 * @returns the territory edited or `null`, and how to open and close its form
 */
export function useTerritoryForm(store: CartographerStoreHook) {
  // Store
  const territoryForm = store((state) => state.territoryForm)
  // Read so an undo or a redo that takes the territory away, or brings it back, re-renders the hook itself.
  store((state) => state.version)

  // Store actions
  const open = store((state) => state.openTerritoryForm)
  const close = store((state) => state.closeTerritoryForm)

  // Derived
  const edited =
    store.getState().document.territories.find((territory) => territory.id === territoryForm) ??
    null

  // Effects
  // A form whose territory no longer resolves is closed, not kept: a redo bringing the territory back must not
  // reopen a form nobody asked for (review ARCH-102).
  useEffect(() => {
    if (territoryForm !== null && edited === null) close()
  }, [territoryForm, edited, close])

  // Return
  return { edited, open, close }
}
