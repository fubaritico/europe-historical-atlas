import type { LineSelection } from './lineSelection'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'

/** What `{Line}` shows as chosen: the pattern, the ink and the weight in force for the scope. */
export interface DressingInForce {
  /** The pattern, `null` for the rule's. */
  hand: string | null
  /** Whether the stretch carries different patterns — then none reads as chosen. */
  mixed: boolean
  /** The ink, `null` for the rule's or a stretch of mixed inks (CARTO-665). */
  color: string | null
  /** The weight, `null` for the rule's or a stretch of mixed weights (CARTO-665). */
  weight: number | null
  /** The opacity in force, `null` for the rule's or mixed (2026-12-08). */
  opacity: number | null
  /** Whether it is laid close up only, `null` at every level or mixed (2026-12-08). */
  closeUpOnly: boolean | null
}

/**
 * The dressing in force for the scope chosen: the whole border's pair override, or the stretch's run overrides.
 * @param doc - the document
 * @param pair - the two territories the whole border runs between, or `null` when the scope is the stretch
 * @param selection - the stretch, as read
 * @returns what reads as chosen
 */
export function dressingInForce(
  doc: YearDocument,
  pair: readonly [string, string] | null,
  selection: LineSelection
): DressingInForce {
  if (pair === null)
    return {
      hand: selection.hand,
      mixed: selection.mixed,
      color: selection.color,
      weight: selection.weight,
      opacity: selection.opacity,
      closeUpOnly: selection.closeUpOnly,
    }
  return pairDressing(doc, pair)
}

/**
 * The dressing a pair's override holds, each field `null` where it sets none.
 * @param doc - the document
 * @param pair - the two territories
 * @returns what is in force on the whole border
 */
function pairDressing(doc: YearDocument, pair: readonly [string, string]): DressingInForce {
  const [a, b] = pair
  const entry = doc.pairs.find((each) => each.between.includes(a) && each.between.includes(b))
  if (entry === undefined)
    return {
      hand: null,
      mixed: false,
      color: null,
      weight: null,
      opacity: null,
      closeUpOnly: null,
    }
  return {
    hand: entry.hand,
    mixed: false,
    color: entry.color ?? null,
    weight: entry.weight ?? null,
    opacity: entry.opacity ?? null,
    closeUpOnly: entry.closeUpOnly ?? null,
  }
}
