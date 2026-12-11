import type { ImagesPanelMessageKey } from '../i18n'
import type { ImageWarp } from '@europe-historical-atlas/core/editor/imageWarp'

/** One slider of an envelope: what it is called, where it stands, and the envelope it makes of a new value. */
export interface WarpRow {
  /** Which value of the envelope it sets, for the list's key. */
  key: string
  /** The message that names it. */
  label: ImagesPanelMessageKey
  /** Its value now, from −100 to 100. */
  value: number
  /**
   * The envelope with the slider at another value.
   * @param value - the slider's value
   * @returns the envelope
   */
  next: (value: number) => ImageWarp
}

/**
 * The sliders of an envelope, in the order they are shown: three for the arc (the bend and the two distortions), two for
 * the cone (its curvature and its central meridian). Typed per style, so a slider cannot name a value its style lacks.
 * @param warp - the envelope
 * @returns the rows
 */
export function warpRows(warp: ImageWarp): WarpRow[] {
  if (warp.style === 'arc') {
    return [
      { key: 'bend', label: 'bend', value: warp.bend, next: (bend) => ({ ...warp, bend }) },
      {
        key: 'horizontal',
        label: 'horizontal',
        value: warp.horizontal,
        next: (horizontal) => ({ ...warp, horizontal }),
      },
      {
        key: 'vertical',
        label: 'vertical',
        value: warp.vertical,
        next: (vertical) => ({ ...warp, vertical }),
      },
    ]
  }
  return [
    {
      key: 'curvature',
      label: 'curvature',
      value: warp.curvature,
      next: (curvature) => ({ ...warp, curvature }),
    },
    { key: 'centre', label: 'centre', value: warp.centre, next: (centre) => ({ ...warp, centre }) },
  ]
}
