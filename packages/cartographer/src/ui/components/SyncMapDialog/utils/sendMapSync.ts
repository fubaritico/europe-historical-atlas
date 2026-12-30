import { syncWrites } from '@europe-historical-atlas/core/data/politySync'

import { cmsRequest, mapSideOf } from '../../../utils/syncWriting'

import type { SyncAnswer, SyncFailure } from '../../../../persistence/cmsSync'
import type { CartographerStore } from '../../../../state/store'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { MapDifference, MapPicks } from '@europe-historical-atlas/core/data/mapSync'
import type { SyncValues } from '@europe-historical-atlas/core/data/politySync'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'

/** A polity one side refused, the others written. */
export interface SyncRefusal {
  /** The polity's id. */
  polity: string
  /** Its name on the map. */
  name: string
  /** The CMS's words, or `null` when the map itself refused the values. */
  reason: string | null
}

/** How a whole map's synchronisation ended. */
export interface MapSyncOutcome {
  /** The polities refused. */
  refusals: SyncRefusal[]
  /** What stopped it before the end — the CMS gone, the session refused —, or `null`. */
  stopped: SyncFailure | null
  /** The polities written, by id. */
  written: ReadonlySet<string>
}

/** What it needs of the store. */
type SyncState = Pick<CartographerStore, 'document' | 'editPolities' | 'territories'>

/** What a synchronisation is told. */
export interface MapSyncOrder {
  /** What differs. */
  differences: readonly MapDifference[]
  /** The sides picked. */
  picks: MapPicks
  /** The history's name of the gesture. */
  label: string
  /**
   * Called before each polity.
   * @param done - how many are behind
   * @param count - how many there are
   */
  onProgress: (done: number, count: number) => void
}

/** The map's side of a polity the CMS has accepted. */
interface MapSide {
  /** The polity. */
  readonly difference: MapDifference
  /** What the CMS's side brings to the map. */
  readonly values: SyncValues
}

/**
 * Write a polity's values in the CMS, a dev server that is gone answered as a refusal and said in the console.
 * @param channel - the CMS
 * @param document - the map
 * @param difference - the polity
 * @param difference.polity
 * @param difference.territory
 * @param values - what to write; nothing, and the CMS is not asked
 * @returns the failure, or `null`
 */
async function writeCms(
  channel: Pick<OfflineChannel, 'sync'>,
  document: SyncState['document'],
  { polity: id, territory }: MapDifference,
  values: SyncValues
): Promise<SyncFailure | 'devServerGone' | null> {
  const polity = document.polities.find((each) => each.id === id)
  if (Object.keys(values).length === 0 || polity === undefined) return null
  let answer: SyncAnswer
  try {
    answer = await channel.sync.write(territory, cmsRequest(document, polity, values))
  } catch (error: unknown) {
    console.error('[Cartographer] the map’s synchronisation: the dev server failed', error)
    return 'devServerGone'
  }
  return answer.kind === 'read' ? null : answer
}

/**
 * Write the CMS's values on the map, **as one step of its history**. The document takes all or nothing: when it refuses,
 * each polity is tried alone, so one that cannot be written does not hold back the others, already written in the CMS.
 * @param state - the store's state, read after the CMS's last answer
 * @param sides - the polities
 * @param label - the history's name of the gesture
 * @returns the polities the map refused
 */
function writeMap(state: SyncState, sides: readonly MapSide[], label: string): SyncRefusal[] {
  const refusals: SyncRefusal[] = []
  const polities: YearPolity[] = []
  for (const { difference, values } of sides) {
    const next = mapSideOf(state, difference.polity, values, difference.territory)
    if (next === 'gone')
      refusals.push({ polity: difference.polity, name: difference.name, reason: null })
    else if (next !== 'same') polities.push(next)
  }
  const step = { kind: 'sync-map-with-cms', label }
  if (polities.length === 0 || state.editPolities(polities, step)) return refusals
  console.error('[Cartographer] the document refused the synchronisation whole: one by one')
  for (const next of polities)
    if (!state.editPolities([next], step))
      refusals.push({ polity: next.id, name: next.name, reason: null })
  return refusals
}

/**
 * Write the sides picked for a whole map, **in the CMS first**, polity after polity: one it refuses is kept for the end
 * and the others go on; the CMS gone or the session refused stops there. The map then takes, in one step, what every
 * polity the CMS accepted brings to it.
 * @param channel - the CMS
 * @param stateNow - reads the store's state
 * @param order - the differences, the sides picked, the step's name and the progress
 * @param order.differences
 * @param order.picks
 * @param order.label
 * @param order.onProgress
 * @returns how it ended
 */
export async function sendMapSync(
  channel: Pick<OfflineChannel, 'sync'>,
  stateNow: () => SyncState,
  { differences, picks, label, onProgress }: MapSyncOrder
): Promise<MapSyncOutcome> {
  const picked = differences.filter(({ polity }) => Object.keys(picks[polity] ?? {}).length > 0)
  const refusals: SyncRefusal[] = []
  const sides: MapSide[] = []
  let stopped: SyncFailure | null = null
  for (const [done, difference] of picked.entries()) {
    onProgress(done, picked.length)
    const writes = syncWrites(difference.rows, picks[difference.polity] ?? {})
    const failed = await writeCms(channel, stateNow().document, difference, writes.cms)
    if (failed === null) sides.push({ difference, values: writes.map })
    else if (failed !== 'devServerGone' && failed.kind === 'refused')
      refusals.push({ polity: difference.polity, name: difference.name, reason: failed.reason })
    else {
      stopped = failed === 'devServerGone' ? { kind: 'offline' } : failed
      break
    }
  }
  const refused = [...refusals, ...writeMap(stateNow(), sides, label)]
  for (const { name, reason } of refused)
    // The CMS declining a value is the author's to correct; the map refusing one is a defect
    if (reason === null) console.error(`[Cartographer] the map refused the values of ${name}`)
    else console.warn(`[Cartographer] the CMS refused ${name}: ${reason}`)
  const lost = new Set(refused.map(({ polity }) => polity))
  const written = sides.map(({ difference }) => difference.polity).filter((id) => !lost.has(id))
  return { refusals: refused, stopped, written: new Set(written) }
}
