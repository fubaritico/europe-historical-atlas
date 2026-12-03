import { AnchorLink } from '@europe-historical-atlas/ui/components/AnchorLink'
import { SiteFooter } from '@europe-historical-atlas/ui/components/SiteFooter'

import type { Meta, StoryObj } from '@storybook/react-vite'

/**
 * The site's foot (ATLAS-616, plates 16 to 18): a frieze, the atlas's name, the links to the Sources and About pages,
 * the three networks. Its links are plain here (`AnchorLink`); the site hands the router's. Lot B's licence line is
 * left out until the dev states one. Under 640 px its pieces stack, centred.
 */
const meta = {
  title: 'Atlas/SiteFooter',
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  render: () => <SiteFooter link={AnchorLink} />,
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/** The foot — it takes no setting but its link. */
export const Playground: Story = {}

/** The foot at a page's width, and at a phone's. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>
      <SiteFooter link={AnchorLink} />
      <div style={{ maxWidth: 414 }}>
        <SiteFooter link={AnchorLink} />
      </div>
    </div>
  ),
}
