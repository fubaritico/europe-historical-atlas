import { useId, useMemo, useState } from 'react'
import { useStore } from 'zustand'

import { timelineSpanOf } from '@europe-historical-atlas/core/time/timelineScale'

import { useTranslation } from '../../hooks/useTranslation'
import { TimelineCursor } from '../TimelineCursor'
import { TimelineRuler } from '../TimelineRuler'

import { TIMELINE_MESSAGES } from './i18n'
import { TimelineBox } from './internal/TimelineBox'
import { TimelineToggle } from './internal/TimelineToggle'

import type { InterfaceSide } from '../../state/atlasStore'

/** What the frieze needs. */
export interface TimelineProps {
  /** The store, read for the years, the year shown and the year asked; written by the map the reader slides to. */
  side: InterfaceSide
  /** Whether it opens shown — hidden in the atlas (the dev, 2026-12-18); shown for a story that judges the box. */
  defaultOpen?: boolean
}

/**
 * The synchronoptic frieze, its box and its ruler only (ATLAS-759, the frieze's trial, the dev, 2026-12-18: « la boîte
 * de la frise … juste le coulissement »; the whole frieze is ATLAS-358). **Dressed as lot B's plate 15**
 * (`TimelineB.dc.html`): the frame in two rules with its four corner ornaments, the dark header « FRISE » beside the
 * ruler, the cursor's line on it. **Its parts are apart**, each a component of its own, for the frieze to take back:
 * the ruler (`TimelineRuler`), the cursor (`TimelineCursor`); the layers will sit under them, in the same columns.
 *
 * It stands in the bottom column, under the century, which it pushes up (the dev, 2026-11-24); **a button astride its
 * top edge shows and hides it** (the dev, 2026-12-18, the plate's « tout voir »). **Hidden at first** (the dev,
 * 2026-12-18): the button alone, the box sliding up when it is pressed and down when it is pressed again, the century
 * following it. The classes are the dressing's hooks (`ui/styles/interface.css`).
 * @param props - the store's interface side, and whether it opens shown
 * @param props.side - the store, read and asked
 * @param props.defaultOpen - whether it opens shown
 * @returns the frieze; nothing before the map has shown its first year
 */
export function Timeline({ side, defaultOpen = false }: Readonly<TimelineProps>) {
  // Store
  const years = useStore(side.facts, (state) => state.years)
  const shownYear = useStore(side.facts, (state) => state.shownYear)
  const requested = useStore(side.facts, (state) => state.requested)

  // Context
  const t = useTranslation(TIMELINE_MESSAGES)

  // Ids
  const boxId = useId()

  // State
  const [open, setOpen] = useState(defaultOpen)

  // Derived
  const span = useMemo(() => timelineSpanOf(years), [years])
  const year = requested?.year ?? shownYear

  // Handlers
  const handleToggle = (): void => {
    setOpen(!open)
  }

  // Render
  if (span === null || year === null) return null
  return (
    <div className="atlas-timeline" data-open={open}>
      <TimelineToggle
        open={open}
        controls={boxId}
        label={t(open ? 'hide' : 'show')}
        onToggle={handleToggle}
      />
      <TimelineBox
        id={boxId}
        label={t('label', { start: String(span.start), end: String(span.end) })}
        title={t('title')}
        open={open}
      >
        <TimelineRuler span={span} mapYears={years} />
        <TimelineCursor
          span={span}
          mapYears={years}
          year={year}
          busy={requested !== null}
          onChoose={side.requestYear}
        />
      </TimelineBox>
    </div>
  )
}
