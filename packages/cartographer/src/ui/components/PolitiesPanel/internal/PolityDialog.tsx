import { Modal } from '@fubaritico/react/Modal'

import { useTranslation } from '../../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../../i18n/actions'
import { POLITY_FORM_MESSAGES } from '../../PolityForm'
import { ignoreOverlayClick } from '../utils/ignoreOverlayClick'

import { BoundPolityForm } from './BoundPolityForm'

import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'

/** What the dialogue needs from its caller. */
export interface PolityDialogProps {
  /** The store the polity is created or changed in, and the Pen aimed through. */
  store: CartographerStoreHook
  /**
   * The polity to change — `s07`'s *[Edit properties…]* — or `null` for `[+ New territory]`. Read when the
   * dialogue mounts: the caller mounts one per polity edited.
   */
  editing: YearPolity | null
  /** Whether the dialogue is shown. The caller owns it — the design system's Modal is controlled. */
  isOpen: boolean
  /** Called once the dialogue is done, validated or cancelled. */
  onClose: () => void
  /** Where Wikidata is read from, for the panel under the Wikidata field (CARTO-243). */
  wikidata: WikidataSource
}

/**
 * The polity's dialogue — `[+ New territory]` (`s02`'s *"create a polity from nothing"*, *"validating the
 * form hands me the Pen"*) and *[Edit properties…]* (`s07`'s *"the same form as creation opens, filled
 * with its current values"*, the id kept). Only the dialogue: the form's binding, which reads the store,
 * is `BoundPolityForm`.
 *
 * **A click on the backdrop does not close it**: the design system's own warning — a dialogue holding
 * typed work must not lose it to a stray click. Escape, Cancel and the cross do.
 *
 * **Closed, it holds nothing**: the form lists every polity of the year, and closed it was worked out again at each
 * render of the editor — a panel docked or floated (2026-12-29). The draft goes with it.
 * @param props - the store, the polity edited if any, the open state the caller owns, and Wikidata
 * @param props.store - the store the polity is created or changed in, and the Pen aimed through
 * @param props.editing - the polity to change, or `null` to create one; read when the dialogue mounts
 * @param props.isOpen - whether the dialogue is shown, owned by the caller
 * @param props.onClose - called once the dialogue is done, validated or cancelled
 * @param props.wikidata - where Wikidata is read from, for the panel under the Wikidata field
 * @returns the dialogue
 */
export function PolityDialog({ store, editing, isOpen, onClose, wikidata }: PolityDialogProps) {
  // Context
  const form = useTranslation(POLITY_FORM_MESSAGES)
  const action = useTranslation(ACTION_MESSAGES)

  // Derived
  const title = editing === null ? action('newPolity') : form('editTitle')

  // Render
  return (
    <Modal isOpen={isOpen} onClose={onClose} onOverlayClick={ignoreOverlayClick} aria-label={title}>
      {isOpen ? (
        <BoundPolityForm
          store={store}
          editing={editing}
          title={title}
          onClose={onClose}
          wikidata={wikidata}
        />
      ) : null}
    </Modal>
  )
}
