import { useRef } from 'react'

import { useTranslation } from '../../hooks/useTranslation'
import { stopModifiedKey } from '../../utils/stopModifiedKey'

import { useCursorDrag } from './hooks/useCursorDrag'
import { TIMELINE_CURSOR_MESSAGES } from './i18n'
import { cursorKeyTarget } from './utils/cursorKeyTarget'

import type { TimelineSpan } from '@europe-historical-atlas/core/time/timelineScale'
import type { KeyboardEvent } from 'react'

/** What the cursor needs. */
export interface TimelineCursorProps {
  /** The years the ruler spans. */
  span: TimelineSpan
  /** The years that have a map. */
  mapYears: readonly number[]
  /** The year of the map named: the one asked while it loads, else the one shown. */
  year: number
  /** Whether that map is loading. */
  busy: boolean
  /** Ask for a map — the reader's choice. */
  onChoose: (year: number) => void
}

/**
 * The frieze's cursor (ATLAS-759, the frieze's trial; lot B, plate 15: the year's line and its triangle on the ruler's
 * edge): a slider over the whole ruler — pressed anywhere, the cursor jumps there; dragged, **the map follows**, each
 * map asked as the pointer enters its years (`hooks/useCursorDrag`). From the keyboard it goes from map to map
 * (`utils/cursorKeyTarget`); a key it takes stops there, kept from the map's camera. **Its bounds for a screen reader
 * are the first and the last map** — the values it can name — not the ruler's wider span (Copilot's review of PR #5).
 * @param props - the span, the maps, the year named, whether it loads, and the choice
 * @param props.span - the years the ruler spans
 * @param props.mapYears - the years that have a map
 * @param props.year - the year of the map named
 * @param props.busy - whether that map is loading
 * @param props.onChoose - ask for a map
 * @returns the cursor and its track
 */
export function TimelineCursor({
  span,
  mapYears,
  year,
  busy,
  onChoose,
}: Readonly<TimelineCursorProps>) {
  // Context
  const t = useTranslation(TIMELINE_CURSOR_MESSAGES)

  // Refs
  const track = useRef<HTMLDivElement | null>(null)
  const line = useRef<HTMLSpanElement | null>(null)

  // State
  const { onPointerDown, onPointerMove, onPointerUp } = useCursorDrag({
    span,
    mapYears,
    year,
    onChoose,
    track,
    line,
  })

  // Handlers
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    // A modified key is the browser's: its default kept, kept from the map's camera too (Copilot, PR #8).
    if (stopModifiedKey(event)) return
    const action = cursorKeyTarget(event.key, year, mapYears)
    if (action.kind === 'ignore') return
    // A key of the cursor stops here — the map's camera reads the same arrows (review A11Y-003 of ATLAS-522).
    event.stopPropagation()
    event.preventDefault()
    if (action.kind === 'stay') return
    onChoose(action.year)
  }

  // Render
  return (
    <div
      ref={track}
      role="slider"
      tabIndex={0}
      aria-label={t('label')}
      aria-valuemin={Math.min(...mapYears)}
      aria-valuemax={Math.max(...mapYears)}
      aria-valuenow={year}
      aria-valuetext={t(busy ? 'loading' : 'value', { year: String(year) })}
      aria-busy={busy}
      className="atlas-timeline-cursor"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
    >
      <span ref={line} className="atlas-timeline-cursor__line" aria-hidden="true" />
    </div>
  )
}
