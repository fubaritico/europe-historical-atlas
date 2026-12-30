import { useDeferredValue, useMemo } from 'react'

import { useTranslation } from '../../../hooks/useTranslation'
import { filterRows } from '../../../utils/filterRows'
import { CITIES_PANEL_MESSAGES } from '../i18n'
import { keysOf, treeKeys } from '../utils/holderTree'

import { MapHolderRow } from './MapHolderRow'

import type { CityFiltersProps } from '../cityFiltersProps'

/** The boxes drawn with the dialogue itself — more than it shows at once; the others follow just after. */
const FIRST_BOXES = 40

/**
 * « Par pays, selon les sources » (CARTO-370): the territories of the map as {Territories} lists them — a dot of its colour,
 * the tree, and how many cities the sources give each. Under the dialogue's filter, as in {Territories} (CARTO-360): the
 * territories whose name answers, each under its suzerains, greyed (the dev, 2026-11-07: a long list wants its filter).
 * **The dialogue opens on the first boxes, the rest drawn right after**: 787 at once held its opening for 0.3 s.
 * A territory's box stands for it and its whole descent (CARTO-388), ticked or unticked in one change.
 * @param props - the choices, what is typed, the holders ticked and the callback
 * @param props.choices - what the dialogue offers
 * @param props.query - what is typed in the dialogue's filter
 * @param props.ticked - the holders ticked
 * @param props.onTickHolders - a territory's box was ticked or unticked: its keys and its descent's
 * @returns the section
 */
export function MapHolders({
  choices,
  query,
  ticked,
  onTickHolders,
}: Pick<CityFiltersProps, 'choices' | 'ticked' | 'onTickHolders'> & { query: string }) {
  // Context
  const t = useTranslation(CITIES_PANEL_MESSAGES)

  // Derived
  const { rows, dimmed } = useMemo(() => filterRows(choices.onMap, query), [choices.onMap, query])
  const drawn = useDeferredValue(rows, rows.slice(0, FIRST_BOXES))
  // Built over the whole list, never the rows the filter kept: a vassal hidden by what is typed is still under its suzerain.
  const keys = useMemo(() => treeKeys(choices.onMap), [choices.onMap])

  // Render
  return (
    <section className="city-filters__section" aria-label={t('byHolder')}>
      <h3 className="city-filters__heading">{t('byHolder')}</h3>
      <p className="short-dialogue__text">{t('byHolderHint')}</p>
      {rows.length === 0 ? (
        <p className="short-dialogue__text">{t('noHolderMatch', { query: query.trim() })}</p>
      ) : (
        <ul className="city-filters__list">
          {drawn.map((choice) => (
            <MapHolderRow
              key={choice.id}
              choice={choice}
              dimmed={dimmed.has(choice.id)}
              keys={keysOf(keys, choice.id)}
              ticked={ticked}
              onTickHolders={onTickHolders}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
