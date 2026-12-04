/**
 * The contribution's events, loaded beside the map (CMS-224).
 *
 * Independent of everything else, and the same declared degraded mode as the rivers: if the file fails, the map comes
 * up without its events and a notice says so (`assetMessages`, severity `degraded`). The pins wait for the
 * relief on their own — `rebuildEvents` is a no-op until both are in, and whichever lands last draws them.
 */

import type { MapUi } from '../app/mapUi'
import type { MapLayers } from '../scene/layers/mapLayers'
import type { MapSources } from '../sources/mapSources'
import type { ContentSource } from '@europe-historical-atlas/core/data/contentSource'

/** What loading the events reads and writes. */
export interface ContentLoadDeps {
  /** Where the events are written once they land. */
  sources: Pick<MapSources, 'events' | 'cities' | 'territories'>
  /** What pins them. */
  layers: Pick<MapLayers, 'rebuildEvents'>
  /** Where a failure is told. */
  ui: Pick<MapUi, 'reportAssetFailure'>
  /**
   * Whether the app has been torn down.
   * @returns `true` once teardown has run
   */
  isDisposed: () => boolean
}

/**
 * Load the events and pin them, or say why not.
 * @param deps - the sources, the layers, the interface and the teardown flag
 * @param source - where the events come from
 * @returns once settled — it never rejects; a failure is reported
 */
export async function loadContent(deps: ContentLoadDeps, source: ContentSource): Promise<void> {
  try {
    const loaded = await source.load()
    // Once torn down nothing is written; otherwise the events are stored and pinned.
    if (deps.isDisposed()) return
    deps.sources.events = loaded.events
    // Only the cities whose sheet is ticked « show in the atlas » (CMS-391). The atlas's file holds no other since
    // CMS-223 — the rest are in the Cartographer's — and the tick is still read: a file is not trusted on its name.
    deps.sources.cities = loaded.cities.filter(({ showInAtlas }) => showInAtlas)
    // The countries' names in every language (ATLAS-448). A file written before them holds none: the countries keep
    // their maps' own names, and the console says why — the page's language is then not followed
    if (loaded.territories === undefined) {
      console.warn(
        '[atlas] the content’s file holds no territories: the countries bear their maps’ own names, not the page’s language.'
      )
    }
    deps.sources.territories = loaded.territories ?? []
    deps.layers.rebuildEvents()
  } catch (error: unknown) {
    deps.ui.reportAssetFailure('content', error)
  }
}
