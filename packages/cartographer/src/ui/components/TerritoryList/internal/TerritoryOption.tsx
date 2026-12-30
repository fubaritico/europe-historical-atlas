import { ListboxItem } from '@fubaritico/react/Listbox'

import { useTranslation } from '../../../hooks/useTranslation'
import { TERRITORY_LIST_MESSAGES } from '../i18n'
import { rowGestures } from '../utils/rowGestures'

import { TerritoryTags } from './TerritoryTags'

import type { ChoiceKeys } from '../../../../state/territoryChoice'
import type { ViewportPoint } from '../../../../viewport/viewport'
import type { TerritoryRow } from '../../../utils/territoryRows'
import type { StackingSide } from '@europe-historical-atlas/core/editor/stacking'
import type { CSSProperties, PointerEvent } from 'react'

/** What a row shows and reports — its values, and the list's three callbacks. */
interface TerritoryOptionProps {
  /** The territory's row. */
  row: TerritoryRow
  /** Whether it is the target. */
  selected: boolean
  /** Whether the keyboard's cursor is on it. */
  active: boolean
  /** Whether it is listed only to hold the tree under a filter — greyed (CARTO-360). */
  dimmed: boolean
  /** Its place among the rows listed, from 1 — only those in view are in the page. */
  place: number
  /** How many rows are listed. */
  count: number
  /** The option's element id. */
  id: string
  /** Aims at its territory, or changes the choice of several by the keys held (`s26`). */
  onChoose: (id: string, keys: ChoiceKeys) => void
  /** Opens its menu. */
  onMenu: (id: string, at: ViewportPoint) => void
  /** Opens its territory's dialogue. */
  onEdit: (id: string) => void
  /** The side a row dragged over it would land on, or `null` when none is (CARTO-457). */
  dropSide: StackingSide | null
  /** A press on it, which may begin a drag. */
  onPointerDown: (id: string, event: PointerEvent) => void
}

/**
 * One row: the swatch, the name, the *"no territory"* chip and the rank and dates — `design/01`'s row.
 * @param props - the row, and whether it is the target or the one the keys are on
 * @param props.row - the territory's row: its name, colour, depth, suzerain, rank and dates
 * @param props.selected - whether it is the target, or one of the territories chosen together (`s26`)
 * @param props.active - whether the keyboard's cursor is on it
 * @param props.dimmed - whether it is listed only to hold the tree under a filter — a suzerain whose own name does
 *   not answer (CARTO-360): greyed
 * @param props.place - its place among the rows listed, from 1, said to assistive tech
 * @param props.count - how many rows are listed, said with it
 * @param props.id - the option's element id, which `aria-activedescendant` points at
 * @param props.onChoose - aims at its territory, given the territory's id and the keys the click was made with
 * @param props.onMenu - opens its menu, given the territory's id and the pointer in viewport pixels
 * @param props.onEdit - opens its territory's dialogue, given the territory's id
 * @param props.dropSide - the side a dragged row would land on, marked by a line; `null` for none
 * @param props.onPointerDown - a press on it, given the territory's id — the start of a drag (CARTO-457)
 * @returns the option
 */
export function TerritoryOption({
  row,
  selected,
  active,
  dimmed,
  place,
  count,
  id,
  onChoose,
  onMenu,
  onEdit,
  dropSide,
  onPointerDown,
}: TerritoryOptionProps) {
  // Context
  const t = useTranslation(TERRITORY_LIST_MESSAGES)

  // Handlers
  const handlePointerDown = (event: PointerEvent) => {
    onPointerDown(row.id, event)
  }

  // Render
  return (
    <ListboxItem
      id={id}
      variant="dark"
      className="territory-row"
      isSelected={selected}
      isActive={active}
      aria-posinset={place}
      aria-setsize={count}
      // The tree's depth, for the indent and the separators (s16). Not `aria-level`, which ARIA 1.2 does
      // not support on an option: the hierarchy is announced by the hidden suzerain below instead.
      data-depth={row.depth}
      data-dimmed={dimmed}
      data-territory-id={row.id}
      data-drop={dropSide ?? undefined}
      onPointerDown={handlePointerDown}
      // The tree's indent, one step per level of homage — the width is the stylesheet's.
      style={{ '--territory-depth': row.depth } as CSSProperties}
      {...rowGestures(row.id, onChoose, onMenu, onEdit)}
    >
      <span
        className="territory-row__swatch"
        data-empty={row.colour === null}
        style={row.colour === null ? undefined : { background: row.colour }}
        aria-hidden="true"
      />
      <span className="territory-row__name">{row.name}</span>
      {row.suzerainName === null ? null : (
        // The tree's hierarchy for assistive tech, which the indent does not reach (A11Y-002).
        <span className="visually-hidden">{t('vassalOf', { name: row.suzerainName })}</span>
      )}
      <TerritoryTags row={row} />
    </ListboxItem>
  )
}
