import { keepAddress } from './addressKeeper'
import { firstYearOf, yearOfAddress } from './mapAddress'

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
 * Read the year the map's address names, and open it once the manifest is read: the year named when the atlas has its
 * map, the nearest otherwise, the oldest when it names none (the dev, 2026-12-15). A year that cannot be followed is said
 * in a window, the map opened all the same.
 * @param page - the page, whose address is read
 * @param deps - where the atlas is served, how a problem is said, the manifest and the year's setter
 * @returns the year opened, once known; rejected as the manifest is
 */
export function openAddress(
  page: Pick<AddressPage, 'location'>,
  deps: OpenAddressDeps
): Promise<number> {
  const { pathname } = page.location
  const asked = yearOfAddress(pathname, deps.base)
  if (asked === 'unreadable') {
    console.warn(`[atlas] the address ${pathname} names no year that can be read`)
    deps.tell({ kind: 'unreadable' })
  }
  return deps.years.then((years) => {
    const first = firstYearOf(typeof asked === 'number' ? asked : null, years)
    if (first.missing !== null) {
      console.warn(`[atlas] the address names ${String(first.missing)}, a year with no map`)
      deps.tell({ kind: 'noMap', asked: first.missing, opened: first.year })
    }
    deps.setYear(first.year)
    return first.year
  })
}

/**
 * Keep the address on the year shown: replaced, never pushed, each time a year is shown.
 * @param page - the page, whose address is written
 * @param base - where the atlas is served, `/atlas/`
 * @param store - the atlas's store, whose year shown is written
 * @returns its stop
 */
export function followAddress(
  page: AddressPage,
  base: string,
  store: Pick<AtlasStore, 'subscribe'>
): () => void {
  const deps = {
    base,
    address: () => ({ pathname: page.location.pathname, search: page.location.search }),
    replace: (address: string) => {
      page.history.replaceState(page.history.state, '', address)
    },
  }
  return store.subscribe(
    (state) => state.shownYear,
    (year) => {
      keepAddress(deps, year)
    }
  )
}
