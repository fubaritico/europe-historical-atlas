import { timelineSpanOf } from '@europe-historical-atlas/core/time/timelineScale'
import { TimelineRuler } from '@europe-historical-atlas/ui/components/TimelineRuler'

import type { Meta, StoryObj } from '@storybook/react-vite'

/** The sets of maps a story lays the ruler over: the published ones, the four of 1100 to 1400, two alone. */
const MAP_SETS = {
  'publiées (500, 1100–1400)': [500, 1100, 1200, 1300, 1400],
  '1100–1400': [1100, 1200, 1300, 1400],
  '1100 et 1200': [1100, 1200],
} as const

/** A set's name. */
type MapSet = keyof typeof MAP_SETS

/** What a story of the ruler sets: the maps it spans, and how wide it is. */
interface TimelineRulerArgs {
  /** The maps whose years it spans and marks. */
  maps: MapSet
  /** Its width, in pixels — fewer years are written on a narrow one. */
  width: number
}

/**
 * A ruler over a set of maps, in a cell of the frieze's row height.
 * @param args - the maps and the width
 * @param args.maps - the maps it spans
 * @param args.width - its width, in pixels
 * @returns the ruler in its cell
 */
function renderRuler({ maps, width }: TimelineRulerArgs) {
  const years = MAP_SETS[maps]
  const span = timelineSpanOf(years)
  if (span === null) return <p>Aucune carte.</p>
  return (
    // The frieze's ruler cell: the ruler is laid over a positioned box, 34 px tall (`interface.css`).
    <div style={{ position: 'relative', height: 34, width }}>
      <TimelineRuler span={span} mapYears={years} />
    </div>
  )
}

/**
 * The frieze's ruler (ATLAS-759): a graduation a decade, longer and darker a century, the century's year written above
 * it, a lozenge where a year has its map. Drawing only — the cursor (`Atlas/TimelineCursor`) says the year.
 */
const meta = {
  title: 'Atlas/TimelineRuler',
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  argTypes: {
    maps: { control: 'inline-radio', options: Object.keys(MAP_SETS) },
    width: { control: { type: 'range', min: 240, max: 1600, step: 20 } },
  },
  args: { maps: 'publiées (500, 1100–1400)', width: 1000 },
  render: renderRuler,
} satisfies Meta<TimelineRulerArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The ruler, driven by the controls. */
export const Playground: Story = {}

/** Each set of maps, wide, then the published ones on a phone's width. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {(Object.keys(MAP_SETS) as MapSet[]).map((maps) => (
        <div key={maps}>{renderRuler({ maps, width: 1000 })}</div>
      ))}
      {renderRuler({ maps: 'publiées (500, 1100–1400)', width: 300 })}
    </div>
  ),
}
