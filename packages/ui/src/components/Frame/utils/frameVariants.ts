import type { FramePieces, FrameVariant } from '../frameProps'

/**
 * Each named variant's pieces (the dev, 2026-11-30).
 * - **Sceau** — Claude Design's corner « encoches », the atlas's Λ in a dark domed medallion set in parchment on the top
 *   edge, as a seal closes a letter, and a dark capsule astride the bottom edge.
 * - **Palmette** — the corner « rectangles emboîtés », three rules, and on the top edge the palmette the dev joined to
 *   them in Illustrator; the button in the footer, the middle column being the palmette's width.
 * - **Entrelacs** (2026-12-02) — the corner « carrés double », two rules, nothing on the edges and no button: the
 *   site's menu (`SiteNav`).
 * - **Carrés aux angles** (2026-12-18, the dev) — Claude Design's corner « carrés aux angles », one rule 3 px in from the
 *   edge, a small square astride it at each corner; nothing on the edges and no button: the synchronoptic frieze's box
 *   (ATLAS-759).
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
  entrelacs: {
    corner: 'carres-double',
    top: '0',
    lambdaTone: 'sombre',
    lambdaRing: false,
    lambdaLarge: false,
    bottom: '0',
    buttonTone: 'sombre',
    lateral: 'aucun',
  },
  'carres-aux-angles': {
    corner: 'carres-angle',
    top: '0',
    lambdaTone: 'sombre',
    lambdaRing: false,
    lambdaLarge: false,
    bottom: '0',
    buttonTone: 'sombre',
    lateral: 'aucun',
  },
}
