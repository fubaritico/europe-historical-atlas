import { coveringRun } from '@europe-historical-atlas/core/data/borderOverrides'

import type { Segment } from '@europe-historical-atlas/core/data/borderOverrides'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'

/**
 * What an override being edited carries now, read from the document at each render — the edit dialog of
 * `{Overrides}` names the override by what it dresses, never by its place in the list: dressing a stretch again
 * rewrites the runs, and the place moves (`core/data/borderOverrides.dressSegments`).
 */

/** What is edited: a stretch's segments, or a pair. */
export interface EditedLine {
  /** The stretch's segments; empty for a pair. */
  segments: readonly Segment[]
  /** The pair's two polities; `null` for a stretch. */
  pair: readonly [string, string] | null
  /** Whom it separates, named — the history's name for each gesture. */
  between: string
  /** What it dresses, in words — the dialog's title. */
  label: string
}

/** The dressing in force. */
export interface LineDressing {
  /** The pattern, `null` for the rule's or a stretch of mixed patterns. */
  hand: string | null
  /** Whether the stretch's segments carry different patterns. */
  mixed: boolean
  /** The ink, `null` for the rule's or mixed. */
  color: string | null
  /** The weight, `null` for the rule's or mixed. */
  weight: number | null
}

// The one value every segment carries, or `null` when they differ or none carries one.
const alike = <T>(values: readonly T[]): T | null => {
  const set = new Set(values)
  const [single] = set
  return set.size === 1 ? (single ?? null) : null
}

/**
 * The dressing in force on what is edited: the pair's override, or what covers each of the stretch's segments.
 * @param doc - the document
 * @param line - the stretch or the pair
 * @returns the pattern, the ink and the weight in force
 */
export function lineDressing(doc: YearDocument, line: EditedLine): LineDressing {
  if (line.pair !== null) {
    const [a, b] = line.pair
    const entry = doc.pairs.find((each) => each.between.includes(a) && each.between.includes(b))
    return {
      hand: entry?.hand ?? null,
      mixed: false,
      color: entry?.color ?? null,
      weight: entry?.weight ?? null,
    }
  }
  const runs = line.segments.map(([a, b]) => doc.runs[coveringRun(doc, a, b)])
  const hands = new Set(runs.map((run) => run?.hand ?? null))
  const mixed = hands.size > 1
  return {
    hand: mixed ? null : alike(runs.map((run) => run?.hand ?? null)),
    mixed,
    color: alike(runs.map((run) => run?.color ?? null)),
    weight: alike(runs.map((run) => run?.weight ?? null)),
  }
}
