import { cityMarkSvg } from '@europe-historical-atlas/core/data/cityMarks'
import {
  EVENT_ICON_SVG_STYLE,
  drawingSvg,
  eventIconSvg,
} from '@europe-historical-atlas/core/data/eventIcons/flat/eventIconSvg'
import { PIN_DRAWING } from '@europe-historical-atlas/core/data/eventIcons/flat/pin'
import { EVENT_ICON_PALETTE } from '@europe-historical-atlas/core/data/eventIcons/palette'

import type { LegendSign } from '../legendSigns'

/**
 * How much larger than on the map a city's mark is drawn in a legend: read beside the events' icons, a capital's
 * 15 px would be a speck.
 */
export const LEGEND_CITY_SCALE = 1.5

/**
 * A sign's drawing as the map makes it — an event's flat icon (the pin's own drawing for the pin), or a city's mark —
 * as an image's address: the SVG inline, encoded.
 * @param sign - the sign
 * @returns a `data:` URL
 */
export function signImageUrl(sign: LegendSign): string {
  let svg: string
  if (sign.kind === 'city') svg = cityMarkSvg(sign.importance, LEGEND_CITY_SCALE)
  else if (sign.icon === 'pin')
    svg = drawingSvg(PIN_DRAWING, EVENT_ICON_PALETTE, EVENT_ICON_SVG_STYLE)
  else svg = eventIconSvg(sign.icon)
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
