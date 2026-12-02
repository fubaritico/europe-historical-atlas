import { FRAME_VARIANTS_PIECES } from './frameVariants'

import type { FramePieces, FrameVariant } from '../frameProps'

/**
 * The pieces a frame is drawn with: those handed, else its variant's — the top edge's ornament replaced by the Λ when
 * the logo is asked, whatever the variant (the dev, 2026-12-01).
 * @param variant - the named variant
 * @param pieces - pieces replacing the variant's, if any
 * @param displayLogo - whether the Λ takes the top edge
 * @returns the pieces to draw
 */
export function framePiecesOf(
  variant: FrameVariant,
  pieces: FramePieces | undefined,
  displayLogo: boolean
): FramePieces {
  const chosen = pieces ?? FRAME_VARIANTS_PIECES[variant]
  return displayLogo ? { ...chosen, top: 'lambda' } : chosen
}
