import { tiedTerritory } from '@europe-historical-atlas/core/data/politySync'

import type { SyncAnswer } from '../../../../persistence/cmsSync'
import type { CartographerStore } from '../../../../state/store'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { SyncTerritory } from '@europe-historical-atlas/core/data/politySync'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'

/** Where the CMS's side stands. */
export type SyncPhase =
  /** The CMS is being read. */
  | { kind: 'reading' }
  /** No territory is the polity's yet: it is looked for, or created. */
  | { kind: 'search' }
  /** Its territory, as the CMS holds it in the map's year. */
  | { kind: 'compare'; territory: SyncTerritory }

/** An answer that is a failure. */
export type SyncFailure = Exclude<SyncAnswer, { kind: 'read' }>

/** What a reading gives: where the side stands now, or why it could not be read. */
export type SideRead = { ok: true; phase: SyncPhase } | { ok: false; failure: SyncFailure }

/**
 * Read a territory as it stands in the map's year.
 * @param channel - the CMS
 * @param id - its number
 * @param year - the map's year
 * @returns the territory to compare, or the failure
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
 * Read the CMS's side of a polity: every territory, live and kept in the store, then the one an identifier ties to it.
 * @param channel - the CMS
 * @param state - the store's state
 * @param polity - the polity
 * @returns its territory to compare, the search when nothing ties it, or the failure
 */
export async function readTied(
  channel: Pick<OfflineChannel, 'sync' | 'territories'>,
  state: Pick<CartographerStore, 'document' | 'setTerritories'>,
  polity: YearPolity
): Promise<SideRead> {
  const listed = await channel.territories.list()
  if (listed.kind !== 'read') return { ok: false, failure: listed }
  state.setTerritories(listed.territories)
  const tied = tiedTerritory(polity, listed.territories)
  return tied === null
    ? { ok: true, phase: { kind: 'search' } }
    : readTerritory(channel, tied.id, state.document.year)
}
