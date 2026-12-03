import { SiteNetworks } from '@europe-historical-atlas/ui/components/SiteNetworks'

import type { Meta, StoryObj } from '@storybook/react-vite'

/**
 * The site's three networks in their round buttons — in the bar, its menu and the foot (ATLAS-614, ATLAS-616). Not
 * links yet: their addresses are not chosen.
 */
const meta = {
  title: 'Atlas/SiteNetworks',
  tags: ['autodocs'],
  render: () => <SiteNetworks />,
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/** The networks — they take no setting. */
export const Playground: Story = {}

/** The networks alone; the language comes from the toolbar. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => <SiteNetworks />,
}
