import {
  FRAME_BOTTOM_MARKS,
  FRAME_CORNERS,
  FRAME_LATERALS,
  FRAME_TONES,
  FRAME_TOP_MARKS,
  FRAME_VARIANTS,
  FRAME_VARIANTS_PIECES,
  Frame,
} from '@europe-historical-atlas/ui/components/Frame'

import type { FramePieces, FrameVariant } from '@europe-historical-atlas/ui/components/Frame'
import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of the frame sets: the variant, the window's text and button, and — to try others — its pieces. */
interface FrameArgs extends FramePieces {
  /** The named variant. */
  variant: FrameVariant
  /** Whether the pieces below replace the variant's (`pieces`); off, the variant's own. */
  freePieces: boolean
  /** The frame's width, in pixels — the edges grow and shrink with it, the corners and the marks never. */
  width: number
  /** The dark band's text, the window's name. */
  title: string
  /** The content's text — a longer one makes the frame taller. */
  text: string
  /** The button's word; empty, no button. */
  buttonLabel: string
  /** The night frame, kept in reserve (DESIGN-606). */
  night: boolean
  /** The atlas's Λ on the top edge, in place of the variant's ornament (2026-12-01). */
  displayLogo: boolean
}

/** The detail panel's example of Claude Design's planches. */
const MELITENE =
  'En marchant au secours de Gabriel de Mélitène, Bohémond de Tarente tombe dans une embuscade de l’émir Malik Ghazi. ' +
  'Le prince d’Antioche est fait prisonnier et ne sera libéré qu’en 1103.'

/**
 * The frame as a story draws it.
 * @param args - the story's args
 * @returns the framed window
 */
function renderFrame(args: FrameArgs) {
  const { variant, freePieces, width, title, text, buttonLabel, night, displayLogo, ...pieces } =
    args
  return (
    <div style={{ width }}>
      <Frame
        variant={variant}
        title={title}
        night={night}
        displayLogo={displayLogo}
        {...(freePieces ? { pieces } : {})}
        {...(buttonLabel === ''
          ? {}
          : { action: { label: buttonLabel, onAction: () => undefined } })}
      >
        <h2 className="fr-title">Bataille de Mélitène</h2>
        <p className="fr-text">{text}</p>
      </Frame>
    </div>
  )
}

/**
 * The frame of the atlas's windows (`ui/components/Frame`): the dev's 15-slice, its named variants « Sceau »,
 * « Palmette » and « Entrelacs » (the site's menu, no button), the design system's Card inside and its Button as the
 * capsule. Over the still of the map chosen in the
 * toolbar.
 */
const meta = {
  title: 'Atlas/Frame',
  tags: ['autodocs'],
  argTypes: {
    variant: { control: 'inline-radio', options: [...FRAME_VARIANTS] },
    width: { control: { type: 'range', min: 220, max: 760, step: 1 } },
    corner: { control: 'inline-radio', options: [...FRAME_CORNERS], if: { arg: 'freePieces' } },
    top: { control: 'inline-radio', options: [...FRAME_TOP_MARKS], if: { arg: 'freePieces' } },
    lambdaTone: { control: 'inline-radio', options: [...FRAME_TONES], if: { arg: 'freePieces' } },
    lambdaRing: { control: 'boolean', if: { arg: 'freePieces' } },
    lambdaLarge: { control: 'boolean', if: { arg: 'freePieces' } },
    bottom: {
      control: 'inline-radio',
      options: [...FRAME_BOTTOM_MARKS],
      if: { arg: 'freePieces' },
    },
    buttonTone: { control: 'inline-radio', options: [...FRAME_TONES], if: { arg: 'freePieces' } },
    lateral: { control: 'inline-radio', options: [...FRAME_LATERALS], if: { arg: 'freePieces' } },
  },
  args: {
    variant: 'sceau',
    freePieces: false,
    ...FRAME_VARIANTS_PIECES.sceau,
    width: 380,
    title: 'Bataille · 1100',
    text: MELITENE,
    buttonLabel: 'Fermer',
    night: false,
    displayLogo: false,
  },
  render: renderFrame,
} satisfies Meta<FrameArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The frame, driven by the controls; tick `freePieces` to try other pieces. */
export const Playground: Story = {}

/** Each variant, answering its messages: a window closed, a choice cancelled. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: (args) => (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '64px 48px',
        alignItems: 'flex-start',
        padding: '48px 32px',
      }}
    >
      {FRAME_VARIANTS.flatMap((variant) => [
        <div key={`${variant}-close`}>{renderFrame({ ...args, variant })}</div>,
        <div key={`${variant}-cancel`}>
          {renderFrame({
            ...args,
            variant,
            width: 300,
            buttonLabel: 'Annuler',
            text: 'Bohémond est fait prisonnier.',
          })}
        </div>,
      ])}
    </div>
  ),
}
