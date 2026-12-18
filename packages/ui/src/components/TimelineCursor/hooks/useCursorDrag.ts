import { useLayoutEffect, useRef, useState } from 'react'

import { mapYearAt } from '@europe-historical-atlas/core/data/mapOfDate'
import { fractionOfYear } from '@europe-historical-atlas/core/time/timelineScale'

import { followPointer } from '../utils/followPointer'
import { markDragging } from '../utils/markDragging'
import { placeCursor } from '../utils/placeCursor'

import type { CursorDragState } from '../utils/followPointer'
import type { TimelineSpan } from '@europe-historical-atlas/core/time/timelineScale'
import type { PointerEvent, RefObject } from 'react'

/** What the drag needs. */
export interface CursorDragOptions {
  /** The years the ruler spans. */
  readonly span: TimelineSpan
  /** The years that have a map. */
  readonly mapYears: readonly number[]
  /** The year of the map named — asked while it loads, else shown. */
  readonly year: number
  /** Ask for a map. */
  readonly onChoose: (year: number) => void
  /** The track the pointer is read against — the slider. */
  readonly track: RefObject<HTMLElement | null>
  /** The cursor's line, moved under the pointer during a drag. */
  readonly line: RefObject<HTMLElement | null>
}

/** The drag's handlers, for the track. */
export interface CursorDrag {
  /** A press: the cursor jumps under the pointer and the drag starts. */
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void
  /** A move: the cursor follows, while pressed. */
  readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void
  /** The release, or the drag given up: the cursor stays on the date it was left on. */
  readonly onPointerUp: (event: PointerEvent<HTMLElement>) => void
}

/** Where a drag left the cursor: its date, and the map that date shows. */
interface CursorRest {
  /** The date. */
  readonly date: number
  /** The year of the map it shows. */
  readonly year: number
}

/**
 * The cursor's drag (ATLAS-759, the frieze's trial): **the map follows during the drag** (the dev, 2026-12-18) — each
 * time the pointer enters another map's years, that map is asked; a map asked while another loads overtakes it
 * (ATLAS-641). A date shows the latest map at or before it (`core/data/mapOfDate`, the dev, 2026-11-08).
 *
 * **The line is moved by hand during the drag, never through React** (`rules/troubleshooting.md`: per-frame state goes
 * through no component): its `left` is written on each move (`utils/placeCursor`), and at rest only by the layout
 * effect — on the date it was left on while the map named is still the one it showed; **forgotten as soon as the map
 * named changes** (a key, the century's selector, a map that failed), and the cursor is on that map's own year — never
 * back on an old date when the map it showed comes back later (review ARCH-001, QUAL-001).
 * @param options - the span, the maps, the year named, the choice and the two elements
 * @param options.span - the years the ruler spans
 * @param options.mapYears - the years that have a map
 * @param options.year - the year of the map named
 * @param options.onChoose - ask for a map
 * @param options.track - the track the pointer is read against
 * @param options.line - the cursor's line
 * @returns the track's handlers
 */
export function useCursorDrag({
  span,
  mapYears,
  year,
  onChoose,
  track,
  line,
}: CursorDragOptions): CursorDrag {
  // Refs
  const drag = useRef<CursorDragState>({ pointer: null, date: year, chosen: year })

  // State
  const [rest, setRest] = useState<CursorRest | null>(null)
  // Another map named since the drag: its date is forgotten (React's adjusting of a state to a changed prop).
  if (rest !== null && rest.year !== year) setRest(null)

  // Derived
  const shownDate = rest !== null && rest.year === year ? rest.date : year

  // Handlers
  const follow = (clientX: number): boolean =>
    followPointer(
      { span, mapYears, onChoose, track: track.current, line: line.current, drag: drag.current },
      clientX
    )
  const onPointerDown = (event: PointerEvent<HTMLElement>): void => {
    // One pointer drags: a second finger is ignored until the first is lifted (Copilot's review of PR #5).
    if (event.button !== 0 || drag.current.pointer !== null) return
    drag.current = { pointer: null, date: shownDate, chosen: year }
    // The line follows the pointer at once, never gliding behind it.
    markDragging(line.current, true)
    // Said once a press, never at each move (`rules/error-handling.md`): a track not laid out cannot be read.
    if (!follow(event.clientX)) {
      markDragging(line.current, false)
      console.warn('[atlas] the frieze has no width on screen: the cursor cannot be placed')
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current.pointer = event.pointerId
  }
  const onPointerUp = (event: PointerEvent<HTMLElement>): void => {
    if (drag.current.pointer !== event.pointerId) return
    drag.current.pointer = null
    markDragging(line.current, false)
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId)
    // A date that does not show the map named — before the first map (`mapOfDate`: the dev's call), or on a map that
    // failed during the drag — gives the cursor back to that map (Copilot's review of PR #5).
    const shows = mapYearAt(drag.current.date, mapYears)
    if (shows !== year) placeCursor(line.current, fractionOfYear(span, year))
    setRest(shows === year ? { date: drag.current.date, year } : null)
  }

  // Effects
  useLayoutEffect(() => {
    if (drag.current.pointer === null) placeCursor(line.current, fractionOfYear(span, shownDate))
  }, [line, span, shownDate])

  // Return
  return {
    onPointerDown,
    onPointerMove: (event) => {
      if (drag.current.pointer === event.pointerId) follow(event.clientX)
    },
    onPointerUp,
  }
}
