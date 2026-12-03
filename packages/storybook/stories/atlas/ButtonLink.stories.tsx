import { AnchorLink } from '@europe-historical-atlas/ui/components/AnchorLink'
import { ButtonLink } from '@europe-historical-atlas/ui/components/ButtonLink'

import type { ButtonLinkTone } from '@europe-historical-atlas/ui/components/ButtonLink'
import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of a link-button sets. */
interface ButtonLinkArgs {
  /** Its words. */
  label: string
  /** Its tone. */
  tone: ButtonLinkTone
  /** Whether an arrow follows its words. */
  arrow: boolean
}

/**
 * A link that wears lot B's long button (ATLAS-616, plate 16): dark or light, an arrow after its words or not. Its link
 * is plain here (`AnchorLink`); the site hands the router's for its own pages.
 */
const meta = {
  title: 'Atlas/ButtonLink',
  tags: ['autodocs'],
  argTypes: {
    label: { control: 'text' },
    tone: { control: 'inline-radio', options: ['sombre', 'clair'] },
    arrow: { control: 'boolean' },
  },
  args: { label: "Ouvrir l'atlas", tone: 'sombre', arrow: true },
  render: ({ label, tone, arrow }) => (
    <ButtonLink href="#" tone={tone} arrow={arrow} link={AnchorLink}>
      {label}
    </ButtonLink>
  ),
} satisfies Meta<ButtonLinkArgs>

export default meta
type Story = StoryObj<typeof meta>

/** A link-button, driven by the controls. */
export const Playground: Story = {}

/** Plate 16's pair, and each tone with and without its arrow. Hover, press and tab through them to see their states. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', gap: 14 }}>
        <ButtonLink href="#" tone="sombre" arrow link={AnchorLink}>
          Ouvrir l&apos;atlas
        </ButtonLink>
        <ButtonLink href="#" tone="clair" link={AnchorLink}>
          Comment c&apos;est fait
        </ButtonLink>
      </div>
      <div style={{ display: 'flex', gap: 14 }}>
        <ButtonLink href="#" tone="sombre" link={AnchorLink}>
          Sans flèche
        </ButtonLink>
        <ButtonLink href="#" tone="clair" arrow link={AnchorLink}>
          Avec flèche
        </ButtonLink>
      </div>
    </div>
  ),
}
