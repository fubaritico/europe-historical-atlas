import { ATLAS_TEXT_VARIANTS, AtlasText } from '@europe-historical-atlas/ui/components/AtlasText'

import type { AtlasTextVariant } from '@europe-historical-atlas/ui/components/AtlasText'
import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of a text sets: its role and its words. */
interface AtlasTextArgs {
  /** Its role. */
  variant: AtlasTextVariant
  /** Its words. */
  text: string
}

/** Each role's words on plate 16, so a role is judged on the text it will carry. */
const SAMPLES: Readonly<Record<AtlasTextVariant, string>> = {
  title: "L'Atlas",
  section: "Ce que l'on voit",
  lead: "Une carte de l'Europe en relief, à une année donnée, où chaque pays, chaque vassal, chaque ville et chaque événement est posé là où il se trouvait.",
  body: 'De loin, les royaumes et les empires, chacun de sa couleur, et leur nom calligraphié en travers.',
  term: 'Épées croisées',
  note: 'Une bataille, un siège.',
  aside: 'du plus ancien au plus récent',
  signature: 'Europe Historical Atlas',
  small: 'sources · à propos',
}

/**
 * The text roles of the site's pages (ATLAS-616, `/ui-atlas-extract-typography`): the design system's Typography in
 * its `inherit` variant, each role's face, size, weight and spacing the theme's tokens.
 */
const meta = {
  title: 'Atlas/AtlasText',
  tags: ['autodocs'],
  argTypes: {
    variant: { control: 'select', options: ATLAS_TEXT_VARIANTS },
    text: { control: 'text' },
  },
  args: { variant: 'lead', text: SAMPLES.lead },
  render: ({ variant, text }) => <AtlasText variant={variant}>{text}</AtlasText>,
} satisfies Meta<AtlasTextArgs>

export default meta
type Story = StoryObj<typeof meta>

/** A text, driven by the controls. */
export const Playground: Story = {}

/** Every role, with the words it carries on plate 16. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: 960 }}>
      {ATLAS_TEXT_VARIANTS.map((variant) => (
        <AtlasText key={variant} variant={variant} as="div">
          {SAMPLES[variant]}
        </AtlasText>
      ))}
    </div>
  ),
}
