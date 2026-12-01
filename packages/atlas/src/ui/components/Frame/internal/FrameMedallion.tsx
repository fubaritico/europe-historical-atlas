import { AtlasLogo } from '../../AtlasLogo'

import type { FramePieces } from '../frameProps'

/** What the medallion takes. */
interface FrameMedallionProps {
  /** The frame's pieces: the Λ's tone, its inner ring, its size. */
  pieces: Pick<FramePieces, 'lambdaTone' | 'lambdaRing' | 'lambdaLarge'>
  /** Whether its Λ turns. */
  animated: boolean
}

/**
 * The atlas's logo (`AtlasLogo`) in a domed medallion, half over the top edge, set in parchment and a ring as thick as
 * the frame's thick rule (the dev, 2026-11-30) — drawing, hidden from assistive technology: the window is named by its
 * band.
 * @param props - the frame's pieces and the Λ's motion
 * @param props.pieces - the Λ's tone, inner ring and size
 * @param props.animated - whether its Λ turns
 * @returns the medallion
 */
export function FrameMedallion({ pieces, animated }: Readonly<FrameMedallionProps>) {
  // Render
  return (
    <AtlasLogo
      tone={pieces.lambdaTone}
      ring={pieces.lambdaRing}
      large={pieces.lambdaLarge}
      animated={animated}
      className="fr-mark-piece top"
    />
  )
}
