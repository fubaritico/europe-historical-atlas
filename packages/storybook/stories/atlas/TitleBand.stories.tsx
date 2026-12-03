import { TitleBand } from '@europe-historical-atlas/ui/components/TitleBand'

import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of a title band sets: the title, and how it is drawn. */
interface TitleBandArgs {
  /** The title, as it is read. */
  title: string
  /** The title, as it is drawn — empty, the title itself. */
  lettering: string
}

/** The band at the top of a page of the site (ATLAS-616): two rules, the title in spaced capitals, two rules, a frieze. */
const meta = {
  title: 'Atlas/TitleBand',
  tags: ['autodocs'],
  argTypes: { title: { control: 'text' }, lettering: { control: 'text' } },
  args: { title: "L'Atlas", lettering: "L'λtlλs" },
  render: ({ title, lettering }) => (
    <TitleBand title={title} {...(lettering === '' ? {} : { lettering })} />
  ),
} satisfies Meta<TitleBandArgs>

export default meta
type Story = StoryObj<typeof meta>

/** A band, driven by the controls. */
export const Playground: Story = {}

/** The three pages' bands: the Atlas (its Λ drawn), the Sources, About. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <TitleBand title="L'Atlas" lettering="L'λtlλs" />
      <TitleBand title="Les sources" />
      <TitleBand title="À propos" />
    </div>
  ),
}
