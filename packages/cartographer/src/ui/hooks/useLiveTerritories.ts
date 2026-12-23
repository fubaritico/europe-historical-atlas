import { useEffect, useEffectEvent, useState } from 'react'

import { useCmsChannel } from './useCmsChannel'

import type { CartographerStoreHook } from '../../state/store'
import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'

/**
 * A listing with the territories created here since it was asked for: it may have been read before them.
 * @param listed - the listing
 * @param before - the numbers known when it was asked for
 * @param store - the store, holding those created since
 * @returns the listing, completed
 */
function withCreated(
  listed: readonly ContentTerritory[],
  before: ReadonlySet<number>,
  store: CartographerStoreHook
): ContentTerritory[] {
  const known = new Set([...before, ...listed.map(({ id }) => id)])
  return [...listed, ...store.getState().territories.filter(({ id }) => !known.has(id))]
}

/**
 * The CMS's territories read live when a form opens on a polity tied to none (CARTO-794): the store's list comes from the
 * last export, and a record entered since would be created a second time.
 *
 * **A reading that fails is said in the form, not in an alarm**: the author asked for nothing yet, and may not be
 * editing for the CMS at all; the list of the export stays, declared as such. The failure is logged.
 * @param store - the store the territories are written to
 * @param wanted - whether the polity is tied to no territory, when the form opens; `false` while it is closed
 * @returns whether the list is only the export's, the reading having failed
 */
export function useLiveTerritories(store: CartographerStoreHook, wanted: boolean): boolean {
  // Context
  const channel = useCmsChannel()

  // State
  const [stale, setStale] = useState(false)

  // Effects
  const read = useEffectEvent((open: () => boolean) => {
    if (!wanted || channel.mode === 'online') return
    const failed = (why: unknown) => {
      console.warn('[Cartographer] the CMS’s territories could not be read for the form', why)
      if (open()) setStale(true)
    }
    const before = new Set(store.getState().territories.map(({ id }) => id))
    channel.territories.list().then((answer) => {
      if (answer.kind === 'read')
        store.getState().setTerritories(withCreated(answer.territories, before, store))
      else failed(answer.kind === 'refused' ? answer.reason : answer.kind)
    }, failed)
  })
  // Once a form: the callers mount one an opening
  useEffect(() => {
    let mounted = true
    read(() => mounted)
    return () => {
      mounted = false
    }
  }, [])

  // Return
  return stale
}
