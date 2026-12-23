import { hexToRgba, hsvaToHex, rgbaToHsva } from '@fubaritico/behaviors'

import { NO_COLOUR } from '@europe-historical-atlas/core/data/yearFormat'

import type { ColorValue } from '@fubaritico/behaviors'

/**
 * A stored colour as the picker holds it.
 * @param stored - `#rrggbb`, « no colour », or nothing
 * @returns the picker's value, `null` for nothing — and for a text that is no colour, said in the console
 */
export function pickedColour(stored: string | null | undefined): ColorValue {
  if (stored === null || stored === undefined || stored === '') return null
  if (stored === NO_COLOUR) return NO_COLOUR
  const rgba = hexToRgba(stored)
  if (rgba !== null) return rgbaToHsva(rgba)
  console.error(`[CMS] "${stored}" is no colour: the field opens empty`)
  return null
}

/**
 * A picked colour as the base stores it: a map's colour has no opacity, so six digits.
 * @param picked - the picker's value
 * @returns `#rrggbb`, « no colour », or `null`
 */
export function storedColour(picked: ColorValue): string | null {
  return picked === null || picked === NO_COLOUR ? picked : hsvaToHex({ ...picked, a: 1 })
}
