import { mapAddressOf } from './mapAddress'

/**
 * **The address follows the year shown** (ATLAS-618): replaced, never pushed, so the browser's history is not filled with
 * every change of map. The year only — no view (the dev, 2026-12-15).
 */

/** What the keeper reads and writes. */
export interface AddressKeeperDeps {
  /** Where the atlas is served, `/atlas/`. */
  base: string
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
}

/**
 * Write the year shown in the address, when it does not say it already.
 * @param deps - where the address is read and written
 * @param year - the year on screen, `null` before the first map
 */
export function keepAddress(deps: AddressKeeperDeps, year: number | null): void {
  if (year === null) return
  const { pathname, search } = deps.address()
  const wanted = mapAddressOf(deps.base, year, search)
  if (wanted !== pathname + search) deps.replace(wanted)
}
