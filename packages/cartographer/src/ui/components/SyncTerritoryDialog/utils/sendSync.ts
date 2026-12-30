import { syncWrites } from '@europe-historical-atlas/core/data/territorySync'

import { cmsRequest, mapSideOf } from '../../../utils/syncWriting'

import type { SyncFailure } from '../../../../persistence/cmsSync'
import type { CartographerStore } from '../../../../state/store'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { SyncPicks, SyncRow } from '@europe-historical-atlas/core/data/territorySync'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/** What is synchronised. */
export interface SyncOrder {
  /** The territory of the map. */
  territory: YearTerritory
  /** Its record's number. */
  cmsId: number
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
 * @param stateNow - reads the store's state: again after the answer, for the territory may have been edited meanwhile
 * @param order - what is synchronised
 * @param order.territory - the territory, as it was at the click
 * @param order.cmsId - its record's number
 * @param order.rows - the two sides
 * @param order.picks - the side ticked for each field
 * @param label - the history's name of the gesture, from the territory's name
 * @returns how it ended
 */
export async function sendSync(
  channel: Pick<OfflineChannel, 'sync'>,
  stateNow: () => Pick<CartographerStore, 'document' | 'editTerritories' | 'cmsTerritories'>,
  { territory, cmsId, rows, picks }: SyncOrder,
  label: (name: string) => string
): Promise<SyncOutcome> {
  const writes = syncWrites(rows, picks)
  if (Object.keys(writes.cms).length > 0) {
    const asked = cmsRequest(stateNow().document, territory, writes.cms)
    const answer = await channel.sync.write(cmsId, asked)
    if (answer.kind !== 'read') return answer
  }
  const state = stateNow()
  const next = mapSideOf(state, territory.id, writes.map, cmsId)
  if (next === 'gone') return 'mapRefused'
  if (next === 'same') return 'done'
  return state.editTerritories([next], { kind: 'sync-with-cms', label: label(next.name) })
    ? 'done'
    : 'mapRefused'
}
