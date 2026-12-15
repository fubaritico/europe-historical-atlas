import { keepAddress } from './addressKeeper'
import { firstYearOf, readMapAddress } from './mapAddress'

import type { MapControls } from '../controls/mapControls'
import type { AtlasMessageKey } from '../i18n'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'
import type { AtlasMessage, AtlasStore } from '@europe-historical-atlas/ui/state/atlasStore'

/**
 * The map's address against the page (ATLAS-618, s16): read at the opening, kept on the map after — the window, the
 * camera and the store handed in, the decisions in `mapAddress` and `addressKeeper`.
 */

/** What of the page the address is read from and written to — `window` in the page. */
export interface AddressPage {
  /** The address now. */
  readonly location: Pick<Location, 'pathname' | 'search'>
  /** Where it is replaced. */
  readonly history: Pick<History, 'state' | 'replaceState'>
  /**
   * Run a call at an interval.
   * @param call - the call
   * @param ms - the interval
   * @returns its id
   */
  setInterval: (call: () => void, ms: number) => number
  /**
   * Stop an interval.
   * @param id - its id
   */
  clearInterval: (id: number) => void
}

/** What of an address could not be followed: a year with no map — and the year opened instead —, or a part unread. */
export type AddressProblem =
  | { readonly kind: 'noMap'; readonly asked: number; readonly opened: number }
  | { readonly kind: 'unreadable' }

/**
 * The message a problem of the address is said in (the dev, 2026-12-15: the window with the frame and « OK »).
 * @param problem - the problem
 * @param translate - the atlas's messages, in the reader's language
 * @returns the window's title and text
 */
export function addressMessage(
  problem: AddressProblem,
  translate: Translate<AtlasMessageKey>
): AtlasMessage {
  return problem.kind === 'noMap'
    ? {
        title: translate('addressNoMap', { year: String(problem.asked) }),
        text: translate('addressNoMapDetail', { year: String(problem.opened) }),
      }
    : { title: translate('addressUnreadable'), text: translate('addressUnreadableDetail') }
}

/** What the opening needs. */
export interface OpenAddressDeps {
  /** Where the atlas is served, `/atlas/`. */
  base: string
  /** The navigation, given the view the address names. */
  controls: Pick<MapControls, 'setState'>
  /**
   * Say to the reader what of the address could not be followed — in the window with « OK », once the atlas is open.
   * @param problem - the problem
   */
  tell: (problem: AddressProblem) => void
  /** The years of the manifest, ascending. */
  years: Promise<number[]>
  /**
   * Set the year the map's drawing reads, and show it in the dev panel.
   * @param year - the year opened
   */
  setYear: (year: number) => void
}

/**
 * Read the map's address: the view it names put on the camera now, before the first frame — the address wins over the
 * view kept in the tab —, and the year to open once the manifest is read: the one it names when the atlas has its map,
 * the nearest otherwise, its oldest when it names none (the dev, 2026-12-15). A part that cannot be followed is said in a
 * window, the rest opened.
 * @param page - the page, whose address is read
 * @param deps - where the atlas is served, the camera, how a problem is said, the manifest and the year's setter
 * @returns the year opened, once known; rejected as the manifest is
 */
export function openAddress(
  page: Pick<AddressPage, 'location'>,
  deps: OpenAddressDeps
): Promise<number> {
  const { pathname, search } = page.location
  const asked = readMapAddress(pathname, search, deps.base)
  if (asked.year === 'unreadable' || asked.view === 'unreadable') {
    console.warn(`[atlas] the address ${pathname}${search} could not be read whole`)
    deps.tell({ kind: 'unreadable' })
  }
  if (asked.view !== null && asked.view !== 'unreadable') deps.controls.setState(asked.view)
  return deps.years.then((years) => {
    const first = firstYearOf(typeof asked.year === 'number' ? asked.year : null, years)
    if (first.missing !== null) {
      console.warn(`[atlas] the address names ${String(first.missing)}, a year with no map`)
      deps.tell({ kind: 'noMap', asked: first.missing, opened: first.year })
    }
    deps.setYear(first.year)
    return first.year
  })
}

/**
 * Keep the address on the year shown and the view: replaced, never pushed — at once when a year is shown, at an interval
 * for the view.
 * @param page - the page, whose address is written
 * @param base - where the atlas is served, `/atlas/`
 * @param store - the atlas's store, whose year shown is written
 * @param controls - the navigation, whose view is written
 * @returns its stop
 */
export function followAddress(
  page: AddressPage,
  base: string,
  store: Pick<AtlasStore, 'getState' | 'subscribe'>,
  controls: Pick<MapControls, 'getState'>
): () => void {
  const keeper = keepAddress({
    base,
    shownYear: () => store.getState().shownYear,
    view: () => controls.getState(),
    address: () => ({ pathname: page.location.pathname, search: page.location.search }),
    replace: (address) => {
      page.history.replaceState(page.history.state, '', address)
    },
    every: (call, ms) => {
      const id = page.setInterval(call, ms)
      return () => {
        page.clearInterval(id)
      }
    },
  })
  const stop = store.subscribe((state) => state.shownYear, keeper.sync)
  return () => {
    stop()
    keeper.dispose()
  }
}
