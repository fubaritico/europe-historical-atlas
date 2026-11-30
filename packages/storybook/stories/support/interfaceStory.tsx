import { AtlasInterface } from '@europe-historical-atlas/atlas/ui/components/AtlasInterface'

import { ATLAS_YEARS, atlasSide } from './atlasSide'

/** The step a story's loading shows: the atlas's own words for the cut (`i18n/fr.json`, `phaseCut`). */
export const CUT_STEP = 'Découpe des territoires et de leurs bandes…'

/** What a story of the whole interface sets — `Atlas/AtlasInterface` and the screen `Screens/Atlas` alike. */
export interface InterfaceArgs {
  /** The year of the map shown. */
  shownYear: (typeof ATLAS_YEARS)[number]
  /** Whether a map is being made, and how far. */
  loading: boolean
  /** How far, `0` to `100`, when a map is being made. */
  percent: number
}

/** The controls of a story of the whole interface. */
export const INTERFACE_ARG_TYPES = {
  shownYear: { control: 'inline-radio', options: [...ATLAS_YEARS] },
  loading: { control: 'boolean' },
  percent: { control: { type: 'range', min: 0, max: 100, step: 1 } },
} as const

/** Where a story of the whole interface starts: 1100 shown, nothing loading. */
export const INTERFACE_ARGS: InterfaceArgs = { shownYear: 1100, loading: false, percent: 40 }

/**
 * The whole interface over the window, set to a story's facts.
 * @param args - the map shown, and whether another is being made
 * @param args.shownYear - the year of the map shown
 * @param args.loading - whether a map is being made
 * @param args.percent - how far, when it is
 * @returns the interface, in a frame the size of the window
 */
export function renderInterface({ shownYear, loading, percent }: InterfaceArgs) {
  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <AtlasInterface
        side={atlasSide({
          shownYear,
          loading: loading ? { label: CUT_STEP, percent } : null,
        })}
      />
    </div>
  )
}
