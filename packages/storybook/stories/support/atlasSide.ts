import { createAtlasStore, interfaceSideOf } from '@europe-historical-atlas/ui/state/atlasStore'

import type { AtlasState, InterfaceSide } from '@europe-historical-atlas/ui/state/atlasStore'

/** The maps the atlas offers today, the years of `years/index.json`. */
export const ATLAS_YEARS = [1100, 1200, 1300] as const

/**
 * The interface's side of a real atlas store, set to the facts a story wants — the component reads it as it reads the
 * map's in the application, and the reader's choices write it back (a year asked stays asked: nothing draws it here).
 * @param facts - the facts to start from; the maps of today, 1100 shown, nothing loading, the atlas open (its loading
 *   screen gone — `opening: true` brings it back), by default
 * @returns the side to hand a component
 */
export function atlasSide(facts: Partial<AtlasState> = {}): InterfaceSide {
  const store = createAtlasStore()
  store.setState({
    years: [...ATLAS_YEARS],
    shownYear: 1100,
    requested: null,
    loading: null,
    opening: false,
    ...facts,
  })
  return interfaceSideOf(store)
}
