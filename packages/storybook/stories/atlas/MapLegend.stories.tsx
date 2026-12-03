import { MapLegend } from '@europe-historical-atlas/ui/components/MapLegend'

import type { LegendEntry } from '@europe-historical-atlas/ui/components/MapLegend'
import type { Meta, StoryObj } from '@storybook/react-vite'

/** Every sign the map plants: the events' icons, then the cities' marks (the dev, 2026-12-03). */
const SIGNS: readonly LegendEntry[] = [
  { sign: { kind: 'event', icon: 'swords' }, term: 'Une bataille', line: 'Les épées croisées.' },
  { sign: { kind: 'event', icon: 'tower' }, term: 'Un siège, une prise', line: 'Le trébuchet.' },
  { sign: { kind: 'event', icon: 'oriflamme' }, term: 'Une conquête', line: 'L’oriflamme.' },
  { sign: { kind: 'event', icon: 'crown' }, term: 'Un avènement', line: 'La couronne.' },
  { sign: { kind: 'event', icon: 'tomb' }, term: 'Une mort', line: 'Le tombeau.' },
  { sign: { kind: 'event', icon: 'tiara' }, term: 'Un concile', line: 'La tiare et la crosse.' },
  { sign: { kind: 'event', icon: 'cathedral' }, term: 'Un évêché', line: 'La cathédrale.' },
  { sign: { kind: 'event', icon: 'pin' }, term: 'Un autre événement', line: 'L’épingle.' },
  {
    sign: { kind: 'city', importance: 'capital' },
    term: 'Une capitale',
    line: 'Un siège de pouvoir.',
  },
  {
    sign: { kind: 'city', importance: 'large-city' },
    term: 'Une grande ville',
    line: 'Son nom de loin.',
  },
  {
    sign: { kind: 'city', importance: 'city' },
    term: 'Une ville',
    line: 'Son nom se lit de près.',
  },
]

/** What a story of the legend sets: how many of the map's signs it lists. */
interface MapLegendArgs {
  /** How many entries, from the first. */
  count: number
}

/** The legend of the map's signs (ATLAS-616, plate 16): the map's own drawing of each, a term, a line. */
const meta = {
  title: 'Atlas/MapLegend',
  tags: ['autodocs'],
  argTypes: { count: { control: { type: 'range', min: 0, max: SIGNS.length, step: 1 } } },
  args: { count: SIGNS.length },
  render: ({ count }) => (
    <div style={{ maxWidth: 960 }}>
      <MapLegend entries={SIGNS.slice(0, count)} />
    </div>
  ),
} satisfies Meta<MapLegendArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The legend, driven by the controls. */
export const Playground: Story = {}

/** The legend, whole — eleven signs, the last row half full — and the events' icons alone. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem', maxWidth: 960 }}>
      <MapLegend entries={SIGNS} />
      <MapLegend entries={SIGNS.slice(0, 8)} />
    </div>
  ),
}
