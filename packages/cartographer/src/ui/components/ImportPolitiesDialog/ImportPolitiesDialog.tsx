import { Modal } from '@fubaritico/react/Modal'
import { useSyncExternalStore } from 'react'

import { useTranslation } from '../../hooks/useTranslation'
import { importRows, importedPolities, ofYear } from '../../utils/territoryImport'

import { IMPORT_POLITIES_MESSAGES } from './i18n'
import { ImportPolitiesForm } from './internal/ImportPolitiesForm'
import { importChosen } from './utils/importAnswer'

import type { CartographerStoreHook } from '../../../state/store'
import type { DialogueOpener } from '../../utils/dialogueOpener'

/**
 * « Importer des territoires… » (CARTO-736, the dev, 2026-12-15 and 16): the territories of the CMS, each vassal under its
 * suzerain at the map's year (the CMS's links, `core/content/territorySuzerains`), a box each; those ticked enter the
 * map's registry with their name, rank, Wikidata id and tie to the CMS, each under its suzerain — the chains are
 * reproduced —, one step of the history, and nothing drawn. A territory the map has already is ticked and greyed.
 *
 * **The form mounts only while the dialogue is open**, so each opening starts from the map as it is, every territory it
 * does not hold yet ticked (the dev, 2026-12-17); the author unticks what the map does not take. Only the territories
 * present at the map's year are listed (`core/content/territoriesOfYear`).
 */

/** What the dialogue needs. */
export interface ImportPolitiesDialogProps {
  /** Whether it is open — Territoires › Importer des territoires… opens it. */
  picker: DialogueOpener
  /** The store: the CMS's territories and their suzerains, the map, the paste of polities. */
  store: CartographerStoreHook
  /** Say a sentence in the status bar's result zone. */
  say: (message: string) => void
}

/**
 * Render the dialogue, open while the opener is.
 * @param props - the opener, the store and the status bar
 * @param props.picker - says whether the dialogue is open and closes it
 * @param props.store - the store
 * @param props.say - the status bar's result zone
 * @returns the dialogue
 */
export function ImportPolitiesDialog({ picker, store, say }: ImportPolitiesDialogProps) {
  // Store
  const territories = store((state) => state.territories)
  const suzerains = store((state) => state.territorySuzerains)
  const present = store((state) => state.yearTerritories)
  store((state) => state.version)

  // Store actions
  const pastePolities = store((state) => state.pastePolities)

  // Context
  const t = useTranslation(IMPORT_POLITIES_MESSAGES)

  // State
  const open = useSyncExternalStore(picker.subscribe, picker.isOpen)

  // Derived
  const { polities, year } = store.getState().document
  const rows = open ? importRows(ofYear(territories, present), suzerains, polities) : []

  // Handlers
  const handleImport = (ticked: ReadonlySet<number>): void => {
    picker.close()
    const sentence = importChosen(importedPolities(ticked, rows, polities), pastePolities, t)
    if (sentence !== '') say(sentence)
  }

  // Render
  return (
    <Modal isOpen={open} onClose={picker.close} aria-label={t('title')}>
      <div className="short-dialogue short-dialogue--wide">
        {open ? (
          <ImportPolitiesForm
            rows={rows}
            year={year}
            chained={suzerains.size > 0}
            onImport={handleImport}
            close={picker.close}
          />
        ) : null}
      </div>
    </Modal>
  )
}
