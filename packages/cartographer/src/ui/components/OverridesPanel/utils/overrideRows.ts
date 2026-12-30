import { BORDER_DISPLAY } from '@europe-historical-atlas/core/data/borderDisplay'
import { segmentKey } from '@europe-historical-atlas/core/data/borderOverrides'
import { relationBetween } from '@europe-historical-atlas/core/data/borderRelation'
import { isRingOpen, ringSegments } from '@europe-historical-atlas/core/data/outlines'

import type { BorderMessageKey } from '../../../i18n/border'
import type { Segment } from '@europe-historical-atlas/core/data/borderOverrides'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * `{Overrides}`' rows (`s13`, *Where every override lives*): every stretch and every pair the author
 * dressed, named, so each can be found and cleared — the one place they are all visible.
 *
 * **An orphaned stretch is listed, never dropped**: when no ring holds its segments any more (the anchors
 * under it were deleted), the style is still the author's decision, so it stays until `[Clear]` — `s13`,
 * *When an override goes stale*.
 */

/** One row of `{Overrides}`. */
export interface OverrideRow {
  /** A run override or a pair override. */
  kind: 'run' | 'pair'
  /** Its place in the document's list — what `[Clear]` takes. */
  index: number
  /** The hand it sets, or `null` when it states only a fact. */
  hand: string | null
  /** The ink it sets, `#rrggbb`, or `null` (CARTO-665). */
  color: string | null
  /** The weight it sets, or `null` (CARTO-665). */
  weight: number | null
  /** The opacity it sets, from `0` to `1`, or `null` (2026-12-08). */
  opacity: number | null
  /** Whether it is laid close up only, or `null` (2026-12-08). */
  closeUpOnly: boolean | null
  /** What it dresses: *"32 segments · Royaume de France – Royaume de Bourgogne"*, or *"whole border · …"*. */
  label: string
  /** Whom it separates, named — *"Royaume de France – Royaume de Bourgogne"* — the row's name (the dev, 2026-12-07). */
  between: string
  /**
   * The ink the line is drawn in: its own, or the rule's when it sets none — a row always shows a colour (the dev,
   * 2026-12-07: *"ça doit afficher la couleur même si c'est celle par défaut"*).
   */
  shownColor: string
  /** The stretch's segments, to dress it again from the edit dialog; empty for a pair. */
  segments: Segment[]
  /** The two territories of a pair override; `null` for a stretch. */
  pair: readonly [string, string] | null
  /** Whether no ring holds its segments any more. */
  orphaned: boolean
}

/**
 * The rule's ink for a line between territories (`data/borderDisplay`): the vassals' black between two of one lordship, the
 * states' cream otherwise, the frontier's brown against nobody — what the Cartographer draws when nothing is inked.
 * @param doc - the document
 * @param holders - the territories the line separates, in any order
 * @returns the ink, `#rrggbb`
 */
function ruleColour(doc: YearDocument, holders: readonly string[]): string {
  const [a, b] = holders
  if (a === undefined || b === undefined) return BORDER_DISPLAY.frontier.color
  const byId = new Map(doc.territories.map((territory) => [territory.id, territory]))
  const { relation } = relationBetween(a, b, byId)
  return relation === 'vassal' || relation === 'co-vassal'
    ? BORDER_DISPLAY.vassal.color
    : BORDER_DISPLAY.state.coreColor
}

/**
 * The consecutive segments of a run.
 * @param run - the run's anchors
 * @returns its segments, in order
 */
function segmentsOf(run: readonly number[]): Segment[] {
  const out: Segment[] = []
  for (let at = 0; at + 1 < run.length; at += 1) {
    const a = run[at]
    const b = run[at + 1]
    if (a !== undefined && b !== undefined) out.push([a, b])
  }
  return out
}

/**
 * Who holds each segment of the map: every territory whose rings walk it, in claim order — built once for all the rows,
 * where reading every ring again for each row froze the Cartographer once 62 stretches were pasted (2026-12-08).
 * @param doc - the document
 * @returns each walked segment's holders, by `segmentKey`
 */
function holdersBySegment(doc: YearDocument): Map<string, string[]> {
  const holders = new Map<string, string[]>()
  for (const claim of doc.claims)
    claim.rings.forEach((ring, position) => {
      for (const [a, b] of ringSegments(ring, isRingOpen(claim, position))) {
        const key = segmentKey(a, b)
        const here = holders.get(key)
        if (here === undefined) holders.set(key, [claim.territory])
        else if (!here.includes(claim.territory)) here.push(claim.territory)
      }
    })
  return holders
}

/**
 * Who holds a run's segments: every territory whose rings walk one of them.
 * @param order - every territory that claims, in claim order — read once for all the rows (review ARCH-002)
 * @param bySegment - each segment's holders, from {@link holdersBySegment}
 * @param run - the run's anchors
 * @returns the territories' ids, in claim order
 */
function holdersOf(
  order: readonly string[],
  bySegment: ReadonlyMap<string, readonly string[]>,
  run: readonly number[]
): string[] {
  const found = new Set<string>()
  for (const [a, b] of segmentsOf(run))
    for (const territory of bySegment.get(segmentKey(a, b)) ?? []) found.add(territory)
  return order.filter((territory) => found.has(territory))
}

/**
 * Every override of a document, as `{Overrides}` lists it: the stretches first, then the pairs.
 * @param doc - the document
 * @param t - the border vocabulary, in the page's language
 * @returns the rows
 */
export function overrideRows(doc: YearDocument, t: Translate<BorderMessageKey>): OverrideRow[] {
  const names = new Map(doc.territories.map((territory) => [territory.id, territory.name]))
  const nameOf = (id: string): string => names.get(id) ?? id
  const bySegment = doc.runs.length === 0 ? new Map<string, string[]>() : holdersBySegment(doc)
  const order = [...new Set(doc.claims.map((claim) => claim.territory))]
  const stretches = doc.runs.map((override, index): OverrideRow => {
    const holders = holdersOf(order, bySegment, override.run)
    const segments = override.run.length - 1
    const between = holders.length === 0 ? t('orphaned') : holders.map(nameOf).join(' – ')
    return {
      kind: 'run',
      index,
      hand: override.hand,
      color: override.color ?? null,
      weight: override.weight ?? null,
      opacity: override.opacity ?? null,
      closeUpOnly: override.closeUpOnly ?? null,
      label: t('stretch', { count: segments, between }),
      between,
      shownColor: override.color ?? ruleColour(doc, holders),
      segments: segmentsOf(override.run),
      pair: null,
      orphaned: holders.length === 0,
    }
  })
  const pairs = doc.pairs.map((override, index): OverrideRow => {
    const between = override.between.map(nameOf).join(' – ')
    return {
      kind: 'pair',
      index,
      hand: override.hand,
      color: override.color ?? null,
      weight: override.weight ?? null,
      opacity: override.opacity ?? null,
      closeUpOnly: override.closeUpOnly ?? null,
      label: t('wholeBorder', { between }),
      between,
      shownColor: override.color ?? ruleColour(doc, override.between),
      segments: [],
      pair: override.between,
      orphaned: false,
    }
  })
  return [...stretches, ...pairs]
}
