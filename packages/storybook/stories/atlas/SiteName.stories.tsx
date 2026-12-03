import { AtlasText } from '@europe-historical-atlas/ui/components/AtlasText'
import { SiteName } from '@europe-historical-atlas/ui/components/SiteName'

import type { Meta, StoryObj } from '@storybook/react-vite'

/**
 * The atlas's name (ATLAS-616): drawn with lot B's « λ », read plainly by a screen reader. Its look is its place's — the
 * bar's (`atlas-site__name`), the foot's (the `signature` text role).
 */
const meta = {
  title: 'Atlas/SiteName',
  tags: ['autodocs'],
  render: () => <SiteName className="atlas-site__name" />,
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/** The name as the bar sets it — it takes no setting but its place's class. */
export const Playground: Story = {}

/** The name in the bar's style, and in the foot's. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <SiteName className="atlas-site__name" />
      <AtlasText variant="signature">
        <SiteName />
      </AtlasText>
    </div>
  ),
}
