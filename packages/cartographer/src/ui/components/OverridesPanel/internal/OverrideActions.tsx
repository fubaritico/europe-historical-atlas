import { useTranslation } from '../../../hooks/useTranslation'
import { BarIcon } from '../../../icons/barIcons'
import { OVERRIDES_PANEL_MESSAGES } from '../i18n'

import { OverrideClipboard } from './OverrideClipboard'

import type { OverrideClipboardCallbacks } from './OverrideClipboard'
import type { OverrideRow } from '../utils/overrideRows'

/** What a row's buttons report. */
export interface OverrideActionsCallbacks extends OverrideClipboardCallbacks {
  /** The pencil was pressed: edit the row's style in a dialog titled by its place. */
  onEdit: (row: OverrideRow, title: string) => void
  /** The bin was pressed: delete the override; `title` names it by its place. */
  onClear: (row: OverrideRow, title: string) => void
}

/** What the row's buttons act on, and what they report. */
export type OverrideActionsProps = { row: OverrideRow; numbered: string } & OverrideActionsCallbacks

/**
 * A row's buttons in `{Overrides}`: copy and paste its style (the dev, 2026-12-07), then the pencil that edits it in a
 * dialog and the bin that deletes it — each named by the override's place, *"Surcharge 1"*.
 * @param props - the row, its name and the callbacks
 * @param props.row - the override
 * @param props.numbered - the override by its place
 * @param props.onEdit - the pencil was pressed
 * @param props.onClear - the bin was pressed
 * @returns the buttons
 */
export function OverrideActions({
  row,
  numbered,
  onEdit,
  onClear,
  ...clipboard
}: OverrideActionsProps) {
  // Context
  const t = useTranslation(OVERRIDES_PANEL_MESSAGES)

  // Handlers
  const handleEdit = () => {
    onEdit(row, numbered)
  }
  const handleClear = () => {
    onClear(row, numbered)
  }

  // Render
  return (
    <>
      <OverrideClipboard row={row} numbered={numbered} {...clipboard} />
      <button
        type="button"
        className="override-row__action"
        aria-label={t('editLabel', { what: numbered })}
        onClick={handleEdit}
      >
        <BarIcon name="edit" />
      </button>
      <button
        type="button"
        className="override-row__action"
        aria-label={t('deleteLabel', { what: numbered })}
        onClick={handleClear}
      >
        <BarIcon name="trash" />
      </button>
    </>
  )
}
