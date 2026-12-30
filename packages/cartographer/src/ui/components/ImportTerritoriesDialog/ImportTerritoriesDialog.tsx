import { Modal } from '@fubaritico/react/Modal'
import { useSyncExternalStore } from 'react'

import { useTranslation } from '../../hooks/useTranslation'
import { importRows, importedTerritories, ofYear } from '../../utils/territoryImport'

import { IMPORT_TERRITORIES_MESSAGES } from './i18n'
import { ImportTerritoriesForm } from './internal/ImportTerritoriesForm'
import { importChosen } from './utils/importAnswer'

import type { CartographerStoreHook } from '../../../state/store'
import type { DialogueOpener } from '../../utils/dialogueOpener'

/**
 * « Importer des territoires… » (CARTO-736, the dev, 2026-12-15 and 16): the records of the CMS, each vassal under its
 * suzerain at the map's year (the CMS's links, `core/content/territorySuzerains`), a box each; those ticked enter the
 * map's registry with their name, rank, Wikidata id and tie to the CMS, each under its suzerain — the chains are
 * reproduced —, one step of the history, and nothing drawn. A record the map has already is ticked and greyed.
 *
 * **The form mounts only while the dialogue is open**, so each opening starts from the map as it is, every record it
 * does not hold yet ticked (the dev, 2026-12-17); the author unticks what the map does not take. Only the records
 * present at the map's year are listed (`core/content/territoriesOfYear`).
 */

/** What the dialogue needs. */
export interface ImportTerritoriesDialogProps {
  /** Whether it is open — Territoires › Importer des territoires… opens it. */
  picker: DialogueOpener
  /** The store: the CMS's records and their suzerains, the map, the paste of territories. */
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
export function ImportTerritoriesDialog({ picker, store, say }: ImportTerritoriesDialogProps) {
  // Store
  const records = store((state) => state.cmsTerritories)
  const suzerains = store((state) => state.territorySuzerains)
  const present = store((state) => state.cmsTerritoriesOfYear)
  store((state) => state.version)

  // Store actions
  const pasteTerritories = store((state) => state.pasteTerritories)

  // Context
  const t = useTranslation(IMPORT_TERRITORIES_MESSAGES)

  // State
  const open = useSyncExternalStore(picker.subscribe, picker.isOpen)

  // Derived
  const { territories, year } = store.getState().document
  const rows = open ? importRows(ofYear(records, present), suzerains, territories) : []

  // Handlers
  const handleImport = (ticked: ReadonlySet<number>): void => {
    picker.close()
    const sentence = importChosen(
      importedTerritories(ticked, rows, territories),
      pasteTerritories,
      t
    )
    if (sentence !== '') say(sentence)
  }

  // Render
  return (
    <Modal isOpen={open} onClose={picker.close} aria-label={t('title')}>
      <div className="short-dialogue short-dialogue--wide">
        {open ? (
          <ImportTerritoriesForm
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
