import { tiedTerritory } from '@europe-historical-atlas/core/data/territorySync'

import type { SyncFailure } from '../../../../persistence/cmsSync'
import type { CartographerStore } from '../../../../state/store'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { SyncTerritory } from '@europe-historical-atlas/core/data/territorySync'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/** Where the CMS's side stands. */
export type SyncPhase =
  /** The CMS is being read. */
  | { kind: 'reading' }
  /** No record is the territory's yet: it is looked for, or created. */
  | { kind: 'search' }
  /** Its record, as the CMS holds it in the map's year. */
  | { kind: 'compare'; territory: SyncTerritory }

/** What a reading gives: where the side stands now, or why it could not be read. */
export type SideRead = { ok: true; phase: SyncPhase } | { ok: false; failure: SyncFailure }

/**
 * Read a record as it stands in the map's year.
 * @param channel - the CMS
 * @param id - its number
 * @param year - the map's year
 * @returns the record to compare, or the failure
 */
export async function readTerritory(
  channel: Pick<OfflineChannel, 'sync'>,
  id: number,
  year: number
): Promise<SideRead> {
  const answer = await channel.sync.read(id, year)
  return answer.kind === 'read'
    ? { ok: true, phase: { kind: 'compare', territory: answer.territory } }
    : { ok: false, failure: answer }
}

/**
 * Read the CMS's side of a territory: every record, live and kept in the store, then the one an identifier ties to it.
 * @param channel - the CMS
 * @param state - the store's state
 * @param territory - the territory
 * @returns its record to compare, the search when nothing ties it, or the failure
 */
export async function readTied(
  channel: Pick<OfflineChannel, 'sync' | 'territories'>,
  state: Pick<CartographerStore, 'document' | 'setCmsTerritories'>,
  territory: YearTerritory
): Promise<SideRead> {
  const listed = await channel.territories.list()
  if (listed.kind !== 'read') return { ok: false, failure: listed }
  state.setCmsTerritories(listed.territories)
  const tied = tiedTerritory(territory, listed.territories)
  return tied === null
    ? { ok: true, phase: { kind: 'search' } }
    : readTerritory(channel, tied.id, state.document.year)
}
