import { Card } from '@fubaritico/react/Card'
import { IconButton } from '@fubaritico/react/IconButton'
import { Modal } from '@fubaritico/react/Modal'

import { useTranslation } from '../../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../../i18n/actions'
import { LineStyleFields } from '../../LineStyleFields'

import type { CopiedLineStyle } from '../../../../state/toolSlice'
import type { LineDressing } from '../utils/overrideDressing'

/** What the dialog shows and reports. */
export interface OverrideDialogProps {
  /** What is edited, in words — its title; `null` while the dialog is closed. */
  title: string | null
  /** The dressing in force. */
  dressing: LineDressing
  /** A pattern was chosen, `null` for *Auto*. */
  onHand: (hand: string | null) => void
  /** An ink was chosen, `null` for *automatic*. */
  onColor: (color: string | null) => void
  /** A weight was chosen, `null` for *Auto*. */
  onWeight: (weight: number | null) => void
  /** An opacity was laid, `null` for the rule's (2026-12-08). */
  onOpacity: (opacity: number | null) => void
  /** Where the atlas lays it was chosen (2026-12-08). */
  onCloseUpOnly: (closeUpOnly: boolean | null) => void
  /** The style copied, `null` while none is. */
  copied: CopiedLineStyle | null
  /** Copy was pressed: keep the style in force. */
  onCopy: (style: CopiedLineStyle) => void
  /** Paste was pressed: lay the style copied. */
  onStyle: (style: CopiedLineStyle) => void
  /** The dialog was closed. */
  onClose: () => void
}

/**
 * The edit dialog of `{Overrides}`, opened by a row's pencil (the dev, 2026-12-07: *"au click sur le crayon on peut
 * éditer dans une modal, qui a le même contenu que le panneau style"*): the override's pattern, ink, weight, opacity and reach, the
 * fields of `{Line}` itself. Each choice is applied at once, as in `{Line}`, one undoable step each; the cross closes.
 * @param props - what is edited and the callbacks
 * @param props.title - what is edited, in words — its title; `null` while the dialog is closed
 * @param props.dressing - the dressing in force
 * @param props.onHand - a pattern was chosen, `null` for *Auto*
 * @param props.onColor - an ink was chosen, `null` for *automatic*
 * @param props.onWeight - a weight was chosen, `null` for *Auto*
 * @param props.onOpacity - an opacity was laid, `null` for the rule's
 * @param props.onCloseUpOnly - where the atlas lays it was chosen, `null` at every level
 * @param props.onClose - the dialog was closed
 * @param props.copied - the style copied, `null` while none is
 * @param props.onCopy - copy was pressed: keep the style in force
 * @param props.onStyle - paste was pressed: lay the style copied
 * @returns the dialog
 */
export function OverrideDialog({
  title,
  dressing,
  onHand,
  onColor,
  onWeight,
  onOpacity,
  onCloseUpOnly,
  onClose,
  copied,
  onCopy,
  onStyle,
}: OverrideDialogProps) {
  // Context
  const action = useTranslation(ACTION_MESSAGES)

  // Render
  return (
    <Modal isOpen={title !== null} onClose={onClose} aria-label={title ?? ''}>
      <div className="override-dialog">
        <Card>
          <Card.Header>
            {title}
            <IconButton type="button" icon="XMark" aria-label={action('close')} onClick={onClose} />
          </Card.Header>
          <Card.Body>
            <LineStyleFields
              hand={dressing.hand}
              mixed={dressing.mixed}
              color={dressing.color}
              weight={dressing.weight}
              opacity={dressing.opacity}
              closeUpOnly={dressing.closeUpOnly}
              onHand={onHand}
              onColor={onColor}
              onWeight={onWeight}
              onOpacity={onOpacity}
              onCloseUpOnly={onCloseUpOnly}
              copied={copied}
              onCopy={onCopy}
              onStyle={onStyle}
            />
          </Card.Body>
        </Card>
      </div>
    </Modal>
  )
}
