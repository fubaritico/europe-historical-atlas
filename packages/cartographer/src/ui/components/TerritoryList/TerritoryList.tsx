import { isSeveral } from '../../../state/territoryChoice'
import { useRowWindow } from '../../hooks/useRowWindow'
import { useTranslation } from '../../hooks/useTranslation'
import { ListFilter } from '../ListFilter'

import { useListCursor } from './hooks/useListCursor'
import { useRowChoice } from './hooks/useRowChoice'
import { useRowDrag } from './hooks/useRowDrag'
import { useRowFilter } from './hooks/useRowFilter'
import { useShowTarget } from './hooks/useShowTarget'
import { TERRITORY_LIST_MESSAGES } from './i18n'
import { TerritoriesSubhead } from './internal/TerritoriesSubhead'
import { TerritoryRows } from './internal/TerritoryRows'

import type { ChoiceKeys } from '../../../state/territoryChoice'
import type { ViewportPoint } from '../../../viewport/viewport'
import type { TerritoryRow } from '../../utils/territoryRows'
import type { StackingSide } from '@europe-historical-atlas/core/editor/stacking'

/** What the list shows and reports. Never the store: `TerritoriesPanel` reads it and hands rows. */
export interface TerritoryListProps {
  /** The year being drawn, for the subhead — `design/01`'s *"Drawn at 1100"*. */
  year: number
  /** The rows, already sorted. */
  rows: readonly TerritoryRow[]
  /** The id of the territory the tools act on, or `null`. */
  targetId: string | null
  /** A row was chosen alone — a plain click, or ‹enter› on the one the keys are on. */
  onChoose: (id: string) => void
  /** The territories chosen together when they are two or more (CARTO-769, `s26`); empty otherwise. */
  choice: readonly string[]
  /**
   * A row clicked with ‹ctrl›, ‹cmd› or ‹shift› — the choice of several changes (`s26`), with the rows shown, in their
   * order, for a range.
   */
  onChooseWith: (id: string, keys: ChoiceKeys, order: readonly string[]) => void
  /** The rows shown changed while several are chosen: the choice keeps only those still shown (`s26`). */
  onNarrow: (shown: readonly string[]) => void
  /**
   * A row's menu was asked for — a right-click, or ‹shift+F10› / the menu key on the row the keys are
   * on (or the target) — with where to open it, in viewport pixels (`s16`).
   */
  onMenu: (id: string, at: ViewportPoint) => void
  /** A row was double-clicked — its territory's dialogue, as a layer's options in Illustrator (`s07`). */
  onEdit: (id: string) => void
  /**
   * A row was dragged onto another and released — to be put in front of it or behind it, among siblings only
   * (CARTO-457); the panel decides and says what happened.
   */
  onRestack: (id: string, besideId: string, side: StackingSide) => void
  /** What is typed in the filter and its setter — the store's, kept across a reload (CARTO-427). */
  search: readonly [string, (query: string) => void]
}

/**
 * `{Territories}`' list: every territory of the year, the target marked, a click or ‹enter› aiming at one —
 * `s02`'s *"selecting the target is a gesture of `{Territories}`"*.
 *
 * **A listbox, focus on the list**, the design system's own shape: ↑ ↓ Home End move the keyboard's
 * cursor through `aria-activedescendant`, ‹enter› or ‹space› chooses. The target is the selected option
 * — the persistent state — and the keys' cursor is the active one, two states kept apart as the design
 * system keeps them.
 *
 * **A filter at its head** (CARTO-360): the rows whose name holds what is typed, each under its suzerains, greyed
 * when they do not answer themselves (`filterRows`). The keys' cursor walks the rows shown. What is typed is the
 * store's (CARTO-427): it outlives the panel docked or floated, and a reload.
 *
 * **Only the rows in view are in the page** (`useRowWindow`), as in `{Cities}`: a year of 787 territories built every row
 * again each time the panel was docked or floated.
 * @param props - the rows, the target and the choice
 * @param props.year - the year being drawn, written in the subhead
 * @param props.rows - the rows to show, already sorted
 * @param props.targetId - the id of the territory the tools act on, marked as selected, or `null`
 * @param props.onChoose - aims at a territory, given its id — a plain click, or ‹enter› on the active row
 * @param props.choice - the territories chosen together, two or more, marked as selected (`s26`)
 * @param props.onChooseWith - a row clicked with ‹ctrl›, ‹cmd› or ‹shift›, given its id, the keys and the rows shown
 * @param props.onNarrow - the rows shown changed while several are chosen, given them
 * @param props.onMenu - opens a row's menu, given its id and where to open it in viewport pixels
 * @param props.onEdit - opens a territory's dialogue, given its id — a double-click, or ‹enter› on the territory chosen
 * @param props.onRestack - a row dropped on another, given both ids and the side (CARTO-457)
 * @param props.search - what is typed in the filter, and its setter
 * @returns the filter, the subhead and the list — or a line saying the year is empty, or that nothing answers
 */
export function TerritoryList({ year, rows, targetId, choice, search, ...on }: TerritoryListProps) {
  // Context
  const t = useTranslation(TERRITORY_LIST_MESSAGES)

  // State
  const { query, setQuery, filtered, keysTarget } = useRowFilter(rows, targetId, search)
  const { listRef, rows: inView, show, reveal } = useRowWindow(filtered.rows.length)
  const cursor = useListCursor(filtered.rows, keysTarget, { ...on, onMove: reveal })
  const choose = useRowChoice(filtered.rows, isSeveral(choice), on)
  const drag = useRowDrag(on.onRestack, choose)

  // Effects
  useShowTarget(filtered.rows, targetId, show)

  // Render
  return (
    <>
      {rows.length === 0 ? null : (
        <ListFilter value={query} onChange={setQuery} label={t('filter')} />
      )}
      <TerritoriesSubhead year={year} count={filtered.found} total={rows.length} />
      {rows.length === 0 ? (
        <p className="territories__empty">{t('empty')}</p>
      ) : filtered.rows.length === 0 ? (
        <p className="territories__empty">{t('noMatch', { query: query.trim() })}</p>
      ) : (
        <TerritoryRows
          listRef={listRef}
          inView={inView}
          filtered={filtered}
          targetId={targetId}
          choice={choice}
          cursor={cursor}
          drag={drag}
          onMenu={on.onMenu}
          onEdit={on.onEdit}
        />
      )}
    </>
  )
}
