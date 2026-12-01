import { AtlasLogo } from '@europe-historical-atlas/atlas/ui/components/AtlasLogo'

import type { AtlasLogoTone } from '@europe-historical-atlas/atlas/ui/components/AtlasLogo'
import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of the logo sets: its tone, ring, size and motion. */
interface AtlasLogoArgs {
  /** Its tone. */
  tone: AtlasLogoTone
  /** Whether it has an inner ring. */
  ring: boolean
  /** Whether it is the large one. */
  large: boolean
  /** Whether its Λ turns on itself. */
  animated: boolean
}

/**
 * The atlas's logo (2026-12-01): its Λ in a domed medallion — still, or its letter turning on itself with a little
 * inertia, the medallion never moving.
 */
const meta = {
  title: 'Atlas/AtlasLogo',
  tags: ['autodocs'],
  argTypes: {
    tone: { control: 'inline-radio', options: ['sombre', 'clair'] },
    ring: { control: 'boolean' },
    large: { control: 'boolean' },
    animated: { control: 'boolean' },
  },
  args: { tone: 'sombre', ring: false, large: true, animated: true },
  render: (args) => <AtlasLogo {...args} />,
} satisfies Meta<AtlasLogoArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The logo, driven by the controls. */
export const Playground: Story = {}

/** Both tones, still and turning, small and large. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', gap: '2rem', alignItems: 'center' }}>
      <AtlasLogo tone="sombre" />
      <AtlasLogo tone="sombre" large />
      <AtlasLogo tone="sombre" large animated />
      <AtlasLogo tone="clair" ring />
      <AtlasLogo tone="clair" large animated />
    </div>
  ),
}
