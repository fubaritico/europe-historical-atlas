import { ListboxList } from '@fubaritico/react/Listbox'

import { useTranslation } from '../../../hooks/useTranslation'
import { TERRITORY_LIST_MESSAGES } from '../i18n'
import { activeDescendant } from '../utils/activeDescendant'
import { dropSideOf } from '../utils/dropSideOf'
import { optionId } from '../utils/optionId'

import { TerritoryOption } from './TerritoryOption'

import type { ViewportPoint } from '../../../../viewport/viewport'
import type { RowWindowHandle } from '../../../hooks/useRowWindow'
import type { FilteredRows } from '../../../utils/filterRows'
import type { RowWindow } from '../../../utils/rowWindow'
import type { TerritoryRow } from '../../../utils/territoryRows'
import type { ListCursor } from '../hooks/useListCursor'
import type { RowDrag } from '../hooks/useRowDrag'

/**
 * The browser's own scroll anchoring, turned off on the list: the two gaps already account for the rows not drawn, and
 * a browser correcting the scroll as they change would fight them.
 */
const WINDOWED_LIST = { overflowAnchor: 'none' } as const

/** What the rows are handed. */
interface TerritoryRowsProps {
  /** The list element's ref, listening to its scroll and its height. */
  listRef: RowWindowHandle['listRef']
  /** Which rows are drawn, and the gaps standing for the others. */
  inView: RowWindow
  /** The rows that answer the filter, and those greyed. */
  filtered: FilteredRows<TerritoryRow>
  /** The id of the territory the tools act on, or `null`. */
  targetId: string | null
  /** The territories chosen together, two or more. */
  choice: readonly string[]
  /** The keys' cursor. */
  cursor: ListCursor
  /** The rows' drag, and the click it may swallow. */
  drag: RowDrag
  /** Opens a row's menu. */
  onMenu: (id: string, at: ViewportPoint) => void
  /** Opens a territory's dialogue. */
  onEdit: (id: string) => void
}

/**
 * The rows of `{Territories}`' list, **only those in view in the page**: two gaps stand for the rows above and below, so
 * the list keeps its whole height and its scrollbar, and each option says its place among them all.
 * @param props - the rows, which are drawn, and what they report
 * @param props.listRef - the list element's ref
 * @param props.inView - which rows are drawn, and the two gaps
 * @param props.filtered - the rows that answer the filter, and those greyed
 * @param props.targetId - the territory aimed at, or `null`
 * @param props.choice - the territories chosen together
 * @param props.cursor - the keys' cursor
 * @param props.drag - the rows' drag
 * @param props.onMenu - opens a row's menu
 * @param props.onEdit - opens a territory's dialogue
 * @returns the list
 */
export function TerritoryRows({
  listRef,
  inView,
  filtered,
  targetId,
  choice,
  cursor,
  drag,
  onMenu,
  onEdit,
}: TerritoryRowsProps) {
  // Context
  const t = useTranslation(TERRITORY_LIST_MESSAGES)

  // Derived
  const { rows, dimmed } = filtered

  // Render
  return (
    <ListboxList
      ref={listRef}
      variant="dark"
      className="territories__list"
      style={WINDOWED_LIST}
      // The design system's list is a bare <ul>: the role is the consumer's to declare, and options
      // with no listbox around them are not read as a list at all.
      role="listbox"
      aria-multiselectable="true"
      aria-label={t('label')}
      tabIndex={0}
      {...activeDescendant(cursor, inView)}
      onKeyDown={cursor.onKeyDown}
    >
      {inView.before > 0 && <li role="presentation" style={{ height: inView.before }} />}
      {rows.slice(inView.first, inView.end).map((row, index) => (
        <TerritoryOption
          key={row.id}
          row={row}
          place={inView.first + index + 1}
          count={rows.length}
          id={optionId(row.id)}
          selected={row.id === targetId || choice.includes(row.id)}
          active={row.id === cursor.activeId}
          dimmed={dimmed.has(row.id)}
          onChoose={drag.choose}
          onMenu={onMenu}
          onEdit={onEdit}
          dropSide={dropSideOf(drag.drop, row, rows)}
          onPointerDown={drag.onPointerDown}
        />
      ))}
      {inView.after > 0 && <li role="presentation" style={{ height: inView.after }} />}
    </ListboxList>
  )
}
