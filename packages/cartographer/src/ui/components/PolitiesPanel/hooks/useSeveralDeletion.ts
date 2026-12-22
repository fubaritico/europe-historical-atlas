import { useTranslation } from '../../../hooks/useTranslation'
import { POLITIES_PANEL_MESSAGES } from '../i18n'
import { pendingSeveral, severalResult } from '../utils/polityDeletion'

import type { CartographerStoreHook } from '../../../../state/store'
import type { SeveralDeletion } from '../utils/polityDeletion'

/** Asking and deleting a choice of several polities. */
export interface SeveralDeletionGestures {
  /**
   * Read what deleting the choice would do — or say, in the error dialogue, why it cannot be deleted.
   * @param choice - the polities chosen together
   * @returns what the confirmation asks about, or `null` when the choice cannot be deleted
   */
  readonly ask: (choice: readonly string[]) => SeveralDeletion | null
  /**
   * Delete the choice as one undoable step, and say what went — or, refused, why in the error dialogue.
   * @param several - the polities the confirmation asked about
   */
  readonly confirm: (several: SeveralDeletion) => void
}

/**
 * Deleting several polities chosen together in `{Polities}` (CARTO-769, `s26`) — `usePolityDeletion`'s half for a
 * choice of several.
 *
 * **A choice that cannot be deleted is said in the error dialogue** (the dev, 2026-12-21: *« petite boîte de dialogue
 * d'erreur avec l'icône erreur, qui dit tu ne peux pas faire ça parce que… »*): one of the polities chosen is no longer
 * in the year — an undo took it out after the choice. The dialogue says why and what to do, the console logs it, and
 * nothing is deleted.
 * @param store - the store holding the document
 * @param onResult - the status bar's result zone
 * @returns the two gestures
 */
export function useSeveralDeletion(
  store: CartographerStoreHook,
  onResult: (message: string | null) => void
): SeveralDeletionGestures {
  // Store actions
  const deletePolities = store((state) => state.deletePolities)
  const chooseTarget = store((state) => state.chooseTarget)
  const raiseError = store((state) => state.raiseError)

  // Context
  const t = useTranslation(POLITIES_PANEL_MESSAGES)

  // Handlers
  const refuse = (ids: readonly string[]) => {
    console.error(
      `[Cartographer] one of the polities chosen is no longer in the year (${ids.join(', ')}); nothing was deleted.`
    )
    raiseError(t('deleteSeveralGone', { count: ids.length }))
  }

  // Return
  return {
    ask: (choice) => {
      const several = pendingSeveral(store.getState().document, choice)
      if (several === null) refuse(choice)
      return several
    },
    confirm: (several) => {
      const reports = deletePolities(several.ids, {
        kind: 'delete-polity',
        label: t('deleteSeveralStep', { count: several.ids.length }),
      })
      if (reports === null) {
        refuse(several.ids)
        return
      }
      chooseTarget(null)
      onResult(severalResult(several, reports, t))
    },
  }
}
