import { fn } from 'storybook/test'

import { timelineSpanOf } from '@europe-historical-atlas/core/time/timelineScale'
import { TimelineCursor } from '@europe-historical-atlas/ui/components/TimelineCursor'
import { TimelineRuler } from '@europe-historical-atlas/ui/components/TimelineRuler'

import type { Meta, StoryObj } from '@storybook/react-vite'

/** The maps published on 2026-12-18. */
const PUBLISHED_YEARS = [500, 1100, 1200, 1300, 1400] as const

/** A published map's year. */
type PublishedYear = (typeof PUBLISHED_YEARS)[number]

/** The ruler's span over them: 500 to 1500. */
const SPAN = timelineSpanOf(PUBLISHED_YEARS)

/** What a story of the cursor sets: the map it names, whether that map loads, and what a choice does. */
interface TimelineCursorArgs {
  /** The year of the map named. */
  year: PublishedYear
  /** Whether that map is loading. */
  busy: boolean
  /** Ask for a map — logged in the Actions panel; nothing moves the cursor here. */
  onChoose: (year: number) => void
}

/**
 * A cursor over the ruler of the published maps, in a cell of the frieze's row height.
 * @param args - the year named, whether it loads, the choice
 * @param args.year - the year of the map named
 * @param args.busy - whether that map loads
 * @param args.onChoose - ask for a map
 * @returns the cursor on its ruler
 */
function renderCursor({ year, busy, onChoose }: TimelineCursorArgs) {
  if (SPAN === null) return <p>Aucune carte.</p>
  return (
    // The frieze's ruler cell: the ruler and the cursor are laid over a positioned box, 34 px tall (`interface.css`).
    <div style={{ position: 'relative', height: 34, width: 1000 }}>
      <TimelineRuler span={SPAN} mapYears={PUBLISHED_YEARS} />
      <TimelineCursor
        span={SPAN}
        mapYears={PUBLISHED_YEARS}
        year={year}
        busy={busy}
        onChoose={onChoose}
      />
    </div>
  )
}

/**
 * The frieze's cursor (ATLAS-759): the year's line and its triangle on the ruler, a slider over it — pressed anywhere
 * it asks the map there, dragged it asks each map it enters, its keys go from map to map. Shown on its ruler; the
 * year asked is logged, never drawn here.
 */
const meta = {
  title: 'Atlas/TimelineCursor',
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: {
    year: { control: 'inline-radio', options: [...PUBLISHED_YEARS] },
    busy: { control: 'boolean' },
  },
  args: { year: 1100, busy: false, onChoose: fn() },
  render: renderCursor,
} satisfies Meta<TimelineCursorArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The cursor, driven by the controls. */
export const Playground: Story = {}

/** On the first map, a middle one, the last, and on a map that loads. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: ({ onChoose }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {([500, 1200, 1400] as const).map((year) => (
        <div key={year}>{renderCursor({ year, busy: false, onChoose })}</div>
      ))}
      {renderCursor({ year: 1300, busy: true, onChoose })}
    </div>
  ),
}
