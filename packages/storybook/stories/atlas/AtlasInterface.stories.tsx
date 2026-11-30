import { AtlasInterface } from '@europe-historical-atlas/atlas/ui/components/AtlasInterface'

import { atlasSide } from '../support/atlasSide'
import {
  CUT_STEP,
  INTERFACE_ARGS,
  INTERFACE_ARG_TYPES,
  renderInterface,
} from '../support/interfaceStory'

import type { InterfaceArgs } from '../support/interfaceStory'
import type { Meta, StoryObj } from '@storybook/react-vite'

/**
 * The atlas's whole interface as the application mounts it beside the canvas (`ui/mountInterface`): the loading bar in
 * the middle, the century's selector at the bottom. The screen as a whole, as it grows: `Screens/Atlas`.
 */
const meta = {
  title: 'Atlas/AtlasInterface',
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: INTERFACE_ARG_TYPES,
  args: INTERFACE_ARGS,
  render: renderInterface,
} satisfies Meta<InterfaceArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The interface, driven by the controls. */
export const Playground: Story = {}

/** At rest, then while a map is made. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', height: '100vh' }}>
      <div style={{ position: 'relative' }}>
        <AtlasInterface side={atlasSide({ shownYear: 1100 })} />
      </div>
      <div style={{ position: 'relative' }}>
        <AtlasInterface
          side={atlasSide({ shownYear: 1100, loading: { label: CUT_STEP, percent: 29 } })}
        />
      </div>
    </div>
  ),
}
