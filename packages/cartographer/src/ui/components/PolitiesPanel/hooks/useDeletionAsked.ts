import { useEffect, useEffectEvent } from 'react'

import type { CartographerStoreHook } from '../../../../state/store'

/**
 * Hear each request to delete — the panel's trash, the menu at the top (CARTO-795).
 * @param store - the store the requests are counted in
 * @param onAsked - opens the question
 */
export function useDeletionAsked(store: CartographerStoreHook, onAsked: () => void): void {
  // Effects
  const heard = useEffectEvent(onAsked)
  useEffect(
    () =>
      store.subscribe(
        (state) => state.deletionAsked,
        () => {
          heard()
        }
      ),
    [store]
  )
}
