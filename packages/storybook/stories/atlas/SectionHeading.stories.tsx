import { SectionHeading } from '@europe-historical-atlas/ui/components/SectionHeading'

import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of a section's heading sets. */
interface SectionHeadingArgs {
  /** The heading. */
  title: string
  /** A remark beside it — empty, none. */
  note: string
}

/** A section's heading on a page of the site (ATLAS-616): centred between two rules, a remark after it if any. */
const meta = {
  title: 'Atlas/SectionHeading',
  tags: ['autodocs'],
  argTypes: { title: { control: 'text' }, note: { control: 'text' } },
  args: { title: "Ce que l'on voit", note: '' },
  render: ({ title, note }) => <SectionHeading title={title} {...(note === '' ? {} : { note })} />,
} satisfies Meta<SectionHeadingArgs>

export default meta
type Story = StoryObj<typeof meta>

/** A heading, driven by the controls. */
export const Playground: Story = {}

/** Plate 16's three headings, and plate 17's with its remark. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ maxWidth: 960 }}>
      <SectionHeading title="Ce que l'on voit" />
      <SectionHeading title="La légende" />
      <SectionHeading title="Ce que l'on ne voit pas encore" />
      <SectionHeading title="Date par date" note="du plus ancien au plus récent" />
    </div>
  ),
}
