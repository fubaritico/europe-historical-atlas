/** The three networks the atlas is followed on. */
export type SocialNetwork = 'facebook' | 'x' | 'instagram'

/** Each network's glyph, drawn in a 24-unit box (lot B, `NavStatesB`). */
const GLYPHS: Readonly<Record<SocialNetwork, React.ReactElement>> = {
  facebook: <path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z" />,
  x: <path d="M5 4l14 16M19 4L5 20" />,
  instagram: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="5" />
      <circle cx="12" cy="12" r="3.5" />
      <circle cx="17" cy="7" r=".8" />
    </>
  ),
}

/** What a network's button needs. */
export interface SocialButtonProps {
  /** Its network: its glyph. */
  network: SocialNetwork
  /** Its name, read by a screen reader. */
  label: string
}

/**
 * One network's round button: dark, ringed in cream, its glyph in a cream line. **Not a link yet** (the dev, 2026-12-01:
 * « pour l'instant, on ne fait pas de lien de navigation »): an image with its name, until the networks' addresses are
 * known.
 * @param props - its network and name
 * @param props.network - its network
 * @param props.label - its name
 * @returns the button
 */
export function SocialButton({ network, label }: SocialButtonProps) {
  // Render
  return (
    <span className="atlas-site__social-button" role="img" aria-label={label}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {GLYPHS[network]}
      </svg>
    </span>
  )
}
