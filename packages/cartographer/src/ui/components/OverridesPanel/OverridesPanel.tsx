import { useState } from 'react'

import { useLineDress } from '../../hooks/useLineDress'
import { useTranslation } from '../../hooks/useTranslation'
import { BORDER_MESSAGES } from '../../i18n/border'
import { Panel } from '../Panel'

import { useOverrideGestures } from './hooks/useOverrideGestures'
import { OVERRIDES_PANEL_MESSAGES } from './i18n'
import { OverrideDialog } from './internal/OverrideDialog'
import { OverridesList } from './internal/OverridesList'
import { lineDressing } from './utils/overrideDressing'
import { overrideRows } from './utils/overrideRows'

import type { EditedLine } from './utils/overrideDressing'
import type { OverrideRow } from './utils/overrideRows'
import type { CartographerStoreHook } from '../../../state/store'

/**
 * `{Overrides}` — every stretch and pair the author dressed (`s13`: *see everything I have overridden*, *clear one
 * override*), laid out as the dev drew it on 2026-12-07: a colour square that picks the ink, the line's name with its
 * tooltip, a pencil that edits its style in a dialog — `{Line}`'s fields — and a bin that deletes it. Every change is
 * one undoable step; nothing is ever cleared by itself — `s13`'s second guarantee.
 */

/** Nothing being edited. */
const NO_LINE: EditedLine = { segments: [], pair: null, between: '', label: '' }

/**
 * What a row dresses, for the dialog and the colour square.
 * @param row - the row
 * @param title - the override by its place, *"Surcharge 1"*
 * @returns its stretch or its pair, named
 */
function lineOf(row: OverrideRow, title: string): EditedLine {
  // Named by its place in the history too: a stretch on a suzerain's extent runs along twenty territories.
  return { segments: row.segments, pair: row.pair, between: title, label: title }
}

/**
 * `{Overrides}`, bound to the store.
 * @param props - the store
 * @param props.store - the store
 * @returns the panel
 */
export function OverridesPanel({ store }: { store: CartographerStoreHook }) {
  // Store
  store((state) => state.version)
  const copied = store((state) => state.copiedLineStyle)

  // Store actions
  const copyLineStyle = store((state) => state.copyLineStyle)

  // Context
  const t = useTranslation(OVERRIDES_PANEL_MESSAGES)
  const border = useTranslation(BORDER_MESSAGES)

  // State
  // What the dialog edits, named by what it dresses — never by its place in the list, which a dressing moves.
  const [edited, setEdited] = useState<EditedLine | null>(null)

  // Derived
  const { document } = store.getState()
  const rows = overrideRows(document, border)
  const line = edited ?? NO_LINE
  const dressing = lineDressing(document, line)

  // Handlers
  const dress = useLineDress(store, line)
  const gestures = useOverrideGestures(store, copied)
  const handleEdit = (row: OverrideRow, title: string) => {
    setEdited(lineOf(row, title))
  }
  const handleClose = () => {
    setEdited(null)
  }

  // Render
  return (
    <Panel title={t('title')} zone="overrides-panel">
      <OverridesList rows={rows} canPaste={copied !== null} onEdit={handleEdit} {...gestures} />
      <OverrideDialog
        title={edited?.label ?? null}
        dressing={dressing}
        onClose={handleClose}
        copied={copied}
        onCopy={copyLineStyle}
        {...dress}
      />
    </Panel>
  )
}
