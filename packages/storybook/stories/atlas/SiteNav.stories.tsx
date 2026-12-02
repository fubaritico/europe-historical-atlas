import { AnchorLink } from '@europe-historical-atlas/ui/components/AnchorLink'
import { SiteNav } from '@europe-historical-atlas/ui/components/SiteNav'

import type { SitePage } from '@europe-historical-atlas/ui/components/SiteNav'
import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of the bar sets: the page the reader is on. */
interface SiteNavArgs {
  /** The page the reader is on, underlined. */
  current: SitePage
}

/**
 * The site's bar (ATLAS-614), lot B's « barre du site » unfolded (plate 19): the atlas's Λ and name, an ornament, the
 * three pages, links — the one the reader is on underlined —, a rule, the three networks. Its links are plain here,
 * as on the atlas's page (`AnchorLink`); the site hands it the router's.
 */
const meta = {
  title: 'Atlas/SiteNav',
  tags: ['autodocs'],
  argTypes: {
    current: { control: 'inline-radio', options: ['atlas', 'sources', 'about'] },
  },
  args: { current: 'atlas' },
  render: (args) => <SiteNav {...args} link={AnchorLink} />,
} satisfies Meta<SiteNavArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The bar, driven by the controls. */
export const Playground: Story = {}

/** The bar on each of its three pages. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: '2rem', alignItems: 'flex-start' }}
    >
      <SiteNav current="atlas" link={AnchorLink} />
      <SiteNav current="sources" link={AnchorLink} />
      <SiteNav current="about" link={AnchorLink} />
    </div>
  ),
}
