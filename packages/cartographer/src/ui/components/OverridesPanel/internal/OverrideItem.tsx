import { useTranslation } from '../../../hooks/useTranslation'
import { BORDER_MESSAGES } from '../../../i18n/border'
import { OVERRIDES_PANEL_MESSAGES } from '../i18n'
import { overrideWords } from '../utils/overrideWords'

import { OverrideActions } from './OverrideActions'
import { OverrideName } from './OverrideName'
import { OverrideSwatch } from './OverrideSwatch'

import type { OverrideActionsCallbacks } from './OverrideActions'
import type { OverrideRow } from '../utils/overrideRows'

/** What one row reports: its buttons' gestures, and an ink from its colour square. */
export interface OverrideItemCallbacks extends OverrideActionsCallbacks {
  /** An ink was chosen in the row's colour square, `null` for the rule's; `title` names the override by its place. */
  onInk: (row: OverrideRow, ink: string | null, title: string) => void
}

/**
 * One override, laid out as the dev drew it (2026-12-07): its colour square, its name — *"Surcharge 1 - épais"* — with
 * what it dresses and sets in a tooltip, then copy, paste, the pencil and the bin.
 * @param props - the row, its place and the callbacks
 * @param props.row - the override
 * @param props.number - its place in the list, from 1 — its name
 * @param props.onInk - an ink was chosen in the colour square
 * @returns the row
 */
export function OverrideItem({
  row,
  number,
  onInk,
  ...actions
}: { row: OverrideRow; number: number } & OverrideItemCallbacks) {
  // Context
  const t = useTranslation(OVERRIDES_PANEL_MESSAGES)
  const border = useTranslation(BORDER_MESSAGES)

  // Derived
  const { numbered, name, details } = overrideWords(row, number, { t, border })

  // Handlers
  const handleInk = (ink: string | null) => {
    onInk(row, ink, numbered)
  }
  const handleOpen = () => {
    actions.onEdit(row, numbered)
  }

  // Render
  return (
    <li className="override-row" data-orphaned={row.orphaned}>
      <OverrideSwatch
        shown={row.shownColor}
        ink={row.color}
        label={t('colourOf', { what: numbered })}
        onInk={handleInk}
      />
      <OverrideName name={name} details={details} orphaned={row.orphaned} onOpen={handleOpen} />
      <OverrideActions row={row} numbered={numbered} {...actions} />
    </li>
  )
}
