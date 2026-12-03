import { AtlasText } from '@europe-historical-atlas/ui/components/AtlasText'
import { Kbd } from '@europe-historical-atlas/ui/components/Kbd'

import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of a key sets: its name. */
interface KbdArgs {
  /** The key's name. */
  name: string
}

/** A keyboard key in a sentence (ATLAS-616, plate 16): a `<kbd>` on a small parchment face. */
const meta = {
  title: 'Atlas/Kbd',
  tags: ['autodocs'],
  argTypes: { name: { control: 'text' } },
  args: { name: 'échap' },
  render: ({ name }) => <Kbd>{name}</Kbd>,
} satisfies Meta<KbdArgs>

export default meta
type Story = StoryObj<typeof meta>

/** A key, driven by the controls. */
export const Playground: Story = {}

/** The two keys of plate 16, in their sentence. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ maxWidth: 960 }}>
      <AtlasText variant="body">
        Un clic sur un lieu le recentre, un double-clic le regarde de près ; <Kbd>échap</Kbd> ramène
        en arrière. Tout ce que fait la souris, le clavier le fait aussi : le bouton <Kbd>?</Kbd> en
        bas à gauche en donne la liste.
      </AtlasText>
    </div>
  ),
}
