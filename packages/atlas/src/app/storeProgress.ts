import { progressPercent } from '../ui/progressOverlay'

import type { ProgressPort } from '../ui/progressOverlay'
import type { AtlasStore } from '@europe-historical-atlas/ui/state/atlasStore'

/**
 * The progress of a map made after the first, written into the atlas's store — where the interface's loading bar reads
 * it (`@europe-historical-atlas/ui/components/LoadingBar`, the dev, 2026-11-28: « une barre comme celle de l'écran de chargement … en React »).
 * The fraction becomes a whole percentage here, once, so the store can tell a report that changes nothing.
 * @param store - the atlas's store
 * @returns the port the map's drawing reports to
 */
export function storeProgress(store: AtlasStore): ProgressPort {
  return {
    begin: (label) => {
      store.getState().loadingBegan(label)
    },
    report: (fraction, label) => {
      store.getState().loadingReported(progressPercent(fraction), label)
    },
    end: () => {
      store.getState().loadingEnded()
    },
  }
}
