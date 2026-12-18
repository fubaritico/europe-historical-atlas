import { Timeline } from '@europe-historical-atlas/ui/components/Timeline'

import { atlasSide } from '../support/atlasSide'

import type { Meta, StoryObj } from '@storybook/react-vite'

/** The maps published on 2026-12-18 — 500, then 1100 to 1400 — that the frieze's trial slides across. */
const PUBLISHED_YEARS = [500, 1100, 1200, 1300, 1400] as const

/** A published map's year. */
type PublishedYear = (typeof PUBLISHED_YEARS)[number]

/** What a story of the frieze sets: whether it opens shown, the map shown, and whether another is being made. */
interface TimelineArgs {
  /** Whether the frieze opens shown — hidden in the atlas, its button alone. */
  open: boolean
  /** The year of the map shown. */
  shownYear: PublishedYear
  /** The year of a map being made, or none. */
  requestedYear: PublishedYear | 'aucune'
}

/**
 * A frieze over the published maps.
 * @param args - whether it opens shown, the map shown, the map being made
 * @param args.open - whether it opens shown
 * @param args.shownYear - the year of the map shown
 * @param args.requestedYear - the year of the map being made, or none
 * @returns the frieze
 */
function renderTimeline({ open, shownYear, requestedYear }: TimelineArgs) {
  return (
    <Timeline
      defaultOpen={open}
      side={atlasSide({
        years: [...PUBLISHED_YEARS],
        shownYear,
        requested: requestedYear === 'aucune' ? null : { year: requestedYear, serial: 1 },
      })}
    />
  )
}

/**
 * The synchronoptic frieze, its box and its ruler only (ATLAS-759, the frieze's trial; the whole frieze is ATLAS-358):
 * the frame « Carrés aux angles », « FRISE », the ruler over the maps' centuries, a lozenge where a year has its map,
 * the cursor on the map named. **Hidden at first**: the button « voir la frise » slides it up, « cacher la frise » down.
 * Sliding the cursor or pressing its keys asks the store for a map; nothing draws it here.
 */
const meta = {
  title: 'Atlas/Timeline',
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    open: { control: 'boolean' },
    shownYear: { control: 'inline-radio', options: [...PUBLISHED_YEARS] },
    requestedYear: { control: 'inline-radio', options: ['aucune', ...PUBLISHED_YEARS] },
  },
  args: { open: true, shownYear: 1100, requestedYear: 'aucune' },
  decorators: [
    (Story) => (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem 0' }}>
        <Story />
      </div>
    ),
  ],
  // `key`: the frieze reads `open` once, at its first render — a new one for each value of the control.
  render: (args) => <div key={String(args.open)}>{renderTimeline(args)}</div>,
} satisfies Meta<TimelineArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The frieze, driven by the controls. */
export const Playground: Story = {}

/** Hidden, then shown on the first map, a middle one, the last, and with a map being made. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem', alignItems: 'center' }}>
      {renderTimeline({ open: false, shownYear: 1100, requestedYear: 'aucune' })}
      {([500, 1200, 1400] as const).map((year) => (
        <div key={year}>
          {renderTimeline({ open: true, shownYear: year, requestedYear: 'aucune' })}
        </div>
      ))}
      {renderTimeline({ open: true, shownYear: 1100, requestedYear: 1300 })}
    </div>
  ),
}
