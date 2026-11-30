import { LoadingBar } from '@europe-historical-atlas/atlas/ui/components/LoadingBar'

import { atlasSide } from '../support/atlasSide'

import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of the bar sets: the step said above the bar and how far it stands. */
interface LoadingBarArgs {
  /** The step running, as the atlas words it. */
  label: string
  /** How far the map is made, `0` to `100`. */
  percent: number
}

/**
 * The loading bar of a map made after the first (ATLAS-595): in a cartouche at the middle of the window, the step above,
 * the percentage under it. Shown only while a map is made.
 */
const meta = {
  title: 'Atlas/LoadingBar',
  tags: ['autodocs'],
  argTypes: {
    label: { control: 'text' },
    percent: { control: { type: 'range', min: 0, max: 100, step: 1 } },
  },
  args: { label: 'Découpe des territoires et de leurs bandes…', percent: 42 },
  render: ({ label, percent }) => <LoadingBar side={atlasSide({ loading: { label, percent } })} />,
} satisfies Meta<LoadingBarArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The bar, driven by the controls. */
export const Playground: Story = {}

/** The bar at its steps, from the first to the last, one above the other. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {[
        { label: 'Chargement de l’année 1200…', percent: 0 },
        { label: 'Calcul des chevauchements…', percent: 29 },
        { label: 'Découpe des territoires et de leurs bandes…', percent: 55 },
        { label: 'Pose des noms…', percent: 100 },
      ].map((loading) => (
        <div key={loading.percent} style={{ position: 'relative', minHeight: '8rem' }}>
          <LoadingBar side={atlasSide({ loading })} />
        </div>
      ))}
    </div>
  ),
}
