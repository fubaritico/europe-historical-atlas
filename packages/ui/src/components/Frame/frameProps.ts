import type { ReactNode } from 'react'

/** The corners drawn (`ui/svg/frame/`: a variant's folder, `corner-droit.svg` at the root), Claude Design's `k-` classes. */
export const FRAME_CORNERS = [
  'encoches',
  'droit',
  'emboite',
  'carres-double',
  'carres-angle',
] as const

/**
 * What sits on the middle of the top edge: nothing (the rules run on), the atlas's Λ in a medallion, or the dev's
 * palmette — drawn on the three rules of the corner `emboite`.
 */
export const FRAME_TOP_MARKS = ['0', 'lambda', 'palmette'] as const

/** Where the button goes: none, astride the bottom rules, or inside, in the footer. */
export const FRAME_BOTTOM_MARKS = ['0', 'bouton', 'pied'] as const

/** The two tones of a piece astride (Claude Design's planches 44, 49): dark, or light. */
export const FRAME_TONES = ['sombre', 'clair'] as const

/** The laterals of a capsule drawn (`ui/svg/frame/lateral-*.svg`), or none. */
export const FRAME_LATERALS = ['aucun', 'losange-filet', 'lame-losange'] as const

/** The frame's named variants — each a whole frame under one name (`utils/frameVariants`). */
export const FRAME_VARIANTS = ['sceau', 'palmette', 'entrelacs', 'carres-aux-angles'] as const

/** A named variant. */
export type FrameVariant = (typeof FRAME_VARIANTS)[number]

/** A piece's tone. */
export type FrameTone = (typeof FRAME_TONES)[number]

/** A capsule's lateral. */
export type FrameLateral = (typeof FRAME_LATERALS)[number]

/** The pieces of a frame: what a named variant fixes, and what `pieces` may set instead. */
export interface FramePieces {
  /** The corner, Claude Design's `k-` class. */
  corner: (typeof FRAME_CORNERS)[number]
  /** The middle of the top edge, the `t-` class. */
  top: (typeof FRAME_TOP_MARKS)[number]
  /** The Λ's tone. */
  lambdaTone: FrameTone
  /** Whether the Λ has an inner ring. */
  lambdaRing: boolean
  /** Whether the Λ is the large one, 48 px instead of 36. */
  lambdaLarge: boolean
  /** Where the button goes. */
  bottom: (typeof FRAME_BOTTOM_MARKS)[number]
  /** The button's tone. */
  buttonTone: FrameTone
  /** The button's laterals. */
  lateral: FrameLateral
}

/** The window's one button: its word, and what it does. */
export interface FrameAction {
  /** Its word — the message says which: « Fermer », « Annuler »… */
  label: string
  /** Called when it is pressed. */
  onAction: () => void
}

/** What a frame takes. */
export interface FrameProps {
  /** The named variant: its corner and its pieces. */
  variant: FrameVariant
  /**
   * The dark band's text, which also names the window for a screen reader; none, no band — a frame around a piece that
   * names itself (the list of the centuries, ATLAS-609).
   */
  title?: string
  /** The window's content, under the band. */
  children?: ReactNode
  /** The window's button; none when absent. */
  action?: FrameAction
  /**
   * The atlas's Λ in its medallion on the top edge, in place of the variant's own ornament — for every variant (the dev,
   * 2026-12-01: « le flag displayLogo sera effectif pour toutes les variantes »); its tone and ring stay the variant's.
   */
  displayLogo?: boolean
  /** Whether the Λ on the top edge turns on itself (`AtlasLogo`) — the loading box's (the dev, 2026-12-01). */
  animateLogo?: boolean
  /** The night frame — the same pieces in cream on dark paper, kept in reserve (DESIGN-606). */
  night?: boolean
  /** Pieces that replace the variant's, all of them — to try a frame the variants do not name. */
  pieces?: FramePieces
  /** A class for the caller's layout — its width, its place. */
  className?: string
}
