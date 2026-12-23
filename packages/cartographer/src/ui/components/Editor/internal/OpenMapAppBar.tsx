import { useState } from 'react'

import { createDialogueOpener } from '../../../utils/dialogueOpener'
import { ImportPolitiesDialog } from '../../ImportPolitiesDialog'

import { AppBarPanel } from './AppBarPanel'

import type { AppBarPanelProps } from './AppBarPanel'

/**
 * The top bar of the map open, and the dialogue its *Entités politiques* › « Importer des pays… » opens (CARTO-736): the import
 * lives with the map open, so its opener is this bar's, one for its life; on the sign-in and the start screens the
 * entry is greyed (`importWithoutMap`).
 * @param props - the bar's props but the import's gesture, which is this bar's own
 * @returns the bar and the dialogue
 */
export function OpenMapAppBar(props: Omit<AppBarPanelProps, 'onImportPolities'>) {
  // State
  const [importPicker] = useState(createDialogueOpener)

  // Render
  return (
    <>
      <AppBarPanel {...props} onImportPolities={importPicker.open} />
      <ImportPolitiesDialog picker={importPicker} store={props.store} say={props.onResult} />
    </>
  )
}
