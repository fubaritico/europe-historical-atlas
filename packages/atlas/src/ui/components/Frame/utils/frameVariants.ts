import type { FramePieces, FrameVariant } from '../frameProps'

/**
 * Each named variant's pieces (the dev, 2026-11-30).
 * - **Sceau** — Claude Design's corner « encoches », the atlas's Λ in a dark domed medallion set in parchment on the top
 *   edge, as a seal closes a letter, and a dark capsule astride the bottom edge.
 * - **Palmette** — the corner « rectangles emboîtés », three rules, and on the top edge the palmette the dev joined to
 *   them in Illustrator; the button in the footer, the middle column being the palmette's width.
 */
export const FRAME_VARIANTS_PIECES: Readonly<Record<FrameVariant, FramePieces>> = {
  sceau: {
    corner: 'encoches',
    top: 'lambda',
    lambdaTone: 'sombre',
    lambdaRing: false,
    lambdaLarge: false,
    bottom: 'bouton',
    buttonTone: 'sombre',
    lateral: 'aucun',
  },
  palmette: {
    corner: 'emboite',
    top: 'palmette',
    lambdaTone: 'sombre',
    lambdaRing: false,
    lambdaLarge: false,
    bottom: 'pied',
    buttonTone: 'sombre',
    lateral: 'aucun',
  },
}
