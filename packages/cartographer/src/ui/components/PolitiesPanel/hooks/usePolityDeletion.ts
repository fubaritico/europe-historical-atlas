import { useEffect, useRef, useState } from 'react'

import { describeDrawingTarget } from '../../../../state/drawingTarget'
import { isSeveral } from '../../../../state/polityChoice'
import { useTranslation } from '../../../hooks/useTranslation'
import { POLITIES_PANEL_MESSAGES } from '../i18n'
import { deletionResult, pendingDeletion } from '../utils/polityDeletion'

import { useDeletionAsked } from './useDeletionAsked'
import { useSeveralDeletion } from './useSeveralDeletion'

import type { CartographerStoreHook } from '../../../../state/store'
import type { PendingDeletion, SeveralDeletion } from '../utils/polityDeletion'

/**
 * Deleting the selected polity — or the polities chosen together in the list (CARTO-769, `s26`): ask first (D2), then
 * delete as one undoable step and say what went.
 *
 * **A refusal is said, never silent**, and logged as an error — the panel and the document disagreed: one polity gone
 * between the question and the answer (an undo in between) is reported in the result zone; for a choice of several,
 * the error dialogue says why and what to do (`useSeveralDeletion`, the dev, 2026-12-21).
 * @param store - the store holding the document
 * @param onResult - the status bar's result zone
 * @param onDone - give the focus back to the list, once the dialogue has closed
 * @returns the polity or polities awaiting confirmation, and its two answers
 */
export function usePolityDeletion(
  store: CartographerStoreHook,
  onResult: (message: string) => void,
  onDone: () => void
) {
  // Store actions
  const deletePolity = store((state) => state.deletePolity)

  // Context
  const t = useTranslation(POLITIES_PANEL_MESSAGES)

  // Refs
  const answered = useRef(false)

  // State
  const several = useSeveralDeletion(store, onResult)
  const [pending, setPending] = useState<PendingDeletion | SeveralDeletion | null>(null)

  // Handlers
  const askToDelete = () => {
    const { document, target, choice } = store.getState()
    if (isSeveral(choice)) {
      setPending(several.ask(choice))
      return
    }
    const resolved = describeDrawingTarget(document, target)
    if (resolved === null) console.warn('[Cartographer] delete declined: no polity is selected.')
    setPending(resolved === null ? null : pendingDeletion(document, resolved.id))
  }
  const cancelDeletion = () => {
    answered.current = true
    setPending(null)
  }
  const confirmDeletion = () => {
    if (pending !== null && 'ids' in pending) several.confirm(pending)
    else if (pending !== null) {
      const report = deletePolity(pending.id, {
        kind: 'delete-polity',
        label: t('deleteStep', { name: pending.name }),
      })
      if (report === null) {
        console.error(
          `[Cartographer] "${pending.name}" was no longer in the year; nothing was deleted.`
        )
        onResult(t('deleteGone', { name: pending.name }))
      } else onResult(deletionResult(pending, report, t))
    }
    answered.current = true
    setPending(null)
  }

  // Effects
  useDeletionAsked(store, askToDelete)
  // The focus goes back to the list only once the dialogue has closed. Closing hands it to the trash that
  // opened it — disabled by then, after a deletion, so the focus would fall to the body. The design
  // system's Modal closes in its own effect, and a child's effects run before its parent's: this one comes
  // after, and has the last word.
  useEffect(() => {
    if (pending === null && answered.current) {
      answered.current = false
      onDone()
    }
  }, [pending, onDone])

  // Return
  return { pending, cancelDeletion, confirmDeletion }
}
