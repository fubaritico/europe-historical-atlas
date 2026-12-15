import { mapAddressOf } from './mapAddress'

import type { MapCameraState } from '../controls/mapCameraStore'

/**
 * **The address follows the map** (ATLAS-618, s16 « the address follows the map »): the year shown and the view are
 * written in the address as they change — replaced, never pushed, so the browser's history is not filled with every
 * move. The view is read at an interval, not at each frame: a camera moving writes at most once an interval.
 */

/** How often the view is compared with the address, ms. */
export const ADDRESS_INTERVAL_MS = 500

/** What the keeper reads and writes. */
export interface AddressKeeperDeps {
  /** Where the atlas is served, `/atlas/`. */
  base: string
  /**
   * The year on screen.
   * @returns it, `null` before the first map
   */
  shownYear: () => number | null
  /**
   * The view now.
   * @returns the camera's target and zoom
   */
  view: () => MapCameraState
  /**
   * The address now.
   * @returns its path and its query
   */
  address: () => { pathname: string; search: string }
  /**
   * Replace the address, the page staying (`history.replaceState`).
   * @param address - the path and its query
   */
  replace: (address: string) => void
  /**
   * Run a call at an interval.
   * @param call - the call
   * @param ms - the interval
   * @returns its stop
   */
  every: (call: () => void, ms: number) => () => void
}

/**
 * Keep the address on the year shown and the view.
 * @param deps - what is read and where it is written
 * @returns the keeper: `sync` writes at once (a year just shown), `dispose` stops it
 */
export function keepAddress(deps: AddressKeeperDeps): { sync: () => void; dispose: () => void } {
  const sync = (): void => {
    const year = deps.shownYear()
    if (year === null) return
    const { pathname, search } = deps.address()
    const wanted = mapAddressOf(deps.base, year, deps.view(), search)
    if (wanted !== pathname + search) deps.replace(wanted)
  }
  const stop = deps.every(sync, ADDRESS_INTERVAL_MS)
  return { sync, dispose: stop }
}
