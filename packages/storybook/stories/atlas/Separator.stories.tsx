import { SEPARATOR_VARIANTS, Separator } from '@europe-historical-atlas/ui/components/Separator'

import type { SeparatorVariant } from '@europe-historical-atlas/ui/components/Separator'
import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of a separator sets: its drawing. */
interface SeparatorArgs {
  /** Its drawing. */
  variant: SeparatorVariant
}

/** The separators of the site's pages (ATLAS-616): two rules, a frieze of beads, a fleuron between two rules. */
const meta = {
  title: 'Atlas/Separator',
  tags: ['autodocs'],
  argTypes: { variant: { control: 'inline-radio', options: SEPARATOR_VARIANTS } },
  args: { variant: 'frieze' },
  render: ({ variant }) => <Separator variant={variant} />,
} satisfies Meta<SeparatorArgs>

export default meta
type Story = StoryObj<typeof meta>

/** A separator, driven by the controls. */
export const Playground: Story = {}

/** The three drawings, one under the other. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {SEPARATOR_VARIANTS.map((variant) => (
        <Separator key={variant} variant={variant} />
      ))}
    </div>
  ),
}
