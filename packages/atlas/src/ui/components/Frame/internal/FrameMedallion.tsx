import clsx from 'clsx'

import type { FrameTone } from '../frameProps'

/** What the medallion takes. */
interface FrameMedallionProps {
  /** Its tone. */
  tone: FrameTone
  /** Whether it has an inner ring. */
  ring: boolean
  /** Whether it is the large one. */
  large: boolean
}

/**
 * The atlas's Λ in a domed medallion, half over the top edge, set in parchment and a ring as thick as the frame's thick
 * rule (the dev, 2026-11-30) — drawing, hidden from assistive technology: the window is named by its band.
 * @param props - its tone, its inner ring, its size
 * @param props.tone - its tone
 * @param props.ring - whether it has an inner ring
 * @param props.large - whether it is the large one
 * @returns the medallion
 */
export function FrameMedallion({ tone, ring, large }: Readonly<FrameMedallionProps>) {
  // Render
  return (
    <span
      className={clsx('fr-mark-piece top fr-medallion', tone, { anneau: ring, grand: large })}
      aria-hidden="true"
    >
      Λ
    </span>
  )
}
