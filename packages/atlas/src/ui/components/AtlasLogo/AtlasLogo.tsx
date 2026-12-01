import clsx from 'clsx'

/** The logo's two tones: dark on the paper, or light. */
export type AtlasLogoTone = 'sombre' | 'clair'

/** What the logo takes. */
export interface AtlasLogoProps {
  /** Its tone. */
  tone: AtlasLogoTone
  /** Whether it has an inner ring. */
  ring?: boolean
  /** Whether it is the large one, 48 px instead of 36. */
  large?: boolean
  /** Whether its Λ turns on itself, with a little inertia (the dev, 2026-12-01). */
  animated?: boolean
  /** A class for the caller's place — the frame's top edge. */
  className?: string
}

/**
 * The atlas's logo, its Λ in a domed medallion (the dev, 2026-12-01: « un composant pour le logo, avec ou sans
 * animation ») — drawn in `ui/styles/logo.css`. A drawing, hidden from assistive technology: what it stands beside
 * says what it is.
 * @param props - its tone, ring, size, motion and place
 * @param props.tone - its tone
 * @param props.ring - whether it has an inner ring
 * @param props.large - whether it is the large one
 * @param props.animated - whether its Λ turns
 * @param props.className - the caller's class
 * @returns the logo
 */
export function AtlasLogo({
  tone,
  ring = false,
  large = false,
  animated = false,
  className,
}: Readonly<AtlasLogoProps>) {
  // Render
  return (
    <span
      className={clsx(
        'atlas-logo',
        tone,
        { anneau: ring, grand: large, anime: animated },
        className
      )}
      aria-hidden="true"
    >
      <span className="atlas-logo__letter">Λ</span>
    </span>
  )
}
