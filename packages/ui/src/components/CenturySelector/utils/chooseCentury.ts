import type { InterfaceSide } from '../../../state/atlasStore'
import type { CenturyEntry } from '../centuryEntry'

/** What a choice needs to know. */
export interface CenturyChoiceContext {
  /** The store, asked for the year chosen. */
  readonly side: InterfaceSide
  /** The year the selector names: the one asked while its map loads, else the one on the map; `null` before the first. */
  readonly year: number | null
}

/**
 * Choose a century — by an arrow or in the list. Refused, and said in the console, when the century has no map; the
 * century already named asks nothing. **A choice made while a map loads is taken** (ATLAS-641, the dev, 2026-12-17:
 * « plus jamais de barre, quoi qu'on fasse »): the newest asked wins, the map before staying on screen until it is laid
 * — the one asked before is given up, never laid.
 * @param context - the store and the year named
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
  if (entry.year !== context.year) context.side.requestYear(entry.year)
  return true
}
