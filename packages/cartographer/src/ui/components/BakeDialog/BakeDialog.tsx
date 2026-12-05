import { Button } from '@fubaritico/react/Button'
import { Card } from '@fubaritico/react/Card'
import { Modal } from '@fubaritico/react/Modal'
import { useState, useSyncExternalStore } from 'react'

import { useTranslation } from '../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../i18n/actions'

import { BAKE_DIALOG_MESSAGES } from './i18n'
import { BakeFailure } from './internal/BakeFailure'
import { BakeSteps } from './internal/BakeSteps'

import type { BakeWindow } from '../../../persistence/bakeWindow'
import type { SyntheticEvent } from 'react'

/**
 * The window « Générer la texture » runs in (CARTO-648, the dev, 2026-12-05): over a veil, the steps of the generation,
 * the one under way marked, and nothing else can be done — the page behind is inert while it is open (`Modal`, a native
 * `<dialog>`). « Annuler » stops the generation and closes it; it closes by itself once the generation is done. A
 * failure keeps it open on the step and the computation's own words, until « Annuler ».
 *
 * **‹escape› and the backdrop do nothing** (my proposal, agreed by the dev the same evening): a key pressed by mistake
 * must not stop forty seconds of computation. Should the browser close the dialogue anyway — Chrome lets a second
 * ‹escape› through a cancelled one — it is opened again while the generation runs.
 */

/** What the dialogue needs. */
export interface BakeDialogProps {
  /** The board the generation moves along, and « Annuler » stops. */
  generation: BakeWindow
}

/**
 * Keep the browser from closing the dialogue on ‹escape›.
 * @param event - the dialogue's `cancel`
 */
function keepOpen(event: SyntheticEvent<HTMLDialogElement>): void {
  event.preventDefault()
}

/** The backdrop answers nothing: a click beside the window must not stop the generation. */
function ignore(): void {
  // Nothing: the window closes by « Annuler » or by itself.
}

/**
 * Render the window, open while a generation runs or has failed.
 * @param props - the board
 * @param props.generation - the board: it holds the step under way and takes « Annuler »
 * @returns the dialogue
 */
export function BakeDialog({ generation }: BakeDialogProps) {
  // Context
  const t = useTranslation(BAKE_DIALOG_MESSAGES)
  const action = useTranslation(ACTION_MESSAGES)

  // State
  const state = useSyncExternalStore(generation.subscribe, generation.current)
  // Raised when the browser closed the dialogue on its own: a new key mounts it, opened again.
  const [reopened, setReopened] = useState(0)

  // Derived
  const title = t('title', { year: state?.year ?? '' })

  // Handlers
  const cancel = (): void => {
    generation.cancel()
  }
  const closedByTheBrowser = (): void => {
    if (generation.current() !== null) setReopened((count) => count + 1)
  }

  // Render
  return (
    <Modal
      key={reopened}
      isOpen={state !== null}
      onClose={closedByTheBrowser}
      onOverlayClick={ignore}
      onCancel={keepOpen}
      aria-label={title}
    >
      <div className="short-dialogue">
        <Card>
          <Card.Header>{title}</Card.Header>
          <Card.Body>
            {state?.phase === 'failed' ? (
              <BakeFailure step={state.step} reason={state.reason} />
            ) : (
              <BakeSteps step={state?.step ?? null} />
            )}
          </Card.Body>
          <Card.Footer align="end">
            <Button type="button" variant="secondary" onClick={cancel}>
              {/* After a failure nothing runs any more: the button only closes (review A11Y-002). */}
              {action(state?.phase === 'failed' ? 'close' : 'cancel')}
            </Button>
          </Card.Footer>
        </Card>
      </div>
    </Modal>
  )
}
