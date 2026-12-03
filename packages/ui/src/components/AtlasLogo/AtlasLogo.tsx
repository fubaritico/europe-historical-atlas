import clsx from 'clsx'

import type { CSSProperties } from 'react'

/** The logo's two tones: dark on the paper, or light. */
export type AtlasLogoTone = 'sombre' | 'clair'

/**
 * How it is drawn: `medallion` — the dev's domed medallion, set in parchment and a ring (2026-11-30); `pastille` — lot
 * B's own Λ (`.lam`, planche `MainB`), a flat dark round with a cream inner ring and a heavier letter, as the loading
 * screen draws it (the dev, 2026-12-03: « exactement pareil que sur la maquette »).
 */
export type AtlasLogoVariant = 'medallion' | 'pastille'

/**
 * How its Λ turns, when it is animated: `medal` — once on itself, slow to start and to stop, then a rest before the
 * next turn (the dev, 2026-12-01); `spin` — without a rest, at an even pace (the dev, 2026-12-03, the loading screen:
 * « il doit tourner tout le temps »).
 */
export type AtlasLogoMotion = 'medal' | 'spin'

/** What the logo takes. */
export interface AtlasLogoProps {
  /** Its tone. */
  tone: AtlasLogoTone
  /** How it is drawn — `medallion` by default. */
  variant?: AtlasLogoVariant
  /** Whether it has an inner ring. */
  ring?: boolean
  /** Whether it is the large one, 48 px instead of 36. */
  large?: boolean
  /** Whether its Λ turns on itself. */
  animated?: boolean
  /** How it turns, when it is animated — `medal` by default. */
  motion?: AtlasLogoMotion
  /** How long one turn lasts, in seconds, when it is animated — the motion's own when none: 3.2 for `medal`, 2.4 for `spin`. */
  turnSeconds?: number
  /** A class for the caller's place — the frame's top edge. */
  className?: string
}

/**
 * The atlas's logo, its Λ in a domed medallion (the dev, 2026-12-01: « un composant pour le logo, avec ou sans
 * animation ») — drawn in `ui/styles/logo.css`. A drawing, hidden from assistive technology: what it stands beside
 * says what it is.
 * @param props - its tone, ring, size, motion and place
 * @param props.tone - its tone
 * @param props.variant - how it is drawn
 * @param props.ring - whether it has an inner ring
 * @param props.large - whether it is the large one
 * @param props.animated - whether its Λ turns
 * @param props.motion - how it turns
 * @param props.turnSeconds - how long one turn lasts
 * @param props.className - the caller's class
 * @returns the logo
 */
export function AtlasLogo({
  tone,
  variant = 'medallion',
  ring = false,
  large = false,
  animated = false,
  motion = 'medal',
  turnSeconds,
  className,
}: Readonly<AtlasLogoProps>) {
  // Render
  return (
    <span
      className={clsx(
        'atlas-logo',
        tone,
        {
          pastille: variant === 'pastille',
          anneau: ring,
          grand: large,
          anime: animated,
          tourne: animated && motion === 'spin',
        },
        className
      )}
      // How long a turn lasts, handed to the stylesheet: the motion stays there.
      style={
        turnSeconds === undefined
          ? undefined
          : ({ '--atlas-logo-turn': `${String(turnSeconds)}s` } as CSSProperties)
      }
      aria-hidden="true"
    >
      <span className="atlas-logo__letter">Λ</span>
    </span>
  )
}
