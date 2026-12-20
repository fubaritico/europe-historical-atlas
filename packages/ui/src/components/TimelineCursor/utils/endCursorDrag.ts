import { mapYearAt } from '@europe-historical-atlas/core/data/mapOfDate'
import { fractionOfYear } from '@europe-historical-atlas/core/time/timelineScale'

import { markDragging } from './markDragging'
import { placeCursor } from './placeCursor'

import type { CursorDragState } from './followPointer'
import type { TimelineSpan } from '@europe-historical-atlas/core/time/timelineScale'

/** What ending a drag reads and moves. */
export interface CursorDragEnd {
  /** The drag, its pointer let go here. */
  readonly drag: CursorDragState
  /** The years that have a map. */
  readonly mapYears: readonly number[]
  /** The year of the map named. */
  readonly year: number
  /** The years the ruler spans. */
  readonly span: TimelineSpan
  /** The cursor's line; nothing is moved before it is mounted. */
  readonly line: HTMLElement | null
}

/**
 * End a drag — released, given up, or the window left (Copilot's review of PR #8): the pointer let go, the line no longer
 * marked as dragged. A date that does not show the map named — before the first map (`mapOfDate`: the dev's call), or on
 * a map that failed during the drag — gives the cursor back to that map (Copilot's review of PR #5).
 * @param end - the drag, the maps, the year named, the span and the line
 * @returns where the cursor rests — its date and the map it shows — or `null` when it went back to the map named
 */
export function endCursorDrag(end: CursorDragEnd): { date: number; year: number } | null {
  const { drag, mapYears, year, span, line } = end
  drag.pointer = null
  markDragging(line, false)
  const shows = mapYearAt(drag.date, mapYears)
  if (shows !== year) placeCursor(line, fractionOfYear(span, year))
  return shows === year ? { date: drag.date, year } : null
}
