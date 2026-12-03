import { MapLegend } from '@europe-historical-atlas/ui/components/MapLegend'

import type { LegendEntry } from '@europe-historical-atlas/ui/components/MapLegend'
import type { Meta, StoryObj } from '@storybook/react-vite'

/** Plate 16's four signs. */
const PLATE_16: readonly LegendEntry[] = [
  { glyph: 'swords', term: 'Épées croisées', line: 'Une bataille, un siège.' },
  { glyph: 'cross', term: 'La croix', line: 'Un concile, une fondation, un sacre.' },
  { glyph: 'rings', term: 'Le double cercle', line: 'Une capitale, un siège de pouvoir.' },
  { glyph: 'house', term: 'La maison', line: 'Une ville ; son nom se lit de près.' },
]

/** What a story of the legend sets: how many of plate 16's signs it lists. */
interface MapLegendArgs {
  /** How many entries, from the first. */
  count: number
}

/** The legend of the map's signs (ATLAS-616, plate 16): a round dark mark with its glyph, a term, a line. */
const meta = {
  title: 'Atlas/MapLegend',
  tags: ['autodocs'],
  argTypes: { count: { control: { type: 'range', min: 0, max: 4, step: 1 } } },
  args: { count: 4 },
  render: ({ count }) => (
    <div style={{ maxWidth: 960 }}>
      <MapLegend entries={PLATE_16.slice(0, count)} />
    </div>
  ),
} satisfies Meta<MapLegendArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The legend, driven by the controls. */
export const Playground: Story = {}

/** Plate 16's legend, whole, and an odd count — the last row half full. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem', maxWidth: 960 }}>
      <MapLegend entries={PLATE_16} />
      <MapLegend entries={PLATE_16.slice(0, 3)} />
    </div>
  ),
}
