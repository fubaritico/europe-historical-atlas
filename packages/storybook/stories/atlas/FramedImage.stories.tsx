import { FramedImage } from '@europe-historical-atlas/ui/components/FramedImage'

import { MAP_STILLS } from '../support/mapStills'

import type { MapStill } from '../support/mapStills'
import type { Meta, StoryObj } from '@storybook/react-vite'

/** The stills a framed picture can show — the map's, not the bare parchment. */
const PICTURES = (Object.keys(MAP_STILLS) as MapStill[]).filter((still) => still !== 'none')

/** What a story of a framed picture sets: which still. */
interface FramedImageArgs {
  /** The still shown. */
  still: MapStill
}

/** A picture in the atlas's frame « Entrelacs » (ATLAS-616, plate 16's still of the map), cut to 16 by 8. */
const meta = {
  title: 'Atlas/FramedImage',
  tags: ['autodocs'],
  argTypes: { still: { control: 'select', options: PICTURES } },
  args: { still: 'map-1100' },
  render: ({ still }) => (
    <div style={{ maxWidth: 940 }}>
      <FramedImage src={`./${still}.jpg`} alt={MAP_STILLS[still]} />
    </div>
  ),
} satisfies Meta<FramedImageArgs>

export default meta
type Story = StoryObj<typeof meta>

/** A framed picture, driven by the controls. */
export const Playground: Story = {}

/** The page's width and a narrow one: the frame follows, the picture keeps its proportion. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <div style={{ maxWidth: 940 }}>
        <FramedImage src="./map-1100.jpg" alt={MAP_STILLS['map-1100']} />
      </div>
      <div style={{ maxWidth: 360 }}>
        <FramedImage src="./map-1100.jpg" alt={MAP_STILLS['map-1100']} />
      </div>
    </div>
  ),
}
