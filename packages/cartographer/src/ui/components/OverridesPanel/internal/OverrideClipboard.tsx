import { useTranslation } from '../../../hooks/useTranslation'
import { StyleClipboard } from '../../StyleClipboard'
import { OVERRIDES_PANEL_MESSAGES } from '../i18n'

import type { OverrideRow } from '../utils/overrideRows'

/** What a row's copy and paste report. */
export interface OverrideClipboardCallbacks {
  /** Copy was pressed: keep the row's style. */
  onCopy: (row: OverrideRow) => void
  /** Paste was pressed, a style being copied: lay it on the row; `title` names it by its place. */
  onPaste: (row: OverrideRow, title: string) => void
  /** Whether a style was copied — paste is greyed until then. */
  canPaste: boolean
}

/**
 * A row's copy and paste in `{Overrides}` (the dev, 2026-12-07: *"pour qu'on puisse reporter"*), named by the override's
 * place.
 * @param props - the row, its name and the callbacks
 * @param props.row - the override
 * @param props.numbered - the override by its place
 * @param props.onCopy - copy was pressed
 * @param props.onPaste - paste was pressed
 * @param props.canPaste - whether a style was copied
 * @returns the two buttons
 */
export function OverrideClipboard({
  row,
  numbered,
  onCopy,
  onPaste,
  canPaste,
}: { row: OverrideRow; numbered: string } & OverrideClipboardCallbacks) {
  // Context
  const t = useTranslation(OVERRIDES_PANEL_MESSAGES)

  // Handlers
  const handleCopy = () => {
    onCopy(row)
  }
  const handlePaste = () => {
    onPaste(row, numbered)
  }

  // Render
  return (
    <StyleClipboard
      copyLabel={t('copyLabel', { what: numbered })}
      pasteLabel={t('pasteLabel', { what: numbered })}
      nothingToPaste={t('nothingToPaste')}
      canPaste={canPaste}
      onCopy={handleCopy}
      onPaste={handlePaste}
    />
  )
}
