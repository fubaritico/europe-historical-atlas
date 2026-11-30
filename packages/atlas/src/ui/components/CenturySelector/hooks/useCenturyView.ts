import { useMemo } from 'react'
import { useStore } from 'zustand'

import { centuryOfYear } from '@europe-historical-atlas/core/time/century'

import { CENTURY_RANGE } from '../centuryEntry'
import { adjacentEntry } from '../utils/adjacentEntry'
import { centuryEntries } from '../utils/centuryEntries'

import type { InterfaceSide } from '../../../../state/atlasStore'
import type { CenturyView } from '../centuryView'

/**
 * What the selector shows, from the store: the list of the centuries, the century named — **the one asked while its
 * map loads**, so the reader sees at once where the arrow goes — and the nearest centuries with a map on each side.
 * @param side - the store's interface side
 * @returns the view
 */
export function useCenturyView(side: InterfaceSide): CenturyView {
  // Store
  const years = useStore(side.facts, (state) => state.years)
  const shownYear = useStore(side.facts, (state) => state.shownYear)
  const requested = useStore(side.facts, (state) => state.requested)

  // Derived
  const entries = useMemo(() => centuryEntries(years, CENTURY_RANGE), [years])
  const year = requested?.year ?? shownYear
  const century = year === null ? null : centuryOfYear(year)

  // Return
  return {
    entries,
    busy: requested !== null,
    shownYear,
    year,
    century,
    previous: century === null ? null : adjacentEntry(entries, century, -1),
    next: century === null ? null : adjacentEntry(entries, century, 1),
  }
}
