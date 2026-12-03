import { signImageUrl } from '../utils/signImageUrl'

import type { LegendSign as Sign } from '../legendSigns'

/** What a sign takes. */
export interface LegendSignProps {
  /** The sign. */
  sign: Sign
}

/**
 * A legend's sign: the map's own drawing of it, in a square the size of an icon (the dev, 2026-12-03). **Decorative**:
 * an empty `alt`, the term beside it carrying the meaning.
 * @param props - the sign
 * @param props.sign - the sign
 * @returns the drawing
 */
export function LegendSign({ sign }: Readonly<LegendSignProps>) {
  // Render
  return (
    <span
      className={`atlas-legend__sign atlas-legend__sign--${sign.kind}`}
      aria-hidden="true"
      data-sign={sign.kind === 'event' ? sign.icon : sign.importance}
    >
      <img src={signImageUrl(sign)} alt="" />
    </span>
  )
}
