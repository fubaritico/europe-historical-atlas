/**
 * When the reader is told that a year's tiles were given up (Copilot's review of PR #5): the tiles of the maps prepared
 * in the background (the window of three maps) are fetched too, and a failure among them used to put its notice over a
 * healthy map the reader never asked for.
 *
 * **The rule is `rules/error-handling.md`'s, « a map prepared in the background, unasked »**: said in the console at
 * once, on screen only when the reader asks for that map — here, the moment it becomes the map shown. A failure of the
 * map on screen is told at once, as before.
 */

import type { MapUi } from './mapUi'
import type { AtlasStore } from '@europe-historical-atlas/ui/state/atlasStore'

/** What the notices need. */
export interface TileFailureDeps {
  /**
   * The year whose map is on screen.
   * @returns it; `null` before the first
   */
  readonly shownYear: () => number | null
  /**
   * Hear each change of the year shown.
   * @param listener - called with the year now shown
   * @returns the unsubscription
   */
  readonly onShown: (listener: (year: number | null) => void) => () => void
  /**
   * Tell the reader a year's tiles were given up — the notice on screen.
   * @param year - the year
   */
  readonly report: (year: number) => void
}

/** What the map's layers tell the notices: a year's tiles given up, a year's layer built anew. */
export type TileNotices = Pick<MapUi, 'reportTileFailure'> & Pick<TileFailures, 'forget'>

/** The notices of the tiles given up. */
export interface TileFailures {
  /**
   * A year's tiles were given up: told now when it is the map shown, kept for when it is otherwise.
   * @param year - the year
   */
  readonly giveUp: (year: number) => void
  /**
   * A year's tiles are tried anew by a new layer: a failure held for the one before is let go, never told over a map
   * that may be healthy (Copilot's review of PR #7).
   * @param year - the year
   */
  readonly forget: (year: number) => void
  /** Stop listening to the year shown. */
  readonly dispose: () => void
}

/**
 * The notices of the tiles given up, told when their map is the one shown.
 * @param deps - the year shown, its changes, and the notice
 * @returns the notices
 */
export function tileFailures(deps: TileFailureDeps): TileFailures {
  // The years whose tiles failed while they were not shown, told when they are.
  const held = new Set<number>()
  const stop = deps.onShown((year) => {
    if (year === null || !held.has(year)) return
    held.delete(year)
    deps.report(year)
  })
  return {
    giveUp: (year) => {
      if (year === deps.shownYear()) {
        deps.report(year)
        return
      }
      held.add(year)
      console.error(
        `[atlas] tiles of ${String(year)} given up while it is prepared in the background — said when it is shown.`
      )
    },
    forget: (year) => {
      held.delete(year)
    },
    dispose: stop,
  }
}

/**
 * The notices of the tiles given up, over the atlas's store and the map's interface — the composition root's wiring.
 * @param store - the atlas's store, whose year shown is read and heard
 * @param ui - where the notice is shown
 * @returns the notices
 */
export function tileFailuresOver(
  store: Pick<AtlasStore, 'getState' | 'subscribe'>,
  ui: Pick<MapUi, 'reportTileFailure'>
): TileFailures {
  return tileFailures({
    shownYear: () => store.getState().shownYear,
    onShown: (listener) => store.subscribe((state) => state.shownYear, listener),
    report: (year) => {
      ui.reportTileFailure(year)
    },
  })
}
