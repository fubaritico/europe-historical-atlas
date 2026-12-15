import { MessageDialog } from '@europe-historical-atlas/ui/components/MessageDialog'

import { atlasSide } from '../support/atlasSide'

import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of the window sets: the message's title and text. */
interface MessageDialogArgs {
  /** The window's title: what happened. */
  title: string
  /** What the reader has instead. */
  text: string
}

/**
 * A message of the map in a window over a veil (ATLAS-618, the dev, 2026-12-15): the frame « Sceau », the title in its
 * band, the text under it, « OK » astride the bottom edge. « OK » closes it — open it again by changing a control.
 */
const meta = {
  title: 'Atlas/MessageDialog',
  tags: ['autodocs'],
  argTypes: {
    title: { control: 'text' },
    text: { control: 'text' },
  },
  args: {
    title: 'L’atlas n’a pas de carte pour 1450.',
    text: 'Il s’ouvre sur la carte la plus proche, celle de 1400.',
  },
  render: ({ title, text }) => (
    <MessageDialog key={title + text} side={atlasSide({ message: { title, text } })} />
  ),
} satisfies Meta<MessageDialogArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The window, driven by the controls. */
export const Playground: Story = {}

/** The two messages the map says today: a year with no map, a link not read whole. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  args: {
    title: 'Le lien n’a pas pu être lu entièrement.',
    text: 'La carte s’ouvre sur ce qui a pu en être lu.',
  },
}
