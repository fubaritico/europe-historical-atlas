import { LoadingScreen } from '@europe-historical-atlas/ui/components/LoadingScreen'

import { atlasSide } from '../support/atlasSide'
import { HERO_EXAMPLES, LOADING_PICTURES } from '../support/loadingPictures'

import type { MapLoading } from '@europe-historical-atlas/ui/state/atlasStore'
import type { Meta, StoryObj } from '@storybook/react-vite'

/** The first hero's choices: one of the templates, or one composed at random as the page does. */
const FIRST_HEROES = ['au hasard', ...Object.keys(HERO_EXAMPLES)]

/** What a story of the screen sets: its pictures, its first hero, and how far the first map is. */
interface LoadingScreenArgs {
  /** Whether the pictures were drawn — off, the backdrop alone, as when their manifest could not be read. */
  pictures: boolean
  /** The first hero: a template's example, or « au hasard »; the next two are always composed at random. */
  first: string
  /** Whether the first map has said its first step — off, the Λ turns alone. */
  begun: boolean
  /** The step running, as the atlas words it. */
  label: string
  /** How far the first map is made, `0` to `100`. */
  percent: number
}

/**
 * The screen at one state, in a frame of its own: the screen is fixed to the window, and a `transform` on its frame
 * makes the frame its window.
 * @param props - the frame's height and the screen's state
 * @param props.height - the frame's height
 * @param props.args - the screen's state
 * @returns the framed screen
 */
function Framed({ height, args }: Readonly<{ height: string; args: LoadingScreenArgs }>) {
  const loading: MapLoading | null = args.begun
    ? { label: args.label, percent: args.percent }
    : null
  return (
    <div style={{ position: 'relative', height, transform: 'translateZ(0)', overflow: 'hidden' }}>
      <LoadingScreen
        side={atlasSide({
          opening: true,
          pictures: args.pictures ? LOADING_PICTURES : [],
          firstHero: args.pictures ? (HERO_EXAMPLES[args.first] ?? null) : null,
          loading,
        })}
      />
    </div>
  )
}

/**
 * The atlas's loading screen (ATLAS-523, Claude Design's plate 1a): this visit's heroes in turn above (ATLAS-626 — two
 * or three pictures laid after a template, fading into one another), the pages' title band, the Λ turning and the first
 * map's progress. Up until the first map is laid; a hero gives way to the next once that one is ready, never before
 * four seconds, and stays still for a reader who asked for less motion.
 */
const meta = {
  title: 'Atlas/LoadingScreen',
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  argTypes: {
    pictures: { control: 'boolean' },
    first: { control: 'select', options: FIRST_HEROES },
    begun: { control: 'boolean' },
    label: { control: 'text' },
    percent: { control: { type: 'range', min: 0, max: 100, step: 1 } },
  },
  args: {
    pictures: true,
    first: 'au hasard',
    begun: true,
    label: 'Tracé des frontières…',
    percent: 58,
  },
  render: (args) => <Framed height="100vh" args={args} />,
} satisfies Meta<LoadingScreenArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The screen, driven by the controls. */
export const Playground: Story = {}

/** Its states one under the other: a hero of each template, the first moment, the backdrop alone. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {Object.keys(HERO_EXAMPLES).map((first) => (
        <Framed
          key={first}
          height="70vh"
          args={{ pictures: true, first, begun: true, label: 'Lecture du relief…', percent: 12 }}
        />
      ))}
      <Framed
        height="70vh"
        args={{ pictures: true, first: 'diagonale', begun: false, label: '', percent: 0 }}
      />
      <Framed
        height="70vh"
        args={{
          pictures: false,
          first: 'au hasard',
          begun: true,
          label: 'Tracé des frontières…',
          percent: 58,
        }}
      />
    </div>
  ),
}
