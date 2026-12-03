import { AtlasLogo } from '@europe-historical-atlas/ui/components/AtlasLogo'

import type {
  AtlasLogoMotion,
  AtlasLogoTone,
  AtlasLogoVariant,
} from '@europe-historical-atlas/ui/components/AtlasLogo'
import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of the logo sets: its tone, ring, size and motion. */
interface AtlasLogoArgs {
  /** Its tone. */
  tone: AtlasLogoTone
  /** How it is drawn: the dev's medallion, or lot B's pastille. */
  variant: AtlasLogoVariant
  /** Whether it has an inner ring. */
  ring: boolean
  /** Whether it is the large one. */
  large: boolean
  /** Whether its Λ turns on itself. */
  animated: boolean
  /** How it turns: as a medal, with a rest, or without one. */
  motion: AtlasLogoMotion
  /** How long one turn lasts, in seconds. */
  turnSeconds: number
}

/**
 * The atlas's logo (2026-12-01): its Λ in a domed medallion — still, or its letter turning on itself, the medallion
 * never moving: as a medal, with a little inertia and a rest, or spinning without one (the loading screen, ATLAS-523),
 * at the pace it is given.
 */
const meta = {
  title: 'Atlas/AtlasLogo',
  tags: ['autodocs'],
  argTypes: {
    tone: { control: 'inline-radio', options: ['sombre', 'clair'] },
    variant: { control: 'inline-radio', options: ['medallion', 'pastille'] },
    ring: { control: 'boolean' },
    large: { control: 'boolean' },
    animated: { control: 'boolean' },
    motion: { control: 'inline-radio', options: ['medal', 'spin'] },
    turnSeconds: { control: { type: 'range', min: 0.5, max: 8, step: 0.1 } },
  },
  args: {
    tone: 'sombre',
    variant: 'medallion',
    ring: false,
    large: true,
    animated: true,
    motion: 'medal',
    turnSeconds: 3.2,
  },
  render: (args) => <AtlasLogo {...args} />,
} satisfies Meta<AtlasLogoArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The logo, driven by the controls. */
export const Playground: Story = {}

/** Both tones, still, turning as a medal and spinning, small and large. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', gap: '2rem', alignItems: 'center' }}>
      <AtlasLogo tone="sombre" />
      <AtlasLogo tone="sombre" large />
      <AtlasLogo tone="sombre" large animated />
      <AtlasLogo tone="clair" ring />
      <AtlasLogo tone="clair" large animated />
      <AtlasLogo tone="sombre" ring large animated motion="spin" />
      <AtlasLogo
        tone="sombre"
        variant="pastille"
        animated
        motion="spin"
        className="atlas-loading-screen__logo"
      />
    </div>
  ),
}
