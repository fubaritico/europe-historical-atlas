import { mapYearAt } from '@europe-historical-atlas/core/data/mapOfDate'
import { yearAtFraction } from '@europe-historical-atlas/core/time/timelineScale'

import { placeCursor } from './placeCursor'
import { pointerFraction } from './pointerFraction'

import type { TimelineSpan } from '@europe-historical-atlas/core/time/timelineScale'

/** A drag's state, kept across its moves. */
export interface CursorDragState {
  /** The pointer that holds the cursor, `null` when none does. */
  pointer: number | null
  /** The date under the cursor. */
  date: number
  /** The year of the last map asked — or named when the drag began. */
  chosen: number
}

/** What following the pointer reads and moves. */
export interface FollowContext {
  /** The years the ruler spans. */
  readonly span: TimelineSpan
  /** The years that have a map. */
  readonly mapYears: readonly number[]
  /** Ask for a map. */
  readonly onChoose: (year: number) => void
  /** The track the pointer is read against. */
  readonly track: HTMLElement | null
  /** The cursor's line. */
  readonly line: HTMLElement | null
  /** The drag's state, written. */
  readonly drag: CursorDragState
}

/**
 * Move the cursor under the pointer, and ask for the map of its date when that map changed — once a map, however many
 * moves stay in its years.
 * @param context - the span, the maps, the choice, the two elements and the drag's state
 * @param clientX - the pointer, in CSS pixels from the viewport's left edge
 * @returns whether a place could be read — never on a track not mounted or of no width
 */
export function followPointer(context: FollowContext, clientX: number): boolean {
  const box = context.track?.getBoundingClientRect()
  const fraction = box === undefined ? null : pointerFraction(clientX, box)
  if (fraction === null) return false
  placeCursor(context.line, fraction)
  context.drag.date = yearAtFraction(context.span, fraction)
  const map = mapYearAt(context.drag.date, context.mapYears)
  if (map !== null && map !== context.drag.chosen) {
    context.drag.chosen = map
    context.onChoose(map)
  }
  return true
}
