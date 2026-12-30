import { Button } from '@fubaritico/react/Button'
import { Card } from '@fubaritico/react/Card'
import { IconButton } from '@fubaritico/react/IconButton'
import { Modal } from '@fubaritico/react/Modal'

import { autofocusOnOpen } from '../../../hooks/autofocusOnOpen'
import { useTranslation } from '../../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../../i18n/actions'
import { TERRITORIES_PANEL_MESSAGES } from '../i18n'
import { questionOf } from '../utils/territoryDeletion'

import type { PendingDeletion, SeveralDeletion } from '../utils/territoryDeletion'

/**
 * The confirmation before a territory is deleted — `s07`'s D2, the dev's call of 2026-10-12: *every deletion is
 * confirmed*, and the question says what goes. Still one undo step afterwards.
 *
 * **`[Cancel]` takes the focus**, so ‹enter› pressed by reflex keeps the territory: the destructive choice is
 * the one that has to be reached for. A click on the backdrop does not delete either — it closes, as Cancel
 * does.
 */

/** What the confirmation needs. */
export interface TerritoryDeleteDialogProps {
  /** The territory, or the territories (`s26`), about to be deleted and what goes with them; `null` keeps it closed. */
  pending: PendingDeletion | SeveralDeletion | null
  /** Delete it. */
  onConfirm: () => void
  /** Keep it. */
  onCancel: () => void
}

/**
 * Render the confirmation.
 * @param props - the territory, and the two answers
 * @param props.pending - the territory about to be deleted and what goes with it; `null` keeps the dialogue closed
 * @param props.onConfirm - deletes the territory, called by `[Delete]`
 * @param props.onCancel - keeps the territory, called by `[Cancel]`, the cross, ‹escape› or the backdrop
 * @returns the dialogue
 */
export function TerritoryDeleteDialog({
  pending,
  onConfirm,
  onCancel,
}: TerritoryDeleteDialogProps) {
  // Context
  const t = useTranslation(TERRITORIES_PANEL_MESSAGES)
  const action = useTranslation(ACTION_MESSAGES)

  // Render
  return (
    <Modal isOpen={pending !== null} onClose={onCancel} aria-label={action('deleteTerritory')}>
      <div className="territory-delete">
        <Card>
          <Card.Header>
            {action('deleteTerritory')}
            <IconButton
              type="button"
              icon="XMark"
              aria-label={action('close')}
              onClick={onCancel}
            />
          </Card.Header>
          <Card.Body>
            <p className="territory-delete__question">
              {pending === null ? '' : questionOf(pending, t)}
            </p>
          </Card.Body>
          <Card.Footer align="end">
            <Button ref={autofocusOnOpen} type="button" variant="secondary" onClick={onCancel}>
              {action('cancel')}
            </Button>
            <Button type="button" onClick={onConfirm}>
              {action('delete')}
            </Button>
          </Card.Footer>
        </Card>
      </div>
    </Modal>
  )
}
