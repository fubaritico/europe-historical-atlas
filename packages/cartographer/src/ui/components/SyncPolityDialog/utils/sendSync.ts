import { syncWrites } from '@europe-historical-atlas/core/data/politySync'

import { cmsRequest, mapSideOf } from '../../../utils/syncWriting'

import type { SyncFailure } from '../../../../persistence/cmsSync'
import type { CartographerStore } from '../../../../state/store'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { SyncPicks, SyncRow } from '@europe-historical-atlas/core/data/politySync'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'

/** What is synchronised. */
export interface SyncOrder {
  /** The polity of the map. */
  polity: YearPolity
  /** Its territory's number. */
  territory: number
  /** The two sides. */
  rows: readonly SyncRow[]
  /** The side ticked for each field. */
  picks: SyncPicks
}

/** How it ended: written on both sides, refused by the CMS — nothing written on the map —, or refused by the map alone. */
export type SyncOutcome = 'done' | 'mapRefused' | SyncFailure

/**
 * Write the values picked, **in the CMS first**: it may answer no, and then nothing changes on the map. The map's side is
 * one step of its history. Nothing to write in the CMS, it is not asked.
 * @param channel - the CMS
 * @param stateNow - reads the store's state: again after the answer, for the polity may have been edited meanwhile
 * @param order - what is synchronised
 * @param order.polity - the polity, as it was at the click
 * @param order.territory - its territory's number
 * @param order.rows - the two sides
 * @param order.picks - the side ticked for each field
 * @param label - the history's name of the gesture, from the polity's name
 * @returns how it ended
 */
export async function sendSync(
  channel: Pick<OfflineChannel, 'sync'>,
  stateNow: () => Pick<CartographerStore, 'document' | 'editPolities' | 'territories'>,
  { polity, territory, rows, picks }: SyncOrder,
  label: (name: string) => string
): Promise<SyncOutcome> {
  const writes = syncWrites(rows, picks)
  if (Object.keys(writes.cms).length > 0) {
    const asked = cmsRequest(stateNow().document, polity, writes.cms)
    const answer = await channel.sync.write(territory, asked)
    if (answer.kind !== 'read') return answer
  }
  const state = stateNow()
  const next = mapSideOf(state, polity.id, writes.map, territory)
  if (next === 'gone') return 'mapRefused'
  if (next === 'same') return 'done'
  return state.editPolities([next], { kind: 'sync-with-cms', label: label(next.name) })
    ? 'done'
    : 'mapRefused'
}
