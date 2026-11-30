import type { InterfaceSide } from '../../../../state/atlasStore'
import type { CenturyEntry } from '../centuryEntry'

/** What a choice needs to know. */
export interface CenturyChoiceContext {
  /** The store, asked for the year chosen. */
  readonly side: InterfaceSide
  /** The year on the map now, `null` before the first. */
  readonly shownYear: number | null
  /** Whether a map is loading — every choice is refused until it is drawn. */
  readonly busy: boolean
}

/**
 * Choose a century — by an arrow or in the list. Refused, and said in the console, when the century has no map or a
 * map is loading, so two changes of map never overlap (the rule of the temporary row of years it replaced, ATLAS-333); the century already shown
 * asks nothing.
 * @param context - the store, the year shown and whether a map is loading
 * @param entry - the century chosen, `null` or `undefined` when there is none
 * @returns `true` when the choice was taken, so the list may close
 */
export function chooseCentury(
  context: CenturyChoiceContext,
  entry: CenturyEntry | null | undefined
): boolean {
  if (entry?.year === null || entry?.year === undefined) {
    console.warn('[atlas] no map for that century: the choice is refused')
    return false
  }
  if (context.busy) {
    console.warn(`[atlas] a map is loading: the choice of ${String(entry.year)} is refused`)
    return false
  }
  if (entry.year !== context.shownYear) context.side.requestYear(entry.year)
  return true
}
